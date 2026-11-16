import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadSavedCaptures } from '../src/lib/upload-saved-captures.js';
test('four restored captures upload even when device storage is unavailable', async () => {
  const originalFetch=globalThis.fetch,originalDatabase=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
  let diskAccesses=0;Object.defineProperty(globalThis,'indexedDB',{configurable:true,get(){diskAccesses++;throw new Error('Device storage is not responding');}});
  const captures=Array.from({length:4},(_,i)=>Object.freeze({id:`saved-${i}`,blob:new Blob([`capture-${i}`],{type:i===1?'video/mp4':'image/jpeg'}),mediaType:i===1?'SHORT_VIDEO':'IMAGE',capturedAt:new Date().toISOString(),durationSeconds:i===1?2:undefined}));
  const completed=[],stages=[],registered=[];
  const response=(data,status=200)=>({ok:true,status,json:async()=>({data})});
  globalThis.fetch=async(url,options)=>{
    const id=url.split('/media/')[1]?.split('/')[0];
    if(url.endsWith('/complete'))return response({id,status:'READY',url:`/api/media/${id}`});
    if(url.includes('/chunks/'))return response(null,204);
    const metadata=JSON.parse(options.headers['X-Nostra-Capture'] || options.body);registered.push(metadata.id);
    if(url.endsWith('/direct'))return response({id:metadata.id,status:'READY',url:`/api/media/${metadata.id}`});
    return response({id:metadata.id,status:'UPLOADING',chunkSize:262144,uploadedParts:[]});
  };
  try{
    await uploadSavedCaptures('listing',captures,undefined,{onStage:(stage)=>stages.push(stage),onUploaded:(capture)=>completed.push(capture)});
    assert.deepEqual(registered.sort(),captures.map((c)=>c.id).sort());assert.equal(completed.length,4);assert(completed.every((c)=>c.status==='READY'));
    assert.equal(diskAccesses,0,'Network transfer must not be gated by local progress writes or rereading Blobs');
    assert(captures.every((c)=>c.status===undefined),'Original stored capture records stay unchanged');
    assert.equal(stages.filter((s)=>s.phase==='preparing').length,4);assert.equal(stages.filter((s)=>s.phase==='verifying').length,4);
  } finally {
    globalThis.fetch=originalFetch;
    if(originalDatabase)Object.defineProperty(globalThis,'indexedDB',originalDatabase);else delete globalThis.indexedDB;
  }
});

test('already acknowledged captures are skipped, and at most two files upload together',async()=>{
 const original=globalThis.fetch;let active=0,maximum=0,requests=0;const response=(data)=>({ok:true,status:200,json:async()=>({data})});
 const captures=Array.from({length:5},(_,i)=>({id:`parallel-file-${i}`,blob:new Blob(['photo'],{type:'image/jpeg'}),mediaType:'IMAGE',capturedAt:new Date().toISOString(),...(i===0?{status:'READY',serverRegistered:true,url:'/api/media/already'}:{})}));
 globalThis.fetch=async(_url,options)=>{requests++;active++;maximum=Math.max(maximum,active);await new Promise((resolve)=>setTimeout(resolve,10));active--;return response({id:JSON.parse(options.headers['X-Nostra-Capture']).id,status:'READY'});};
 try{const results=await uploadSavedCaptures('listing',captures);assert.equal(results.length,5);assert.equal(requests,4);assert.equal(maximum,2);}finally{globalThis.fetch=original;}
});
