import { validateFile } from './core/limits.js';
import { openPDF } from './pdf-extraction.js';
import { extractDocument } from './core/pdf-content.js';
import { compareInWorker } from './compare-client.js';
import { PDFPreview } from './pdf-preview.js';

export function createResumeState() {
  return { file: null, scope: null, sourceText: '', pages: [], comparison: null, activePage: 1, zoom: 1, busy: false };
}
export function createResumeWorkspace(root, state, dependencies = {}) {
  const $ = selector => root.querySelector(selector);
  const openDocument = dependencies.openPDF ?? openPDF;
  const extract = dependencies.extractDocument ?? extractDocument;
  const compare = dependencies.compareInWorker ?? compareInWorker;
  const Preview = dependencies.PDFPreview ?? PDFPreview;
  let session = null;
  let controller = null;
  let revision = 0;
  const preview = new Preview($('#pdf-stage'), $('#highlighted-text-list'));
  function message(text = '') {
    $('#resume-error').textContent = text;
    $('#resume-error').hidden = !text;
    $('#resume-pdf').setAttribute('aria-invalid', String(!!text));
    $('#resume-pdf').setAttribute('aria-invalid', String(!!text));
  }
  function busy(value) {
    state.resume.busy = value;
    $('#compare-resume').textContent = value ? 'Comparing…' : 'Compare résumé';
    $('#compare-resume').setAttribute('aria-busy', String(value));
    $('#resume-preview').setAttribute('aria-busy', String(value));
    $('#previous-page').disabled = value || state.resume.activePage <= 1;
    $('#next-page').disabled = value || state.resume.activePage >= state.resume.pages.length;
  }
  function cancel() {
    revision++;
    controller?.abort(new DOMException('Comparison cancelled', 'AbortError'));
    controller = null;
    preview.cancel();
    busy(false);
  }
  async function discard() {
    cancel();
    const old = session;
    session = null;
    state.resume.comparison = null;
    state.resume.pages = [];
    state.resume.sourceText = '';
    $('#resume-preview').hidden = true;
    $('#pdf-stage').replaceChildren();
    $('#resume-note').textContent = '';
    if (old) await old.destroy();
  }
  function updateHighlights() {
    $('#pdf-stage').classList.toggle('hide-exact', !$('#show-exact').checked);
    $('#pdf-stage').classList.toggle('hide-partial', !$('#show-partial').checked);
    $('#highlighted-text-list').classList.toggle('hide-exact', !$('#show-exact').checked);
    $('#highlighted-text-list').classList.toggle('hide-partial', !$('#show-partial').checked);
  }
  async function renderPage() {
    if (!session || !state.resume.comparison) return;
    const activeRevision = revision;
    const pageNumber = state.resume.activePage;
    $('#page-position').textContent = `Page ${pageNumber} of ${state.resume.pages.length}`;
    $('#zoom-level').textContent = state.resume.zoom === 1 ? 'Fit width' : `${Math.round(state.resume.zoom * 100)}%`;
    $('#previous-page').disabled = pageNumber <= 1;
    $('#next-page').disabled = pageNumber >= state.resume.pages.length;
    const matches = state.resume.comparison[pageNumber - 1].matches;
    $('#page-match-status').textContent = matches.length ? '' : 'No matching keywords found on this page.';
    try {
      await preview.render(session, state.resume.pages[pageNumber - 1], matches, pageNumber, state.resume.zoom);
      if (revision !== activeRevision) return;
      updateHighlights();
    } catch (error) {
      if (revision === activeRevision) {
        message(error.message);
        if (state.resume.busy) throw error;
      }
    }
  }
  $('#resume-pdf').addEventListener('change', () => {
    void discard();
    state.resume.file = $('#resume-pdf').files[0] ?? null;
    message();
    if (state.resume.file) {
      try { validateFile(state.resume.file); } catch (error) { message(error.message); }
    }
  });
  $('#resume-form').addEventListener('submit', async event => {
    event.preventDefault();
    const discarded = discard();
    const current = revision;
    await discarded;
    if (current !== revision || state.step !== 'resume') return;
    message();
    const active = new AbortController();
    controller = active;
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; active.abort(new DOMException('Timed out', 'TimeoutError')); }, 45000);
    try {
      if (!state.resume.file) throw new Error('Choose a résumé PDF before comparing.');
      validateFile(state.resume.file);
      if (!state.resume.scope?.words.length) throw new Error('Go back to Keywords and choose a category or select words.');
      busy(true);
      const opened = await openDocument(state.resume.file, { signal: active.signal });
      if (current !== revision) { await opened.destroy(); return; }
      session = opened;
      const extracted = await extract(session.pdf, { signal: active.signal, includeLayout: true });
      if (current !== revision) return;
      const comparison = await compare(state.sourceText, state.resume.scope.words, extracted.pages.map(page => page.text), active.signal);
      if (current !== revision || state.step !== 'resume') return;
      state.resume.sourceText = extracted.text;
      state.resume.pages = extracted.pages;
      state.resume.comparison = comparison;
      state.resume.activePage = 1;
      state.resume.zoom = 1;
      $('#resume-preview').hidden = false;
      $('#page-navigation').hidden = extracted.pageCount <= 1;
      $('#resume-note').textContent = extracted.emptyPages.length ? `Pages without readable text: ${extracted.emptyPages.join(', ')}. Those pages have no highlights.` : '';
      await renderPage();
      if (current !== revision) return;
      $('#resume-preview-heading').focus();
    } catch (error) {
      if (current !== revision) return;
      message(timedOut ? 'Comparison took too long. Try a smaller PDF.' : /^No readable text/.test(error.message) ? 'No readable text found in this résumé. Use a text-based PDF; OCR is not included.' : error.message);
      $('#resume-preview').hidden = true;
      const old = session; session = null;
      if (old) await old.destroy();
    } finally {
      clearTimeout(timeout);
      if (current === revision) { busy(false); controller = null; }
    }
  });
  $('#previous-page').addEventListener('click', () => { if (state.resume.activePage > 1) { state.resume.activePage--; void renderPage(); } });
  $('#next-page').addEventListener('click', () => { if (state.resume.activePage < state.resume.pages.length) { state.resume.activePage++; void renderPage(); } });
  $('#zoom-in').addEventListener('click', () => { state.resume.zoom = Math.min(2.5, state.resume.zoom + .25); void renderPage(); });
  $('#zoom-out').addEventListener('click', () => { state.resume.zoom = Math.max(.75, state.resume.zoom - .25); void renderPage(); });
  $('#show-exact').addEventListener('change', updateHighlights);
  $('#show-partial').addEventListener('change', updateHighlights);
  let resizeTimer;
  let width = 0;
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(entries => {
    const nextWidth = entries[0].contentRect.width;
    if (Math.abs(width - nextWidth) < 1 || !nextWidth) return;
    width = nextWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state.step === 'resume') void renderPage(); }, 180);
  }).observe($('#pdf-stage'));
  return {
    prepare(scope) {
      const changed = JSON.stringify(scope) !== JSON.stringify(state.resume.scope);
      if (changed) void discard();
      state.resume.scope = scope;
      $('#comparison-scope').textContent = scope.kind === 'selected' ? 'Comparing selected keywords.' : 'Comparing visible keyword categories.';
      message();
      if (!changed && state.resume.comparison) requestAnimationFrame(() => { void renderPage(); });
    },
    leave() { if (state.resume.busy) void discard(); else preview.cancel(); },
    reset() {
      void discard();
      state.resume = createResumeState();
      $('#resume-pdf').value = '';
      $('#comparison-scope').textContent = '';
      $('#highlighted-text-list').replaceChildren();
      $('#page-match-status').textContent = '';
      $('#page-position').textContent = '';
      $('#zoom-level').textContent = 'Fit width';
      $('#page-navigation').hidden = true;
      $('#show-exact').checked = true;
      $('#show-partial').checked = true;
      $('.matching-rules').open = false;
      $('.highlighted-terms').open = false;
      updateHighlights();
      message();
    },
  };
}
