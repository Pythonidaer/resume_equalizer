// Explicit winkNLP Universal POS mapping. No fallback grammatical guesses.
export const CATEGORIES = Object.freeze([
  { tag: 'NOUN', label: 'Nouns' },
  { tag: 'PROPN', label: 'Proper nouns' },
  { tag: 'VERB', label: 'Verbs' },
  { tag: 'AUX', label: 'Auxiliary verbs' },
  { tag: 'ADJ', label: 'Adjectives' },
  { tag: 'ADV', label: 'Adverbs' },
  { tag: 'PRON', label: 'Pronouns' },
  { tag: 'DET', label: 'Determiners' },
  { tag: 'ADP', label: 'Adpositions (prepositions)' },
  { tag: 'CCONJ', label: 'Coordinating conjunctions' },
  { tag: 'SCONJ', label: 'Subordinating conjunctions' },
  { tag: 'PART', label: 'Particles' },
  { tag: 'NUM', label: 'Numerals' },
  { tag: 'INTJ', label: 'Interjections' },
  { tag: 'X', label: 'Unclassified terms' },
]);
export const DEFAULT_TAGS = new Set(['NOUN', 'PROPN', 'VERB', 'ADJ']);
