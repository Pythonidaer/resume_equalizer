import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBulletPrompt, checkedKeywordGroups } from '../src/core/bullet-prompt.js';
import { createState, setAnalysis, setCategoryVisible, selectionId } from '../src/core/state.js';
import { analyzeText } from '../src/core/analyze.js';

test('bullet prompt uses full original input and all checked-category words regardless of individual selections',()=>{
  const source='We build accessible web applications with TypeScript, Node.js, C++, and C#.';
  const state=createState();setAnalysis(state,analyzeText(source));
  const before=buildBulletPrompt(state);
  state.selected.add(selectionId('VERB','build'));
  assert.equal(buildBulletPrompt(state),before);
  assert(before.includes(`BEGIN JOB DESCRIPTION\n${source}\nEND JOB DESCRIPTION`));
  for(const group of checkedKeywordGroups(state)) for(const word of group.words) assert(before.includes(word.value));
  assert(before.includes('Node.js'));
  assert(before.includes('C++'));
  assert(before.includes('C#'));
  assert(!before.includes('Résumé page'));
});
test('unchecked categories do not populate the keyword section and empty filters disable prompt creation',()=>{
  const state=createState();setAnalysis(state,analyzeText('We build accessible applications.'));
  setCategoryVisible(state,'ADJ',false);
  const keywordSection=buildBulletPrompt(state).split('WORDS AND PHRASES FROM CHECKED CATEGORIES\n')[1].split('\n\nBEGIN JOB DESCRIPTION')[0];
  assert(!keywordSection.includes('Adjectives:'));
  assert(!keywordSection.includes('accessible'));
  for(const tag of [...state.visible])setCategoryVisible(state,tag,false);
  assert.equal(buildBulletPrompt(state),'');
  assert.equal(buildBulletPrompt(createState()),'');
});
test('prompt asks for the four user modes, includes future drafts and wording iteration, and replaces stale input',()=>{
  const state=createState();setAnalysis(state,analyzeText('We build applications.'));
  const prompt=buildBulletPrompt(state);
  for(const mode of ['Perfect resume for role','Maximum resume for my experience','Optimal resume for my experience','Add to global resume'])assert(prompt.includes(mode));
  assert(prompt.includes('First ask which mode I want'));
  assert(prompt.includes('Future master résumé'));
  assert(prompt.includes('bracketed placeholders'));
  assert(prompt.includes('progressively dial the wording'));
  setAnalysis(state,analyzeText('They test software.'));
  const updated=buildBulletPrompt(state);
  assert(updated.includes('They test software.'));
  assert(!updated.includes('We build applications.'));
});
