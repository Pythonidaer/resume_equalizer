import test from 'node:test';
import assert from 'node:assert/strict';
import { compareResume, comparisonScope, partialSimilarity, matchesForRun, lexicalTokens } from '../src/core/compare.js';
import { createState, setAnalysis, selectionId, setCategoryVisible } from '../src/core/state.js';
import { analyzeText } from '../src/core/analyze.js';
import { pageLayout } from '../src/core/pdf-content.js';

test('exact word matches ignore case and preserve complete technical names',()=>{
  const [result]=compareResume('We use C++, C#, .NET, Node.js and TypeScript.',['C++','C#','.NET','Node.js','TypeScript'],['Experience with C++, C#, .net, Node.JS and typescript.']);
  assert.equal(result.matches.filter(m=>m.kind==='exact').length,5);
  assert(result.matches.some(m=>m.value==='Node.JS'));
  assert.equal(lexicalTokens('C++ C# .NET Node.js').map(t=>t.value).join('|'),'C++|C#|.NET|Node.js');
});
test('adjacent exact tokens form a phrase shared by the input',()=>{
  const [result]=compareResume('Build reusable components with Ruby on Rails.',['reusable','components','Ruby','on','Rails'],['We build reusable components with Ruby on Rails.']);
  assert.deepEqual(result.matches.map(m=>m.value),['reusable components','Ruby on Rails']);
});
test('partial rule is explicit, excludes short words and punctuation-bearing names',()=>{
  assert(partialSimilarity('developed','developers')>=.7);
  assert.equal(partialSimilarity('react','reactive'),0);
  assert.equal(partialSimilarity('test','testing'),0);
  assert.equal(partialSimilarity('node.js','node.jsx'),0);
  assert.equal(partialSimilarity('C++','C#'),0);
  const [result]=compareResume('Developers collaborate.',['Developers','collaborate'],['Developed and collaborated.']);
  assert.deepEqual(result.matches.map(m=>m.kind),['partial','partial']);
});
test('no substring, synonym, or technical-symbol false matches',()=>{
  const [result]=compareResume('Java, C++, and React.',['Java','C++','React'],['JavaScript C# proactive coding.']);
  assert.deepEqual(result.matches,[]);
});
test('scope uses selected words when present, otherwise only visible categories',()=>{
  const state=createState();setAnalysis(state,analyzeText('We develop reliable applications.'));
  assert.equal(comparisonScope(state).kind,'visible');
  assert(!comparisonScope(state).words.includes('We'));
  state.selected.add(selectionId('VERB','develop'));
  assert.deepEqual(comparisonScope(state),{kind:'selected',words:['develop']});
  setCategoryVisible(state,'VERB',false);
  assert.equal(comparisonScope(state).kind,'visible');
  assert(!comparisonScope(state).words.includes('develop'));
});
test('PDF run mapping splits highlights at real text-item boundaries without losing offsets',()=>{
  const items=[{str:'Type',width:20,transform:[10,0,0,10,0,20]},{str:'Script and ',width:55,transform:[10,0,0,10,20,20]},{str:'Node.js',width:35,transform:[10,0,0,10,75,20],hasEOL:true}];
  const layout=pageLayout(items);
  assert.equal(layout.text,'TypeScript and Node.js\n');
  const [{matches}]=compareResume('TypeScript Node.js',['TypeScript','Node.js'],[layout.text]);
  assert.deepEqual(matchesForRun(layout.runs[0],matches).map(m=>[m.start,m.end]),[[0,4]]);
  assert.deepEqual(matchesForRun(layout.runs[1],matches).map(m=>[m.start,m.end]),[[0,6]]);
  assert.deepEqual(matchesForRun(layout.runs[2],matches).map(m=>[m.start,m.end]),[[0,7]]);
});
test('phrase matching does not cross sentence boundaries or bridge missing input words',()=>{
  const [result]=compareResume('Reliable software. Testing teams.',['software','Testing'],['software testing']);
  assert.deepEqual(result.matches.map(m=>m.value),['software','testing']);
});
