import test from 'node:test';import assert from 'node:assert/strict';import {mergeMessages} from '../src/lib/chat-timeline.js';
test('scrolling chat merges different products, older history and refreshes without duplicates',()=>{
 const a={id:'a',createdAt:'2026-11-16T10:00:00Z',body:'Maize',conversation:{product:{title:'Maize'}}},b={id:'b',createdAt:'2026-11-16T11:00:00Z',body:'Rice',conversation:{product:{title:'Rice'}}};
 const result=mergeMessages([b],[a,{...b,readAt:'2026-11-16T12:00:00Z'}]);assert.deepEqual(result.map(row=>row.id),['a','b']);assert.equal(result[1].readAt,'2026-11-16T12:00:00Z');assert.equal(result[0].conversation.product.title,'Maize');assert.equal(result[1].conversation.product.title,'Rice');
});
