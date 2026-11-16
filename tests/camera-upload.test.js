import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadCapture } from '../src/lib/camera-api.js';
test('camera uploads resume missing chunks after a network failure', async () => {
  const original = globalThis.fetch;
  const chunks = new Map(); const sent = []; let failOnce = true; let complete = false;
  const response = (data, status = 200) => ({ ok: true, status, json: async () => ({ data }) });
  const capture = { id: 'capture-one', blob: new Blob(['abcdefghijkl'], { type:'image/jpeg' }), capturedAt: new Date().toISOString() };
  globalThis.fetch = async (url, options) => {
    assert.equal(options.credentials, 'include');
    if (url.endsWith('/complete')) { assert.equal(chunks.size,3); complete = true; return response({ id:capture.id,status:'READY' }); }
    if (url.includes('/chunks/')) {
      const index = Number(url.split('/').at(-1)); sent.push(index);
      if (index === 1 && failOnce) { failOnce = false; throw new TypeError('Network lost'); }
      chunks.set(index, await options.body.text()); return response(null,204);
    }
    const metadata = JSON.parse(options.body);
    assert.equal(metadata.id,capture.id); assert.equal(metadata.captureSource,'CAMERA');
    assert.equal(metadata.sizeBytes,12); assert.equal(metadata.checksumSha256.length,64);
    return response({ id:capture.id,status: complete ? 'READY':'UPLOADING',chunkSize:4,uploadedParts:[...chunks.keys()] });
  };
  try {
    await assert.rejects(uploadCapture('product-one', capture, undefined, undefined, undefined, { mode: 'chunked' }), /Network lost/);
    assert.deepEqual([...chunks.keys()].sort(),[0,2]);
    await uploadCapture('product-one', capture, undefined, undefined, undefined, { mode: 'chunked' });
    assert.deepEqual(sent,[0,1,2,1]);
    assert.equal([...chunks.entries()].sort(([a],[b])=>a-b).map(([,value])=>value).join(''),'abcdefghijkl');
    const before = sent.length;
    await uploadCapture('product-one', capture, undefined, undefined, undefined, { mode: 'chunked' });
    assert.equal(sent.length,before,'Ready captures must not be uploaded twice');
  } finally { globalThis.fetch = original; }
});

test('upload uses at most three pieces concurrently and reports acknowledged progress', async () => {
  const original=globalThis.fetch;let inflight=0,maxInflight=0;const received=new Set();const progress=[];
  const response=(data,status=200)=>({ok:true,status,json:async()=>({data})});
  const capture={id:'bounded-concurrency',blob:new Blob(['x'.repeat(32)],{type:'image/jpeg'}),capturedAt:new Date().toISOString()};
  globalThis.fetch=async(url,options)=>{
    if(url.endsWith('/complete')){assert.equal(inflight,0);assert.equal(received.size,8);return response({id:capture.id,status:'READY'});}
    if(!url.includes('/chunks/'))return response({id:capture.id,status:'UPLOADING',chunkSize:4,uploadedParts:[]});
    inflight++;maxInflight=Math.max(maxInflight,inflight);
    await new Promise((resolve)=>setTimeout(resolve,5));
    received.add(Number(url.split('/').at(-1)));inflight--;
    assert.equal(options.signal.aborted,false);return response(null,204);
  };
  try{await uploadCapture('product-one',capture,undefined,(percent)=>progress.push(percent), undefined, { mode: 'chunked' });assert.equal(maxInflight,3);assert.equal(progress.at(-1),100);assert(progress.every((v,i)=>i===0||v>=progress[i-1]));}
  finally{globalThis.fetch=original;}
});

test('cancelled uploads do not complete and registered checksum is reusable', async () => {
  const original=globalThis.fetch;const controller=new AbortController();let complete=false;let cached;
  const capture={id:'cancelled-capture',blob:new Blob(['abcdefgh'],{type:'image/jpeg'}),capturedAt:new Date().toISOString()};
  globalThis.fetch=async(url)=>{
    if(url.endsWith('/complete')){complete=true;throw new Error('Must not complete cancelled upload');}
    if(url.includes('/chunks/'))throw new Error('No pieces should be sent after cancellation');
    controller.abort();return {ok:true,status:200,json:async()=>({data:{status:'UPLOADING',chunkSize:4,uploadedParts:[]}})};
  };
  try{await assert.rejects(uploadCapture('product-one',capture,controller.signal,undefined,(metadata)=>{cached=metadata.checksumSha256;}, { mode: 'chunked' }));assert.equal(complete,false);assert.match(cached,/^[a-f0-9]{64}$/);}
  finally{globalThis.fetch=original;}
});

test('small captures use one direct request and a lost response safely falls back to resumable checks',async()=>{
 const original=globalThis.fetch;let requests=0;const capture={id:'direct-small-test',blob:new Blob(['picture'],{type:'image/jpeg'}),capturedAt:new Date().toISOString()};
 globalThis.fetch=async(url,options)=>{requests++;assert(url.endsWith('/direct'));const meta=JSON.parse(options.headers['X-Nostra-Capture']);assert.equal(meta.sizeBytes,capture.blob.size);return {ok:true,status:200,json:async()=>({data:{id:meta.id,status:'READY'}})};};
 try{assert.equal((await uploadCapture('product',capture)).status,'READY');assert.equal(requests,1);
 const retry={...capture,id:'lost-direct-test'};requests=0;
 globalThis.fetch=async(url)=>{requests++;if(url.endsWith('/direct'))throw new TypeError('Response lost');return {ok:true,status:200,json:async()=>({data:{id:retry.id,status:'READY'}})};};
 assert.equal((await uploadCapture('product',retry)).status,'READY');assert.equal(requests,2);
 }finally{globalThis.fetch=original;}
});
