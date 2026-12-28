# PDFBox picks some of its classes by name.
-keep class com.tom_roth.pdfbox.** { *; }
# Optional parts of PDFBox and Bouncy Castle that are not on Android.
-dontwarn com.gemalto.jp2.**
-dontwarn javax.naming.**
-dontwarn org.bouncycastle.**
