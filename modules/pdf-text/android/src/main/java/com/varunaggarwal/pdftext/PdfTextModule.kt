package com.varunaggarwal.pdftext

import android.content.Context
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.io.MemoryUsageSetting
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

private const val MAX_BYTES = 12 * 1024 * 1024
private const val MAX_CHARS = 300_000
private const val NET_LIMIT_MS = 25_000
private const val READ_LIMIT_MS = 45_000L

class PdfTextException(message: String) : CodedException(message)

/** Downloads one official notice and returns the text of its first pages. Nothing is kept on the phone. */
class PdfTextModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // One notice at a time, so that a long list of them cannot fill the phone's memory.
  private val turn = Mutex()

  override fun definition() = ModuleDefinition {
    Name("PdfText")

    AsyncFunction("read") Coroutine { address: String, pages: Int ->
      withContext(Dispatchers.IO) { turn.withLock { read(address, pages) } }
    }
  }

  private fun read(address: String, pages: Int): String {
    PDFBoxResourceLoader.init(context)
    val file = File.createTempFile("notice", ".pdf", context.cacheDir)
    try {
      download(address, file)
      return text(file, pages)
    } catch (e: OutOfMemoryError) {
      throw PdfTextException("The notice is too large to read")
    } catch (e: LinkageError) {
      throw PdfTextException("This kind of notice cannot be read on the phone")
    } finally {
      file.delete()
    }
  }

  private fun download(address: String, file: File) {
    val connection = URL(address).openConnection() as HttpURLConnection
    connection.connectTimeout = NET_LIMIT_MS
    connection.readTimeout = NET_LIMIT_MS
    connection.setRequestProperty("User-Agent", "VacancyBell/1.0 (Android app)")
    connection.setRequestProperty("Accept", "application/pdf,*/*")
    try {
      if (connection.responseCode !in 200..299) throw PdfTextException("The site answered with error ${connection.responseCode}")
      connection.inputStream.use { input ->
        file.outputStream().use { output ->
          val buffer = ByteArray(64 * 1024)
          var total = 0
          while (true) {
            val n = input.read(buffer)
            if (n < 0) break
            total += n
            if (total > MAX_BYTES) throw PdfTextException("The notice is too large to read")
            output.write(buffer, 0, n)
          }
        }
      }
    } finally {
      connection.disconnect()
    }
  }

  private fun text(file: File, pages: Int): String {
    val memory = MemoryUsageSetting.setupMixed(24L * 1024 * 1024).setTempDir(context.cacheDir)
    PDDocument.load(file, memory).use { document ->
      val stripper = PDFTextStripper()
      stripper.sortByPosition = true
      val out = StringBuilder()
      val start = System.currentTimeMillis()
      for (page in 1..minOf(pages, document.numberOfPages)) {
        stripper.startPage = page
        stripper.endPage = page
        try {
          out.append(stripper.getText(document))
        } catch (e: Exception) {
          // One damaged page should not lose the rest of the notice.
        }
        if (out.length > MAX_CHARS || System.currentTimeMillis() - start > READ_LIMIT_MS) break
      }
      return out.toString()
    }
  }
}
