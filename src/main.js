import './style.css';
import { createState, clearAnalysis, setAnalysis, setCategoryVisible, selectedWords } from './core/state.js';
import { validateText, validateFile } from './core/limits.js';
import { analyzeInWorker } from './analysis-client.js';
import { extractPDF } from './pdf-extraction.js';
import { renderResults, updateSelection } from './render.js';
import { comparisonScope } from './core/compare.js';
import { createResumeWorkspace, createResumeState } from './resume-workspace.js';
import { buildBulletPrompt, checkedKeywordGroups } from './core/bullet-prompt.js';

const root = document.querySelector('#resume-equalizer');
const $ = (selector) => root.querySelector(selector);
const state = createState();
state.resume = createResumeState();
const resumeWorkspace = createResumeWorkspace(root, state);
let controller;
let copyStatusTimer;
let copyRequest = 0;
const refs = { bar: $('#copy-bar'), count: $('#selection-count') };
const tabs = [$('#paste-tab'), $('#pdf-tab')];
const panels = [$('#paste-panel'), $('#pdf-panel')];

function showStep(step, focus = true) {
  if (state.step === 'resume' && step !== 'resume') resumeWorkspace.leave();
  state.step = step;
  $('#input-step').hidden = step !== 'input';
  $('#keywords-step').hidden = step !== 'keywords';
  $('#resume-step').hidden = step !== 'resume';
  if (focus) $({ input: '#input-heading', keywords: '#results-heading', resume: '#resume-heading' }[step]).focus();
}
$('#continue-resume').addEventListener('click', () => {
  copyReset();
  showStep('resume');
  resumeWorkspace.prepare(comparisonScope(state));
});
$('#back-to-keywords').addEventListener('click', () => showStep('keywords'));
function syncSelection() {
  updateSelection(state, refs);
  $('#continue-resume').disabled = !comparisonScope(state).words.length;
  $('#copy-bullet-prompt').disabled = !checkedKeywordGroups(state).length;
}
$('#back-to-input').addEventListener('click', () => {
  copyReset();
  showStep('input');
});
$('#start-over').addEventListener('click', startOver);

