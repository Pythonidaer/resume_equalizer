import { DEFAULT_TAGS } from './categories.js';

export function createState() {
  return { step: 'input', mode: 'paste', sourceText: '', file: null, pdf: null, analysis: null, visible: new Set(), expanded: new Set(), selected: new Set(), revision: 0, busy: false };
}
export const selectionId = (tag, key) => JSON.stringify([tag, key]);
export function clearAnalysis(state) {
  state.analysis = null;
  state.pdf = null;
  state.visible.clear();
  state.expanded.clear();
  state.selected.clear();
}
export function setAnalysis(state, analysis) {
  clearAnalysis(state);
  state.analysis = analysis;
  state.sourceText = analysis.sourceText;
  state.visible = new Set(analysis.groups.filter((g) => DEFAULT_TAGS.has(g.tag)).map((g) => g.tag));
  if (!state.visible.size) state.visible = new Set(analysis.groups.map((g) => g.tag));
  state.expanded = new Set();
}
export function setCategoryVisible(state, tag, visible) {
  if (visible) state.visible.add(tag);
  else {
    state.visible.delete(tag);
    for (const word of state.analysis?.groups.find((g) => g.tag === tag)?.words ?? []) state.selected.delete(selectionId(tag, word.key));
  }
}
export function selectedWords(state) {
  const unique = new Map();
  for (const group of state.analysis?.groups ?? []) {
    if (!state.visible.has(group.tag)) continue;
    for (const word of group.words) {
      if (state.selected.has(selectionId(group.tag, word.key)) && !unique.has(word.key)) unique.set(word.key, word.value);
    }
  }
  return [...unique.values()];
}
