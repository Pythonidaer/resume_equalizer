import { wordKey } from './words.js';
import { selectedWords } from './state.js';

export function lexicalTokens(text) {
  const pattern = /\.?[\p{L}\p{N}]+(?:[._'’][\p{L}\p{N}]+)*(?:\++|#+)?/gu;
  return [...text.matchAll(pattern)].map(m => ({ value: m[0], key: wordKey(m[0]), start: m.index, end: m.index + m[0].length }));
}
export function comparisonScope(state) {
  const selected = selectedWords(state);
  const words = selected.length ? selected : (state.analysis?.groups ?? []).filter(g => state.visible.has(g.tag)).flatMap(g => g.words.map(w => w.value));
  return { kind: selected.length ? 'selected' : 'visible', words: [...new Map(words.map(value => [wordKey(value), value])).values()] };
}
export function partialSimilarity(a, b) {
  if (a === b || !/^[a-z]{5,}$/u.test(a) || !/^[a-z]{5,}$/u.test(b)) return 0;
  let common = 0;
  while (common < Math.min(a.length, b.length) && a[common] === b[common]) common++;
  return common >= 5 && common / Math.max(a.length, b.length) >= .7 ? common / Math.max(a.length, b.length) : 0;
}

// Explicit lexical matching; no inferred synonyms, fit score, or stemming.
export function compareResume(sourceText, scopeWords, pages) {
  const allowed = new Set(scopeWords.flatMap(word => lexicalTokens(word).map(t => t.key)));
  const source = lexicalTokens(sourceText);
  const exact = new Map();
  source.forEach((token, index) => {
    if (!allowed.has(token.key)) return;
    if (!exact.has(token.key)) exact.set(token.key, { value: token.value, positions: [] });
    exact.get(token.key).positions.push(index);
  });
  const prefixes = new Map();
  for (const [key, info] of exact) {
    if (!/^[a-z]{5,}$/u.test(key)) continue;
    const prefix = key.slice(0, 5);
    if (!prefixes.has(prefix)) prefixes.set(prefix, []);
    prefixes.get(prefix).push({ key, ...info });
  }
  return pages.map(text => {
    const tokens = lexicalTokens(text);
    const matches = [];
    for (const token of tokens) {
      const direct = exact.get(token.key);
      if (direct) matches.push({ ...token, kind: 'exact', sourceValue: direct.value, sourcePositions: direct.positions });
      else {
        let best = null;
        let score = 0;
        for (const candidate of prefixes.get(token.key.slice(0, 5)) ?? []) {
          const similarity = partialSimilarity(token.key, candidate.key);
          if (similarity > score) { score = similarity; best = candidate; }
        }
        if (best) matches.push({ ...token, kind: 'partial', sourceValue: best.value, sourcePositions: best.positions });
      }
    }
    // Adjacent exact words shared by both documents are one phrase highlight.
    const spans = [];
    for (const match of matches) {
      const previous = spans.at(-1);
      const priorEnds = new Set(previous?.sourceEnds ?? []);
      const candidates = previous?.kind === 'exact' && match.kind === 'exact' && /^[\s-]+$/u.test(text.slice(previous.end, match.start))
        ? match.sourcePositions.filter(position => priorEnds.has(position - 1) && /^[\s-]+$/u.test(sourceText.slice(source[position - 1].end, source[position].start))) : [];
      if (candidates.length) {
        previous.end = match.end;
        previous.value = text.slice(previous.start, previous.end);
        previous.sourceValue += ` ${match.sourceValue}`;
        previous.sourceEnds = candidates;
      } else spans.push({ start: match.start, end: match.end, value: match.value, sourceValue: match.sourceValue, kind: match.kind, sourceEnds: match.sourcePositions });
    }
    return { matches: spans.map(({ sourceEnds, ...span }) => span) };
  });
}

export function matchesForRun(run, matches) {
  return matches.filter(m => m.start < run.end && m.end > run.start).map(m => ({ ...m, start: Math.max(m.start, run.start) - run.start, end: Math.min(m.end, run.end) - run.start }));
}
