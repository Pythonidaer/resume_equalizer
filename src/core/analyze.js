import winkNLP from 'wink-nlp';
import model from 'wink-eng-lite-web-model';
import { restoreTechnicalTerms, groupWords } from './words.js';

const nlp = winkNLP(model, ['sbd', 'pos']);
export function analyzeText(source) {
  // Preserve sentence context: one readDoc call for the ENTIRE original input.
  const doc = nlp.readDoc(source);
  const tokens = [];
  let cursor = 0;
  doc.tokens().each((token) => {
    const value = token.out();
    const start = source.indexOf(value, cursor);
    if (start < 0) throw new Error('The parser could not preserve this text. Try plain text without unusual control characters.');
    const end = start + value.length;
    tokens.push({ value, tag: token.out(nlp.its.pos), start, end });
    cursor = end;
  });
  const terms = restoreTechnicalTerms(source, tokens);
  return { sourceText: source, sentences: doc.sentences().out(), tokens, terms, groups: groupWords(terms), parser: { name: 'winkNLP', model: 'wink-eng-lite-web-model', tagset: 'Universal POS' } };
}
