import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { createResumeWorkspace, createResumeState } from '../src/resume-workspace.js';
import { compareResume } from '../src/core/compare.js';

const tick=()=>new Promise(r=>setTimeout(r,0));
const html=await fs.readFile('index.html','utf8');
function setup(overrides={}) {
  const dom=new JSDOM(html,{url:'https://test.example/',pretendToBeVisual:true});
  globalThis.document=dom.window.document;
  globalThis.requestAnimationFrame=callback=>setTimeout(callback,0);
  const $=s=>dom.window.document.querySelector(s);
  const state={step:'resume',sourceText:'TypeScript developers build reusable components.',resume:createResumeState()};
  const renders=[];
  let destroyed=0;
  const session={pdf:{},destroy:async()=>{destroyed++;}};
  const pages=[{text:'TypeScript developed reusable components.',runs:[],content:{}},{text:'No shared terms.',runs:[],content:{}}];
  class Preview {cancel(){} async render(...args){renders.push(args);}}
  const workspace=createResumeWorkspace($('#resume-equalizer'),state,{openPDF:async()=>session,extractDocument:async()=>({text:pages.map(p=>p.text).join('\n'),pages,pageCount:2,emptyPages:[]}),compareInWorker:async(source,words,texts)=>compareResume(source,words,texts),PDFPreview:Preview,...overrides});
  const fire=(el,type)=>el.dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));
  const choose=name=>{Object.defineProperty($('#resume-pdf'),'files',{value:[{name,type:'application/pdf',size:20}],configurable:true});fire($('#resume-pdf'),'change');};
  workspace.prepare({kind:'visible',words:['TypeScript','developers','reusable','components']});
  return {dom,$,state,workspace,fire,choose,renders,get destroyed(){return destroyed;},session};
}
test('résumé comparison stores structured results, supports page and zoom controls, and explains no matches',async()=>{
  const s=setup();s.choose('resume.pdf');s.fire(s.$('#resume-form'),'submit');await tick();await tick();
  assert.equal(s.state.resume.pages.length,2);
  assert.equal(s.state.resume.comparison[0].matches.some(m=>m.kind==='partial'),true);
  assert.equal(s.$('#resume-preview').hidden,false);
  assert.equal(s.$('#page-position').textContent,'Page 1 of 2');
  s.$('#next-page').click();await tick();
  assert.equal(s.state.resume.activePage,2);
  assert.match(s.$('#page-match-status').textContent,/No matching/);
  s.$('#zoom-in').click();await tick();assert.equal(s.state.resume.zoom,1.25);
  s.$('#previous-page').click();await tick();assert.equal(s.state.resume.activePage,1);
  s.workspace.reset();
});
test('changing a résumé rejects a late open response and cannot restore its preview',async()=>{
  let release;
  const s=setup({openPDF:()=>new Promise(resolve=>{release=resolve;})});
  s.choose('first.pdf');s.fire(s.$('#resume-form'),'submit');await tick();
  s.choose('second.pdf');release(s.session);await tick();await tick();
  assert.equal(s.state.resume.file.name,'second.pdf');
  assert.equal(s.state.resume.comparison,null);
  assert.equal(s.$('#resume-preview').hidden,true);
  assert.equal(s.destroyed,1);
});
test('leaving while comparing prevents late matching results and hidden-step focus',async()=>{
  let release;
  const s=setup({compareInWorker:()=>new Promise(resolve=>{release=resolve;})});
  s.choose('resume.pdf');s.fire(s.$('#resume-form'),'submit');await tick();
  s.workspace.leave();s.state.step='keywords';release([{matches:[]}]);await tick();
  assert.equal(s.state.resume.comparison,null);
  assert.equal(s.$('#resume-preview').hidden,true);
  assert.notEqual(s.dom.window.document.activeElement,s.$('#resume-preview-heading'));
});
test('new target scope clears prior highlights while retaining the chosen file',async()=>{
  const s=setup();s.choose('resume.pdf');s.fire(s.$('#resume-form'),'submit');await tick();await tick();
  s.workspace.prepare({kind:'selected',words:['TypeScript']});
  assert.equal(s.state.resume.file.name,'resume.pdf');
  assert.equal(s.state.resume.comparison,null);
  assert.equal(s.$('#resume-preview').hidden,true);
  assert.equal(s.$('#comparison-scope').textContent,'Comparing selected keywords.');
});
test('image-only extraction error stays contextual and has no empty successful preview',async()=>{
  const s=setup({extractDocument:async()=>{throw new Error('No readable text found. This PDF may be image-only.');}});
  s.choose('scan.pdf');s.fire(s.$('#resume-form'),'submit');await tick();await tick();
  assert.match(s.$('#resume-error').textContent,/No readable text/);
  assert.equal(s.$('#resume-pdf').getAttribute('aria-invalid'),'true');
  assert.equal(s.$('#resume-preview').hidden,true);
  assert.equal(s.state.resume.comparison,null);
});
