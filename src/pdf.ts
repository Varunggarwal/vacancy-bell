import { requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule<{ read(url: string, pages: number): Promise<string> }>('PdfText');

/** False in a web browser, where the app is only previewed. */
export const canReadPdf = !!native;

/** Text of the first pages of a notice, read on the phone. */
export function readPdf(url: string): Promise<string> {
  if (!native) return Promise.reject(new Error('Notices can be read only on a phone'));
  return native.read(url, 30);
}
