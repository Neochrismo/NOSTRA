import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createDraftId } from '../src/lib/draft-id.js';
test('HTTP draft creation works without secure-context randomUUID', () => {
  const httpCrypto = { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) };
  const first = createDraftId(httpCrypto), second = createDraftId(httpCrypto);
  assert.match(first,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(first,second);
});
test('normal UUID support is preserved and unsupported crypto fails clearly', () => {
  assert.equal(createDraftId({ randomUUID: () => 'native-result' }),'native-result');
  assert.throws(() => createDraftId({}),/draft identifier/);
});
