export function analyzeInWorker(text, revision, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./workers/nlp.worker.js', import.meta.url), { type: 'module' });
    const finish = (callback, value) => {
      worker.terminate();
      signal.removeEventListener('abort', abort);
      callback(value);
    };
    const abort = () => finish(reject, signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) return abort();
    worker.onmessage = ({ data }) => {
      if (data.revision !== revision) return;
      data.error ? finish(reject, new Error(data.error)) : finish(resolve, data.result);
    };
    worker.onerror = () => finish(reject, new Error('The language model could not load. Reload the page and try again.'));
    worker.postMessage({ text, revision });
  });
}
