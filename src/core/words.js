import { CATEGORIES } from './categories.js';

export const wordKey = (value) => value.normalize('NFC').toLocaleLowerCase('en-US');
const excluded = new Set(['PUNCT', 'SPACE', 'SYM']);

// This restores only surface spelling AFTER the unchanged document has been
// tagged. A composite inherits its first lexical token's contextual model tag.
// It does not assign a POS using a dictionary or a spelling/suffix rule.
export function restoreTechnicalTerms(source, tokens) {
  const pattern = /(?<![\p{L}\p{N}_])(?:\.[\p{L}][\p{L}\p{N}_]*|[\p{L}][\p{L}\p{N}_]*(?:\.[\p{L}\p{N}_]+)+(?:\+\+|#)?|[\p{L}][\p{L}\p{N}_]*(?:\+\+|#))(?![\p{L}\p{N}_])/gu;
  const spans = [...source.matchAll(pattern)].map((m) => ({ start: m.index, end: m.index + m[0].length, value: m[0] }));
  const output = [];
  let i = 0;
  for (const span of spans) {
    while (i < tokens.length && tokens[i].end <= span.start) output.push(tokens[i++]);
    const members = [];
    while (i < tokens.length && tokens[i].start < span.end) members.push(tokens[i++]);
    const head = members.find((t) => !excluded.has(t.tag));
    // Merge only complete, aligned source tokens, never slices of a larger token.
    if (head && members[0].start === span.start && members.at(-1).end === span.end) {
      output.push({ ...span, tag: head.tag, componentTags: members.map((t) => t.tag) });
    } else output.push(...members);
  }
  output.push(...tokens.slice(i));
  return output;
}

export function groupWords(tokens) {
  const buckets = new Map();
  for (const token of tokens) {
    if (excluded.has(token.tag) || !/[\p{L}\p{N}]/u.test(token.value)) continue;
    const tag = token.tag || 'UNRECOGNIZED';
    if (!buckets.has(tag)) buckets.set(tag, new Map());
    const key = wordKey(token.value);
    if (!buckets.get(tag).has(key)) buckets.get(tag).set(key, { key, value: token.value });
  }
  const known = new Set(CATEGORIES.map((c) => c.tag));
  const categories = [...CATEGORIES, ...[...buckets.keys()].filter((tag) => !known.has(tag)).map((tag) => ({ tag, label: `Unrecognized tag (${tag})` }))];
  return categories.filter((c) => buckets.has(c.tag)).map((c) => ({ ...c, words: [...buckets.get(c.tag).values()] }));
}
