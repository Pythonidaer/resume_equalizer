export function compareInWorker(sourceText, words, pages, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./workers/compare.worker.js', import.meta.url), { type: 'module' });
    const finish = (fn, value) => { worker.terminate(); signal.removeEventListener('abort', abort); fn(value); };
    const abort = () => finish(reject, signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) return abort();
    worker.onmessage = ({ data }) => data.error ? finish(reject, new Error(data.error)) : finish(resolve, data.result);
    worker.onerror = () => finish(reject, new Error('Comparison could not load. Reload the page and try again.'));
    worker.postMessage({ sourceText, words, pages });
  });
}
