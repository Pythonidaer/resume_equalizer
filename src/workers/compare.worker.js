import { compareResume } from '../core/compare.js';
self.onmessage = ({ data }) => {
  try { self.postMessage({ result: compareResume(data.sourceText, data.words, data.pages) }); }
  catch (error) { self.postMessage({ error: error.message }); }
};
