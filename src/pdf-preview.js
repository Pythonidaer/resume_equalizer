import { matchesForRun } from './core/compare.js';

export class PDFPreview {
  constructor(stage, summary) {
    this.stage = stage;
    this.summary = summary;
    this.generation = 0;
    this.tasks = [];
  }
  cancel() {
    this.generation++;
    this.tasks.forEach(task => task.cancel());
    this.tasks = [];
  }
  async render(session, layout, matches, number, zoom = 1) {
    this.cancel();
    const generation = this.generation;
    const page = await session.pdf.getPage(number);
    if (generation !== this.generation) return;
    const base = page.getViewport({ scale: 1 });
    const scale = Math.max(0.1, (this.stage.clientWidth - 2) / base.width) * zoom;
    const viewport = page.getViewport({ scale });
    const sheet = document.createElement('div');
    sheet.className = 'pdf-sheet';
    sheet.style.width = `${viewport.width}px`;
    sheet.style.height = `${viewport.height}px`;
    sheet.style.setProperty('--total-scale-factor', scale);
    sheet.style.setProperty('--scale-round-x', '1px');
    sheet.style.setProperty('--scale-round-y', '1px');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(6000000 / (viewport.width * viewport.height)));
    canvas.width = Math.ceil(viewport.width * pixelRatio);
    canvas.height = Math.ceil(viewport.height * pixelRatio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const layer = document.createElement('div');
    layer.className = 'pdf-text-layer';
    layer.setAttribute('aria-label', `Résumé page ${number}`);
    sheet.append(canvas, layer);
    this.stage.replaceChildren(sheet);
    const renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport, transform: [pixelRatio, 0, 0, pixelRatio, 0, 0] });
    const textTask = new session.pdfjs.TextLayer({ textContentSource: layout.content, container: layer, viewport });
    this.tasks = [renderTask, textTask];
    try { await Promise.all([renderTask.promise, textTask.render()]); }
    catch (error) {
      if (generation !== this.generation || error.name === 'RenderingCancelledException' || error.name === 'AbortException') return;
      throw new Error('The PDF preview could not render. Try a different PDF.');
    }
    if (generation !== this.generation) return;
    this.tasks = [];
    const stringRuns = layout.runs;
    textTask.textDivs.forEach((div, index) => {
      const run = stringRuns[index];
      if (!run) return;
      const value = textTask.textContentItemsStr[index];
      const hits = matchesForRun(run, matches);
      if (!hits.length) return;
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const hit of hits) {
        fragment.append(document.createTextNode(value.slice(cursor, hit.start)));
        const mark = document.createElement('mark');
        mark.className = `match-${hit.kind}`;
        mark.textContent = value.slice(hit.start, hit.end);
        mark.title = `${hit.kind === 'exact' ? 'Exact' : 'Partial'} match: ${hit.sourceValue}`;
        fragment.append(mark);
        cursor = hit.end;
      }
      fragment.append(document.createTextNode(value.slice(cursor)));
      div.replaceChildren(fragment);
    });
    this.summary.replaceChildren();
    const unique = new Map(matches.map(m => [`${m.kind}:${m.value.toLowerCase()}:${m.sourceValue.toLowerCase()}`, m]));
    for (const hit of unique.values()) {
      const item = document.createElement('li');
      const mark = document.createElement('mark');
      mark.className = `match-${hit.kind}`;
      mark.textContent = hit.value;
      item.append(mark, document.createTextNode(hit.kind === 'exact' ? ' — exact' : ` — partial match for ${hit.sourceValue}`));
      this.summary.append(item);
    }
  }
}
