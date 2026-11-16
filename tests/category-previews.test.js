import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryPreviews,CATEGORY_PREVIEW_LIMIT} from '../src/lib/category-previews.js';

const category={slug:'cash-crops',subcategories:[{slug:'fibre',name:'Fibre'},{slug:'beverage',name:'Beverage'},{slug:'empty',name:'Empty'}]};
const product=(name,subcategorySlug,categorySlug='cash-crops')=>({name,subcategorySlug,categorySlug});
test('each subcategory gets a bounded preview instead of the full category list',()=>{
 const products=[...Array.from({length:12},(_,i)=>product('Fibre '+i,'fibre')),...Array.from({length:7},(_,i)=>product('Drink '+i,'beverage'))];
 const groups=categoryPreviews(category,products);
 assert.equal(CATEGORY_PREVIEW_LIMIT,3);assert.deepEqual(groups.map(g=>g.products.length),[3,3,0]);assert.deepEqual(groups.map(g=>g.total),[12,7,0]);
 assert.equal(products.length,19);assert(groups[0].products.every(p=>p.subcategorySlug==='fibre'));assert(groups[1].products.every(p=>p.subcategorySlug==='beverage'));
});
test('previews are deterministic, exclude other categories and preserve their source data',()=>{
 const products=[product('Zebra','fibre'),product('Apple','fibre'),product('Banana','fibre'),product('Wrong category','fibre','other')];
 const original=structuredClone(products),groups=categoryPreviews(category,products);
 assert.deepEqual(groups[0].products.map(p=>p.name),['Apple','Banana','Zebra']);assert.equal(groups[0].total,3);assert.deepEqual(products,original);
});
test('small and empty subcategories remain visible without padding them with unrelated products',()=>{
 const groups=categoryPreviews(category,[product('One drink','beverage')]);
 assert.deepEqual(groups.map(g=>g.subcategory.name),['Fibre','Beverage','Empty']);assert.deepEqual(groups.map(g=>g.products.length),[0,1,0]);
});
