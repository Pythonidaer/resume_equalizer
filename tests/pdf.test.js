import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractDocument, pageText } from '../src/core/pdf-content.js';

async function makePDF(kind) {
  const doc=await PDFDocument.create();
  const page=doc.addPage([612,792]);
  if(kind==='text') {
    const font=await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('We build accessible applications.',{x:40,y:720,size:12,font});
    page.drawText('We use C++, C#, .NET, Node.js, and TypeScript.',{x:40,y:700,size:12,font});
  }
  if(kind==='image') {
    const image=await doc.embedPng(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=','base64'));
    page.drawImage(image,{x:40,y:600,width:200,height:100});
  }
  if(kind==='many') for(let n=1;n<31;n++) doc.addPage();
  return doc.save();
}
async function withPDF(bytes, fn) {
  const task=getDocument({data:new Uint8Array(bytes),useSystemFonts:true,isEvalSupported:false});
  try { return await fn(await task.promise); } finally { await task.destroy(); }
}
await fs.mkdir('fixtures',{recursive:true});
for(const [name,kind] of [['text-job.pdf','text'],['image-only.pdf','image'],['blank.pdf','blank'],['too-many-pages.pdf','many']]) await fs.writeFile(`fixtures/${name}`,await makePDF(kind));
await fs.writeFile('fixtures/corrupt.pdf','%PDF-1.7\nThis is corrupt');
await fs.writeFile('fixtures/invalid.pdf','This is not a PDF');
await fs.writeFile('fixtures/empty.pdf','');

test('real PDF.js extraction preserves text and technical terms', async()=>{
  const result=await withPDF(await fs.readFile('fixtures/text-job.pdf'),pdf=>extractDocument(pdf));
  assert.match(result.text,/We build accessible applications\./);
  assert.match(result.text,/C\+\+, C#, \.NET, Node\.js, and TypeScript\./);
  assert.equal(result.pageCount,1);
  assert.deepEqual(result.emptyPages,[]);
});
test('real image-only and blank PDFs fail with a useful message',async()=>{
  for(const file of ['image-only.pdf','blank.pdf']) await assert.rejects(withPDF(await fs.readFile(`fixtures/${file}`),pdf=>extractDocument(pdf)),/No readable text.*OCR/);
});
test('corrupt PDFs fail extraction instead of returning empty results',async()=>{
  await assert.rejects(withPDF(await fs.readFile('fixtures/corrupt.pdf'),pdf=>extractDocument(pdf)));
});
test('PDF page limit is enforced',async()=>{
  await assert.rejects(withPDF(await fs.readFile('fixtures/too-many-pages.pdf'),pdf=>extractDocument(pdf)),/30 pages/);
});
test('aborted PDF work cannot return a result',async()=>{
  const controller=new AbortController(); controller.abort();
  await assert.rejects(withPDF(await fs.readFile('fixtures/text-job.pdf'),pdf=>extractDocument(pdf,{signal:controller.signal})),/abort/i);
});
test('spacing respects explicit line breaks and preserves adjacent glyphs',()=>{
  assert.equal(pageText([{str:'Node',transform:[10,0,0,10,0,20],width:20},{str:'.js',transform:[10,0,0,10,20,20],width:10,hasEOL:true},{str:'Developer',transform:[10,0,0,10,0,0],width:40}]),'Node.js\nDeveloper');
});
