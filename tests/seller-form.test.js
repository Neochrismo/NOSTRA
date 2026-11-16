import { displayUnit } from '../src/lib/product-unit.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSellerProfile, chooseCategory, chooseSubcategory, listingPayload } from '../src/lib/seller-form.js';

test('all seller details are required, including whitespace-only input', () => {
  const complete = { name: 'Seller Name', kind: 'BUSINESS', displayName: 'Farm Name', description: 'Farm details', country: 'NG', state: 'Lagos', lga: 'Ikeja' };
  assert.deepEqual(validateSellerProfile(complete), {});
  for (const field of Object.keys(complete)) {
    const missing = { ...complete }; delete missing[field];
    assert(validateSellerProfile(missing)[field], `Missing ${field} must be rejected`);
    assert(validateSellerProfile({ ...complete, [field]: '   ' })[field], `Blank ${field} must be rejected`);
  }
});
test('changing a parent selection clears incompatible child selections', () => {
  const previous = { categoryId: 'old-category', subcategoryId: 'old-sub', catalogueProductId: 'old-product', customProductName: 'Old name', title: 'Old title', description: 'Old details', price: '100.00' };
  const category = chooseCategory(previous, 'new-category');
  assert.equal(category.categoryId, 'new-category');
  assert.equal(category.subcategoryId, '');
  assert.equal(category.catalogueProductId, '');
  assert.equal(category.customProductName, '');
  assert.equal(category.price, '100.00');
  const subcategory = chooseSubcategory(previous, 'new-sub');
  assert.equal(subcategory.categoryId, 'old-category');
  assert.equal(subcategory.subcategoryId, 'new-sub');
  assert.equal(subcategory.catalogueProductId, '');
  assert.equal(subcategory.title, '');
});
test('custom and existing product submissions use mutually exclusive identities', () => {
  const fields = { categoryId: 'category', subcategoryId: 'sub', catalogueProductId: '__custom__', customProductName: 'New crop', images: ' https://example.com/crop.jpg \n\n', price: '10.25' };
  const custom = listingPayload(fields, 'ACTIVE');
  assert.equal(custom.customProductName, 'New crop');
  assert(!('catalogueProductId' in custom));
  assert.equal(custom.subcategoryId, 'sub');
  assert.deepEqual(custom.images, []);
  const existing = listingPayload({ ...fields, catalogueProductId: 'product-id' }, 'DRAFT');
  assert.equal(existing.catalogueProductId, 'product-id');
  assert(!('customProductName' in existing));
  assert.equal(existing.status, 'DRAFT');
});

test('listing prices show a real unit rather than the internal OTHER value', () => {
  assert.equal(displayUnit({ unit: 'KG' }), 'kg');
  assert.equal(displayUnit({ unit: 'OTHER', unitLabel: 'carton' }), 'carton');
  assert.equal(displayUnit({ unit: 'OTHER', unitLabel: null }), 'unit');
});
