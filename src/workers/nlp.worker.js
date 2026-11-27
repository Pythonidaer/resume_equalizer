import { analyzeText } from '../core/analyze.js';
self.onmessage = ({ data }) => {
  try { self.postMessage({ revision: data.revision, result: analyzeText(data.text) }); }
  catch (error) { self.postMessage({ revision: data.revision, error: error.message }); }
};
