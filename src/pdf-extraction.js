import { validateFile } from './core/limits.js';
import { extractDocument } from './core/pdf-content.js';

export async function openPDF(file, { signal } = {}) {
  validateFile(file);
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  signal?.throwIfAborted();
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.subarray(0, 1024)).includes('%PDF-')) throw new Error('This file is not a valid PDF. Choose another file.');
  signal?.throwIfAborted();
  const assetBase = new URL(import.meta.env.BASE_URL, window.location.href);
  const task = pdfjs.getDocument({
    data, isEvalSupported: false, useSystemFonts: true,
    cMapUrl: new URL('cmaps/', assetBase).href, cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', assetBase).href,
    wasmUrl: new URL('wasm/', assetBase).href,
  });
  const abort = () => { void task.destroy(); };
  signal?.addEventListener('abort', abort, { once: true });
  try {
    const pdf = await task.promise;
    return { pdf, pdfjs, destroy: async () => {
      signal?.removeEventListener('abort', abort);
      await task.destroy();
    } };
  } catch (error) {
    signal?.removeEventListener('abort', abort);
    await task.destroy();
    if (signal?.aborted) throw signal.reason;
    if (error.name === 'PasswordException') throw new Error('This PDF is password-protected. Use an unlocked copy.');
    throw new Error('Could not read this PDF. Try another PDF.');
  }
}

export async function extractPDF(file, { signal, onProgress } = {}) {
  const session = await openPDF(file, { signal });
  try { return await extractDocument(session.pdf, { signal, onProgress }); }
  catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (/60,000|30 pages|No readable/.test(error.message)) throw error;
    throw new Error('Could not extract text from this PDF. Try another PDF or paste the text.');
  } finally { await session.destroy(); }
}
