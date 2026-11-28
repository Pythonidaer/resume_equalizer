import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
import { analyzeText } from '../src/core/analyze.js';
registerHooks({load(url, context, next) { if(url.endsWith('.css'))return {format:'module',source:'export {};',shortCircuit:true}; return next(url,context); }});
const dom=new JSDOM(await fs.readFile('index.html','utf8'),{url:'https://test.example/'});
Object.defineProperty(globalThis,'document',{value:dom.window.document,configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{clipboard:{writeText:async()=>{}}},configurable:true});
const workers=[];
class FakeWorker {
  constructor(){workers.push(this);}
  postMessage(data){this.data=data;}
  terminate(){this.terminated=true;}
  deliver(){this.onmessage({data:{revision:this.data.revision,result:analyzeText(this.data.text)}});}
}
globalThis.Worker=FakeWorker;
await import('../src/main.js');
const $=s=>document.querySelector(s);
const fire=(el,type)=>el.dispatchEvent(new dom.window.Event(type,{bubbles:true,cancelable:true}));
const tick=()=>new Promise(r=>setTimeout(r,0));
async function analyze(text) {
  $('#source-text').value=text;fire($('#source-text'),'input');fire($('#input-form'),'submit');
  workers.at(-1).deliver();await tick();
}
test('the initial and invalid-input flow shows only Step 1',async()=>{
  assert.equal($('#input-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
  fire($('#input-form'),'submit');await tick();
  assert.equal($('#input-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
  assert.match($('#input-error').textContent,/Paste some text/);
});
test('successful analysis advances to Keywords and Back preserves the source with keyboard focus',async()=>{
  await analyze('We develop applications.');
  assert.equal($('#input-step').hidden,true);
  assert.equal($('#keywords-step').hidden,false);
  assert.equal(document.activeElement,$('#results-heading'));
  $('#back-to-input').click();
  assert.equal($('#input-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
  assert.equal($('#source-text').value,'We develop applications.');
  assert.equal(document.activeElement,$('#input-heading'));
});
test('accordions start closed, open independently, preserve focus, and keep filters separate',async()=>{
  await analyze('We develop reliable applications quickly. The team will test the software.');
  assert.equal($('[data-toggle="NOUN"]').textContent,'Nouns(3 words)');
  assert([...document.querySelectorAll('[data-toggle]')].every(b=>b.getAttribute('aria-expanded')==='false'));
  const button=$('[data-toggle="NOUN"]');button.focus();button.click();
  assert.equal(button.getAttribute('aria-expanded'),'true');
  assert.equal(document.activeElement,button);
  assert.equal($('#group-content-0').hidden,false);
  const verb=$('[data-toggle="VERB"]');verb.click();
  assert.equal(button.getAttribute('aria-expanded'),'true');
  assert.equal(verb.getAttribute('aria-expanded'),'true');
  button.click();
  assert.equal(button.getAttribute('aria-expanded'),'false');
  assert.equal(verb.getAttribute('aria-expanded'),'true');
  assert.equal(document.activeElement,button);
  assert.equal($('#group-content-0').hidden,true);
  assert.equal($('[data-filter="NOUN"]').checked,true);
  $('#categories-toggle').click();
  const checkbox=$('[data-filter="NOUN"]');checkbox.checked=false;fire(checkbox,'change');
  assert.equal($('[data-group="NOUN"]').hidden,true);
  assert.equal(button.getAttribute('aria-expanded'),'false');
});
test('clipboard denial exposes selected plain text and an announced contextual failure',async()=>{
  await analyze('We develop applications.');
  $('[data-toggle="VERB"]').click();
  const word=[...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop');word.click();
  navigator.clipboard.writeText=async()=>{throw new Error('denied');};
  $('#copy-keywords').click();await tick();
  assert.match($('#copy-status').textContent,/Clipboard access failed/);
  assert.equal($('#copy-status').getAttribute('role'),'status');
  assert.equal($('#manual-copy').hidden,false);
  assert.equal($('#manual-keywords').value,'develop');
  assert.equal(document.activeElement,$('#manual-keywords'));
});
test('copy contains only selected unique words and category hiding clears them',async()=>{
  await analyze('I record a record. The lead will lead the team.');
  $('[data-toggle="NOUN"]').click();$('[data-toggle="VERB"]').click();
  for(const b of document.querySelectorAll('[data-word]')) if(b.textContent==='✓record') b.click();
  let copied;
  navigator.clipboard.writeText=async(text)=>{copied=text;};
  $('#copy-keywords').click();await tick();
  assert.equal(copied,'record');
  $('#categories-toggle').click();
  const checkbox=$('[data-filter="VERB"]');checkbox.checked=false;fire(checkbox,'change');
  const noun=$('[data-filter="NOUN"]');noun.checked=false;fire(noun,'change');
  assert.equal($('#copy-bar').hidden,true);
  checkbox.checked=true;fire(checkbox,'change');
  assert([...document.querySelectorAll('[data-group="VERB"] [data-word]')].every(b=>b.getAttribute('aria-pressed')==='false'));
});
test('Categories starts collapsed, contains only detected tags, and toggles independently of results',async()=>{
  await analyze('We develop applications.');
  const trigger=$('#categories-toggle');
  assert.equal(trigger.getAttribute('aria-expanded'),'false');
  assert.equal(trigger.getAttribute('aria-controls'),'category-panel');
  assert.equal($('#category-panel').hidden,true);
  assert.deepEqual([...document.querySelectorAll('[data-filter]')].map(input=>input.dataset.filter),['NOUN','VERB','PRON']);
  $('[data-toggle="VERB"]').click();
  [...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop').click();
  trigger.click();
  assert.equal(trigger.getAttribute('aria-expanded'),'true');
  assert.equal($('#category-panel').hidden,false);
  trigger.click();
  assert.equal($('#category-panel').hidden,true);
  assert.equal($('[data-toggle="VERB"]').getAttribute('aria-expanded'),'true');
  assert.equal($('#copy-bar').hidden,false);
  await analyze('We develop reliable applications.');
  assert.equal($('#categories-toggle').getAttribute('aria-expanded'),'false');
  assert.equal($('#category-panel').hidden,true);
  assert($('[data-filter="ADJ"]'));
});
test('copy confirmation is announced and disappears after four seconds',async(t)=>{
  await analyze('We develop applications.');
  $('[data-toggle="VERB"]').click();
  [...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop').click();
  navigator.clipboard.writeText=async()=>{};
  t.mock.timers.enable({apis:['setTimeout']});
  $('#copy-keywords').click();await Promise.resolve();
  assert.equal($('#copy-status').textContent,'Keywords copied.');
  assert.equal($('#copy-status').getAttribute('role'),'status');
  assert.equal($('#copy-status').className,'copy-toast');
  t.mock.timers.tick(4000);
  assert.equal($('#copy-status').textContent,'');
});
test('changed input ignores late worker responses and removes stale results',async()=>{
  $('#source-text').value='We build applications.';fire($('#source-text'),'input');fire($('#input-form'),'submit');
  const stale=workers.at(-1);
  $('#source-text').value='They test software.';fire($('#source-text'),'input');
  stale.deliver();await tick();
  assert.equal(stale.terminated,true);
  assert.equal($('#results').children.length,0);
  assert.equal($('#copy-bar').hidden,true);
  assert.equal($('.results-column').getAttribute('aria-busy'),'false');
  assert.equal($('#input-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
});
test('a late clipboard failure cannot move focus into a hidden step after Back',async()=>{
  await analyze('We develop applications.');
  $('[data-toggle="VERB"]').click();
  [...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop').click();
  let rejectCopy;
  navigator.clipboard.writeText=()=>new Promise((resolve,reject)=>{rejectCopy=reject;});
  $('#copy-keywords').click();
  $('#back-to-input').click();
  rejectCopy(new Error('denied'));await tick();
  assert.equal($('#manual-copy').hidden,true);
  assert.equal($('#copy-status').textContent,'');
  assert.equal(document.activeElement,$('#input-heading'));
});
test('repeated Analyze cancels the first request and shows only the newest result',async()=>{
  $('#source-text').value='We build applications.';fire($('#source-text'),'input');fire($('#input-form'),'submit');
  const first=workers.at(-1);fire($('#input-form'),'submit');const second=workers.at(-1);
  first.deliver();second.deliver();await tick();
  assert.equal(first.terminated,true);
  assert.equal($('#results').querySelectorAll('[data-group]').length,3);
  assert.equal($('#copy-bar').hidden,true);
});
test('analysis uses only the button loading label and Step 3 preserves selected comparison scope',async()=>{
  $('#source-text').value='We develop applications.';fire($('#source-text'),'input');fire($('#input-form'),'submit');
  assert.equal($('#analyze').textContent,'Analyzing…');
  assert.equal($('#processing-status').textContent,'');
  workers.at(-1).deliver();await tick();
  $('[data-toggle="VERB"]').click();
  [...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop').click();
  $('#continue-resume').click();
  assert.equal($('#resume-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
  assert.equal(document.activeElement,$('#resume-heading'));
  assert.equal($('#comparison-scope').textContent,'Comparing selected keywords.');
  fire($('#resume-form'),'submit');await tick();
  assert.match($('#resume-error').textContent,/Choose a résumé PDF/);
  $('#back-to-keywords').click();
  assert.equal($('#resume-step').hidden,true);
  assert.equal($('#keywords-step').hidden,false);
  assert.equal($('#copy-bar').hidden,false);
});
test('Copy bullet prompt works without word selections or a résumé and follows category checkboxes',async()=>{
  await analyze('We develop reliable applications.');
  assert.equal($('#copy-bar').hidden,true);
  assert.equal($('#copy-bullet-prompt').disabled,false);
  assert.equal($('#resume-pdf').value,'');
  let copied;
  navigator.clipboard.writeText=async text=>{copied=text;};
  $('#copy-bullet-prompt').click();await tick();
  assert(copied.includes('Nouns: applications'));
  assert(copied.includes('Adjectives: reliable'));
  assert(copied.includes('We develop reliable applications.'));
  assert.equal($('#copy-status').textContent,'Bullet prompt copied.');
  $('#categories-toggle').click();
  const adjective=$('[data-filter="ADJ"]');adjective.checked=false;fire(adjective,'change');
  $('#copy-bullet-prompt').click();await tick();
  assert(!copied.includes('Adjectives: reliable'));
  for(const checkbox of document.querySelectorAll('[data-filter]:checked')){checkbox.checked=false;fire(checkbox,'change');}
  assert.equal($('#copy-bullet-prompt').disabled,true);
});
test('bullet prompt clipboard failure provides a labeled manual-copy field',async()=>{
  await analyze('We develop applications.');
  navigator.clipboard.writeText=async()=>{throw new Error('denied');};
  $('#copy-bullet-prompt').click();await tick();
  assert.equal($('#manual-copy').hidden,false);
  assert.equal($('#manual-copy-label').textContent,'Bullet prompt');
  assert($('#manual-keywords').value.includes('First ask which mode I want'));
  assert.equal(document.activeElement,$('#manual-keywords'));
});

function assertFreshInput() {
  assert.equal($('#input-step').hidden,false);
  assert.equal($('#keywords-step').hidden,true);
  assert.equal($('#resume-step').hidden,true);
  assert.equal($('#source-text').value,'');
  assert.equal($('#source-pdf').value,'');
  assert.equal($('#resume-pdf').value,'');
  assert.equal($('#paste-tab').getAttribute('aria-selected'),'true');
  assert.equal($('#pdf-tab').getAttribute('aria-selected'),'false');
  assert.equal($('#paste-tab').tabIndex,0);
  assert.equal($('#pdf-tab').tabIndex,-1);
  assert.equal($('#paste-panel').hidden,false);
  assert.equal($('#pdf-panel').hidden,true);
  assert.equal($('#results').children.length,0);
  assert.equal($('#copy-bar').hidden,true);
  assert.equal($('#manual-copy').hidden,true);
  assert.equal($('#manual-keywords').value,'');
  assert.equal($('#copy-status').textContent,'');
  assert.equal($('#input-error').hidden,true);
  assert.equal($('#analyze').textContent,'Analyze');
  assert.equal(document.activeElement,$('#input-heading'));
}
test('logo starts a fresh input session without navigation or another analysis request',async()=>{
  await analyze('We develop reliable applications.');
  $('[data-toggle="VERB"]').click();
  [...document.querySelectorAll('[data-word]')].find(b=>b.textContent==='✓develop').click();
  navigator.clipboard.writeText=async()=>{throw new Error('denied');};
  $('#copy-keywords').click();await tick();
  const url=dom.window.location.href;
  const requestCount=workers.length;
  assert.equal($('#start-over').tagName,'BUTTON');
  assert.equal($('#start-over').type,'button');
  assert.match($('#start-over').getAttribute('aria-label'),/start over/);
  $('#start-over').click();
  assertFreshInput();
  assert.equal(dom.window.location.href,url);
  assert.equal(workers.length,requestCount);
  await analyze('They test software.');
  assert(!$('#results').textContent.includes('develop'));
  assert.equal($('#copy-bar').hidden,true);
});
test('logo cancels active analysis and rejects its late result',async()=>{
  $('#source-text').value='We build applications.';fire($('#source-text'),'input');fire($('#input-form'),'submit');
  const stale=workers.at(-1);
  $('#start-over').click();
  assert.equal(stale.terminated,true);
  stale.deliver();await tick();
  assertFreshInput();
  assert.equal($('#processing-status').textContent,'');
  assert.equal($('#result-status').textContent,'');
});
test('logo resets Step 3 controls, validation and comparison presentation',async()=>{
  await analyze('We develop applications.');
  $('#continue-resume').click();
  fire($('#resume-form'),'submit');await tick();
  assert.equal($('#resume-error').hidden,false);
  $('#show-exact').checked=false;fire($('#show-exact'),'change');
  $('.matching-rules').open=true;
  $('#start-over').click();
  assertFreshInput();
  assert.equal($('#resume-error').hidden,true);
  assert.equal($('#resume-preview').hidden,true);
  assert.equal($('#comparison-scope').textContent,'');
  assert.equal($('#pdf-stage').children.length,0);
  assert.equal($('#highlighted-text-list').children.length,0);
  assert.equal($('#show-exact').checked,true);
  assert.equal($('#show-partial').checked,true);
  assert.equal($('.matching-rules').open,false);
  assert.equal($('#pdf-stage').classList.contains('hide-exact'),false);
});
test('logo resets the PDF tab and ignores a pending clipboard failure',async()=>{
  await analyze('We develop applications.');
  let rejectCopy;
  navigator.clipboard.writeText=()=>new Promise((resolve,reject)=>{rejectCopy=reject;});
  $('#copy-bullet-prompt').click();
  $('#start-over').click();
  rejectCopy(new Error('denied'));await tick();
  assertFreshInput();
  $('#pdf-tab').click();
  fire($('#input-form'),'submit');await tick();
  assert.match($('#input-error').textContent,/Choose a PDF/);
  $('#start-over').click();
  assertFreshInput();
});
