import { MAX_CHARS, MAX_PAGES } from './limits.js';

// Retain PDF content-stream order; use line markers and positions for spacing.
// Multi-column layout reading order is intentionally not guessed.
export function pageLayout(items) {
  let result = '';
  const runs = [];
  let previous = null;
  for (const [itemIndex, item] of items.entries()) {
    if (typeof item.str !== 'string') continue;
    if (previous && result && !/\s$/.test(result) && item.str && !/^\s/.test(item.str)) {
      const lineChanged = Math.abs((previous.transform?.[5] ?? 0) - (item.transform?.[5] ?? 0)) > 2;
      const gap = (item.transform?.[4] ?? 0) - ((previous.transform?.[4] ?? 0) + (previous.width ?? 0));
      if (lineChanged) result += '\n';
      else if (gap > Math.max(1, Math.abs(item.transform?.[0] ?? 10) * 0.12)) result += ' ';
    }
    runs.push({ itemIndex, start: result.length, end: result.length + item.str.length });
    result += item.str;
    if (item.hasEOL) result += '\n';
    previous = item;
  }
  return { text: result, runs };
}
export function pageText(items) { return pageLayout(items).text.trim(); }

export async function extractDocument(pdf, { signal, onProgress = () => {}, includeLayout = false } = {}) {
  if (pdf.numPages > MAX_PAGES) throw new Error('Choose a PDF with 30 pages or fewer.');
  const pages = [];
  const emptyPages = [];
  const pageDetails = [];
  let length = 0;
  for (let number = 1; number <= pdf.numPages; number++) {
    signal?.throwIfAborted();
    onProgress(`Extracting page ${number} of ${pdf.numPages}…`);
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    signal?.throwIfAborted();
    const layout = pageLayout(content.items);
    const text = layout.text;
    if (includeLayout) pageDetails.push({ number, text, runs: layout.runs, content });
    page.cleanup();
    if (!/[\p{L}\p{N}]/u.test(text)) emptyPages.push(number);
    pages.push(text);
    length += text.length + 2;
    if (length > MAX_CHARS) throw new Error('This PDF contains more than 60,000 characters. Use a shorter document.');
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const text = pages.join('\n\n').trim();
  if (!/[\p{L}\p{N}]/u.test(text)) throw new Error('No readable text found. This PDF may be scanned or image-only; paste its text or use a text-based PDF. OCR is not included.');
  return { text, pageCount: pdf.numPages, emptyPages, ...(includeLayout ? { pages: pageDetails } : {}) };
}
