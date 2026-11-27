export const MAX_CHARS = 60000;
export const MAX_BYTES = 8 * 1024 * 1024;
export const MAX_PAGES = 30;
export function validateText(text) {
  if (!text.trim()) throw new Error('Paste some text before analyzing.');
  if (text.length > MAX_CHARS) throw new Error('Use 60,000 characters or fewer. Shorten the text and try again.');
}
export function validateFile(file) {
  if (!file) throw new Error('Choose a PDF before analyzing.');
  if (!/\.pdf$/i.test(file.name) || (file.type && !['application/pdf', 'application/octet-stream'].includes(file.type))) throw new Error('Choose a PDF file (.pdf).');
  if (file.size === 0) throw new Error('This PDF is empty. Choose another file.');
  if (file.size > MAX_BYTES) throw new Error('Choose a PDF smaller than 8 MB.');
}