function copyReset() {
  copyRequest++;
  clearTimeout(copyStatusTimer);
  $('#copy-status').textContent = '';
  $('#copy-status').removeAttribute('data-tone');
  $('#manual-copy').hidden = true;
  $('#manual-keywords').value = '';
}
function showCopyStatus(message, dismiss = false) {
  clearTimeout(copyStatusTimer);
  $('#copy-status').dataset.tone = dismiss ? 'success' : 'error';
  $('#copy-status').textContent = message;
  if (dismiss) copyStatusTimer = setTimeout(() => {
    $('#copy-status').textContent = '';
  }, 4000);
}
function errorMessage(message = '') {
  $('#input-error').textContent = message;
  $('#input-error').hidden = !message;
  $('#source-text').setAttribute('aria-invalid', String(!!message && state.mode === 'paste'));
  $('#source-pdf').setAttribute('aria-invalid', String(!!message && state.mode === 'pdf'));
}
function setBusy(busy) {
  state.busy = busy;
  $('#analyze').textContent = busy ? 'Analyzing…' : 'Analyze';
  // Keep Analyze available: a new request cancels the previous request.
  $('.results-column').setAttribute('aria-busy', String(busy));
}
function invalidate() {
  resumeWorkspace.reset();
  state.revision++;
  controller?.abort(new DOMException('Input changed', 'AbortError'));
  controller = null;
  clearAnalysis(state);
  renderResults($('#results'), state);
  syncSelection();
  copyReset();
  errorMessage();
  setBusy(false);
  $('#processing-status').textContent = '';
  $('#result-status').textContent = '';
  $('#pdf-status').textContent = '';
  showStep('input', false);
}
function updateTabs(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    panels[i].hidden = i !== index;
  });
}
function changeTab(index) {
  if (state.mode === (index === 0 ? 'paste' : 'pdf')) return;
  invalidate();
  state.mode = index === 0 ? 'paste' : 'pdf';
  updateTabs(index);
}
function startOver() {
  invalidate();
  state.mode = 'paste';
  state.sourceText = '';
  state.file = null;
  $('#input-form').reset();
  $('#manual-copy-label').textContent = 'Selected keywords';
  updateTabs(0);
  showStep('input');
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => changeTab(index));
  tab.addEventListener('keydown', (event) => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = 1 - index;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = 1;
    if (next === undefined) return;
    event.preventDefault();
    changeTab(next);
    tabs[next].focus();
  });
});
$('#source-text').addEventListener('input', () => {
  invalidate();
  state.sourceText = $('#source-text').value;
});
$('#source-pdf').addEventListener('change', () => {
  invalidate();
  state.file = $('#source-pdf').files[0] ?? null;
  if (state.file) {
    try { validateFile(state.file); }
    catch (error) { errorMessage(error.message); }
  }
});
$('#input-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  invalidate();
  const revision = state.revision;
  const active = new AbortController();
  controller = active;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    active.abort(new DOMException('Processing timed out', 'TimeoutError'));
  }, 45000);
  try {
    let text = $('#source-text').value;
    let pdf = null;
    if (state.mode === 'paste') validateText(text);
    else validateFile(state.file);
    setBusy(true);
    if (state.mode === 'pdf') {
      $('#processing-status').textContent = 'Reading PDF…';
      pdf = await extractPDF(state.file, { signal: active.signal, onProgress: (message) => {
        if (revision === state.revision) $('#processing-status').textContent = message;
      } });
      text = pdf.text;
    }
    if (revision !== state.revision) return;
    $('#processing-status').textContent = '';
    const analysis = await analyzeInWorker(text, revision, active.signal);
    if (revision !== state.revision) return;
    if (!analysis.groups.length) throw new Error('No words found. Add text containing words and try again.');
    setAnalysis(state, analysis);
    state.pdf = pdf;
    renderResults($('#results'), state);
    syncSelection();
    setBusy(false);
    showStep('keywords');
    $('#result-status').textContent = 'Analysis complete. Keywords are ready.';
    $('#processing-status').textContent = '';
    $('#pdf-status').textContent = pdf?.emptyPages.length ? `Some pages have no readable text (${pdf.emptyPages.join(', ')}). Only extracted text was analyzed.` : '';
  } catch (error) {
    if (revision !== state.revision) return;
    errorMessage(timedOut ? 'Processing took too long. Try a smaller document or shorter text.' : error.message);
    $('#processing-status').textContent = '';
  } finally {
    clearTimeout(timeout);
    if (revision === state.revision) {
      setBusy(false);
      controller = null;
    }
  }
});
$('#results').addEventListener('change', (event) => {
  const tag = event.target.dataset.filter;
  if (!tag) return;
  setCategoryVisible(state, tag, event.target.checked);
  for (const section of $('#results').querySelectorAll('[data-group]')) {
    if (section.dataset.group !== tag) continue;
    section.hidden = !event.target.checked;
    for (const word of section.querySelectorAll('[data-word]')) word.setAttribute('aria-pressed', String(state.selected.has(word.dataset.word)));
  }
  $('#no-visible').hidden = state.visible.size > 0;
  syncSelection();
  copyReset();
});
$('#results').addEventListener('click', (event) => {
  const filterToggle = event.target.closest('#categories-toggle');
  if (filterToggle) {
    const expanded = filterToggle.getAttribute('aria-expanded') !== 'true';
    filterToggle.setAttribute('aria-expanded', String(expanded));
    $('#category-panel').hidden = !expanded;
  }
  const toggle = event.target.closest('[data-toggle]');
  if (toggle) {
    const tag = toggle.dataset.toggle;
    state.expanded.has(tag) ? state.expanded.delete(tag) : state.expanded.add(tag);
    toggle.setAttribute('aria-expanded', String(state.expanded.has(tag)));
    $(`#${toggle.getAttribute('aria-controls')}`).hidden = !state.expanded.has(tag);
  }
  const word = event.target.closest('[data-word]');
  if (word) {
    const id = word.dataset.word;
    state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id);
    word.setAttribute('aria-pressed', String(state.selected.has(id)));
    syncSelection();
    copyReset();
  }
});
async function copyText(getText, successMessage, manualLabel) {
  if (state.step !== 'keywords') return;
  const text = getText();
  if (!text) return;
  const revision = state.revision;
  copyReset();
  const request = copyRequest;
  const isCurrent = () => state.step === 'keywords' && revision === state.revision && request === copyRequest && text === getText();
  try {
    await navigator.clipboard.writeText(text);
    if (isCurrent()) showCopyStatus(successMessage, true);
  } catch {
    if (!isCurrent()) return;
    showCopyStatus('Clipboard access failed. Copy the selected text below using your device’s copy command.');
    $('#manual-copy-label').textContent = manualLabel;
    $('#manual-copy').hidden = false;
    $('#manual-keywords').value = text;
    $('#manual-keywords').focus();
    $('#manual-keywords').select();
  }
}
$('#copy-keywords').addEventListener('click', () => {
  void copyText(() => selectedWords(state).join('\n'), 'Keywords copied.', 'Selected keywords');
});
$('#copy-bullet-prompt').addEventListener('click', () => {
  void copyText(() => buildBulletPrompt(state), 'Bullet prompt copied.', 'Bullet prompt');
});
