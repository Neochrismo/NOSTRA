import test from 'node:test';
import assert from 'node:assert/strict';
import {readWishlist,saveWishlist} from '../src/lib/wishlist-storage.js';

test('corrupt wishlist data cannot crash product cards',()=>{
 for(const value of ['{}','null','"text"','not-json'])assert.deepEqual(readWishlist({getItem:()=>value}),[]);
 const valid=[{id:'maize',name:'Maize'},{id:1,name:'Legacy product'}];
 assert.deepEqual(readWishlist({getItem:()=>JSON.stringify([...valid,null,{},'bad'])}),valid);
});
test('blocked storage keeps wishlist controls usable in memory',()=>{
 const storage={getItem(){throw Error('Blocked');},setItem(){throw Error('Quota');}};
 assert.deepEqual(readWishlist(storage),[]);assert.equal(saveWishlist(storage,[{id:'maize'}]),false);
 let saved;assert.equal(saveWishlist({setItem(key,value){saved={key,value};}},[{id:'maize'}]),true);
 assert.equal(saved.key,'wishlist_items');assert.deepEqual(JSON.parse(saved.value),[{id:'maize'}]);
});
