import test from 'node:test';
import assert from 'node:assert/strict';
import { captureReadiness } from '../src/lib/capture-readiness.js';
const item=(id,type,status='READY')=>({id,mediaType:type,status});
test('incomplete drafts explain what is missing before submission',()=>{
  const empty=captureReadiness([]);assert.equal(empty.ready,false);assert.match(empty.message,/4 more captures/);assert.match(empty.message,/one photo/);assert.match(empty.message,/one video/);
  const photo=captureReadiness([item('a','IMAGE')]);assert.equal(photo.ready,false);assert.match(photo.message,/3 more captures/);assert.match(photo.message,/one video/);
  assert.equal(captureReadiness([1,2,3,4].map((i)=>item(i,'IMAGE'))).ready,false);
});
test('four unique completed captures require both media types',()=>{
  const rows=[item('a','IMAGE'),item('b','IMAGE'),item('c','SHORT_VIDEO'),item('d','SHORT_VIDEO')];assert.equal(captureReadiness(rows).ready,true);
  assert.equal(captureReadiness([...rows.slice(0,3),rows[0]]).ready,false);
  assert.equal(captureReadiness([...rows.slice(0,3),item('e','SHORT_VIDEO','UPLOADING')]).ready,false);
  assert.equal(captureReadiness([...rows.slice(0,3),{id:'e',mediaType:'SHORT_VIDEO',blob:new Blob(['recording'])}]).ready,true);
});
