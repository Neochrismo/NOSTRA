import test from 'node:test';
import assert from 'node:assert/strict';
import {requestSignal} from '../src/lib/request-signal.js';

test('page cancellation still stops a request with a deadline',()=>{
 const page=new AbortController(),signal=requestSignal(page.signal,1000);
 page.abort(new Error('Left page'));
 assert.equal(signal.aborted,true);assert.equal(signal.reason.message,'Left page');
});
test('an unresponsive request times out even while its page remains open',async()=>{
 const page=new AbortController(),signal=requestSignal(page.signal,15);
 await new Promise(resolve=>setTimeout(resolve,35));
 assert.equal(page.signal.aborted,false);assert.equal(signal.aborted,true);assert.equal(signal.reason.name,'TimeoutError');
});
