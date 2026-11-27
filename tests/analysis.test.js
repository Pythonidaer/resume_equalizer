import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeText } from '../src/core/analyze.js';
import { groupWords, wordKey } from '../src/core/words.js';
import { validateText, validateFile } from '../src/core/limits.js';
import { createState, setAnalysis, clearAnalysis, selectedWords, selectionId, setCategoryVisible } from '../src/core/state.js';
const words = (result, tag) => result.groups.find((g) => g.tag === tag)?.words.map((w) => w.value) ?? [];

test('manually reviewed job-description fixture uses contextual model tags', () => {
  const result = analyzeText('We develop reliable applications quickly. The team will test the software.');
  assert.deepEqual(words(result,'NOUN'), ['applications','team','software']);
  assert.deepEqual(words(result,'VERB'), ['develop','test']);
  assert.deepEqual(words(result,'ADJ'), ['reliable']);
  assert.deepEqual(words(result,'ADV'), ['quickly']);
  assert.deepEqual(words(result,'AUX'), ['will']);
  assert.equal(result.sentences.length,2);
});
test('record and lead have different tags in different sentence contexts', () => {
  const result = analyzeText('I record a record. The lead will lead the team.');
  assert.deepEqual(result.tokens.filter((t)=>t.value === 'record').map((t)=>t.tag),['VERB','NOUN']);
  assert.deepEqual(result.tokens.filter((t)=>t.value === 'lead').map((t)=>t.tag),['NOUN','VERB']);
});
test('auxiliaries, adpositions, and conjunction types remain distinct', () => {
  const result = analyzeText('I can work if you are ready, and we work with teams.');
  assert.deepEqual(words(result,'AUX'),['can','are']);
  assert.deepEqual(words(result,'ADP'),['with']);
  assert.deepEqual(words(result,'CCONJ'),['and']);
  assert.deepEqual(words(result,'SCONJ'),['if']);
});
test('technical names remain intact after full-context tagging', () => {
  const result = analyzeText('We use C++, C#, .NET, Node.js, and TypeScript.');
  assert.deepEqual(words(result,'PROPN'),['C++','C#','.NET','Node.js','TypeScript']);
  assert(!result.groups.some((g)=>['PUNCT','SPACE','SYM'].includes(g.tag)));
  assert(!result.terms.some((t)=>t.value==='js'));
});
test('normalization deduplicates case within categories but keeps forms and spelling', () => {
  const result = groupWords([{value:'TypeScript',tag:'PROPN'},{value:'typescript',tag:'PROPN'},{value:'build',tag:'VERB'},{value:'Build',tag:'VERB'},{value:'building',tag:'VERB'},{value:'builds',tag:'VERB'},{value:'colour',tag:'NOUN'},{value:'color',tag:'NOUN'}]);
  assert.deepEqual(result.find(g=>g.tag==='VERB').words.map(w=>w.value),['build','building','builds']);
  assert.deepEqual(result.find(g=>g.tag==='PROPN').words.map(w=>w.value),['TypeScript']);
  assert.equal(result.find(g=>g.tag==='NOUN').words.length,2);
  assert.equal(wordKey('Résumé'),'résumé');
});
test('unknown tags are explicit and punctuation/whitespace do not become groups', () => {
  const result = groupWords([{value:'foreign',tag:'X'},{value:'unexpected',tag:'NEW_TAG'},{value:'.',tag:'PUNCT'},{value:'\n',tag:'SPACE'}]);
  assert.deepEqual(result.map(g=>g.label),['Unclassified terms','Unrecognized tag (NEW_TAG)']);
});
test('selection copy is unique across categories and hides no invisible selections', () => {
  const state = createState();
  setAnalysis(state,analyzeText('I record a record. The lead will lead the team.'));
  state.selected.add(selectionId('NOUN','record'));
  state.selected.add(selectionId('VERB','record'));
  state.selected.add(selectionId('VERB','lead'));
  assert.deepEqual(selectedWords(state),['record','lead']);
  setCategoryVisible(state,'VERB',false);
  assert.deepEqual(selectedWords(state),['record']);
  assert(!state.selected.has(selectionId('VERB','lead')));
  setCategoryVisible(state,'NOUN',false);
  assert.deepEqual(selectedWords(state),[]);
  setCategoryVisible(state,'VERB',true);
  assert.deepEqual(selectedWords(state),[]);
});
test('reanalysis clears previous selections and old results', () => {
  const state=createState();
  setAnalysis(state,analyzeText('We build applications.'));
  state.selected.add(selectionId('VERB','build'));
  setAnalysis(state,analyzeText('They test software.'));
  assert.equal(state.selected.size,0);
  assert.equal(state.sourceText,'They test software.');
  clearAnalysis(state);
  assert.equal(state.analysis,null);
});
test('empty and oversized text and invalid file types fail contextually', () => {
  assert.throws(()=>validateText('  '),/Paste some text/);
  assert.throws(()=>validateText('a'.repeat(60001)),/60,000/);
  assert.throws(()=>validateFile(null),/Choose a PDF/);
  assert.throws(()=>validateFile({name:'text.txt',type:'text/plain',size:10}),/\.pdf/);
  assert.throws(()=>validateFile({name:'empty.pdf',type:'application/pdf',size:0}),/empty/);
  assert.throws(()=>validateFile({name:'large.pdf',type:'application/pdf',size:9*1024*1024}),/8 MB/);
});
test('model limitations are observed rather than replaced by dictionary guesses', () => {
  const result=analyzeText('You will work with React and TypeScript.');
  assert.equal(result.tokens.find(t=>t.value==='React').tag,'VERB');
});
