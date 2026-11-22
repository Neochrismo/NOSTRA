import test from "node:test";
import assert from "node:assert/strict";
import {
  synchronizeDecision,
  changeCatalogueField,
} from "../src/lib/admin-form-state.js";
import { startAdminLoad, validateAdminData } from "../src/lib/admin-data.js";
import { cataloguePagination } from "../src/lib/catalogue-pagination.js";
import { adminRequest } from "../src/lib/admin-api.js";
const options = (...values) => values.map((value) => ({ value, label: value }));

test("decision changes preserve available selections and replace removed ones, even when reintroduced", () => {
  let selection = synchronizeDecision(null, options("APPROVE", "RETURN"));
  selection = { ...selection, value: "RETURN" };
  selection = synchronizeDecision(selection, options("SUSPEND", "RETURN"));
  assert.equal(selection.value, "RETURN");
  selection = synchronizeDecision(selection, options("SUSPEND"));
  assert.equal(selection.value, "SUSPEND");
  selection = synchronizeDecision(selection, options("APPROVE", "RETURN"));
  assert.equal(selection.value, "APPROVE");
  assert.equal(
    synchronizeDecision(selection, options("APPROVE", "RETURN")),
    selection,
  );
  assert.equal(synchronizeDecision(selection, []).value, "");
});
test("new catalogue names generate slugs until manually edited; existing slugs stay unchanged", () => {
  let fields = changeCatalogueField(
    { name: "", slug: "" },
    "name",
    "New Maize",
  );
  assert.equal(fields.slug, "new-maize");
  fields = changeCatalogueField(fields, "slug", "my-custom-maize");
  fields = changeCatalogueField(fields, "name", "Changed Maize", {
    slugEdited: true,
  });
  assert.equal(fields.slug, "my-custom-maize");
  assert.equal(
    changeCatalogueField(fields, "name", "Existing name", { editing: true })
      .slug,
    "my-custom-maize",
  );
  assert.equal(
    changeCatalogueField({ ...fields, slug: "" }, "name", "Custom empty slug", {
      slugEdited: true,
    }).slug,
    "",
  );
});
test("catalogue canonical pagination matches displayed page while preserving filters", () => {
  for (const [query, pages, current, canonical] of [
    ["page=999&sort=name-desc", 3, 3, "page=3&sort=name-desc"],
    ["page=0", 3, 1, ""],
    ["page=abc", 3, 1, ""],
    ["page=1", 1, 1, ""],
    ["page=02", 4, 1, ""],
    ["page=2", 3, 2, "page=2"],
    ["page=999", 1, 1, ""],
  ]) {
    const result = cataloguePagination(new URLSearchParams(query), pages);
    assert.equal(result.current, current);
    assert.equal(result.canonicalParams.toString(), canonical);
    assert.equal(result.changed, query !== canonical);
  }
});
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
test("outdated admin responses are ignored even when the transport ignores cancellation", async () => {
  const first = deferred(),
    second = deferred();
  const shown = [];
  let signal;
  const old = startAdminLoad({
    path: "/users?page=1",
    request: (_, { signal: value }) => {
      signal = value;
      return first.promise;
    },
    onResult: (value) => shown.push(value),
    onError: (error) => shown.push(error),
  });
  await Promise.resolve();
  old.cancel();
  assert.equal(signal.aborted, true);
  const next = startAdminLoad({
    path: "/users?page=2",
    request: () => second.promise,
    onResult: (value) => shown.push(value),
    onError: (error) => shown.push(error),
  });
  second.resolve({ data: [{ id: "new" }] });
  await next.promise;
  first.resolve({ data: [{ id: "old" }] });
  await old.promise;
  assert.deepEqual(shown, [{ data: [{ id: "new" }] }]);
});
test("late failures and unmounted effects do not replace current admin state", async () => {
  const pending = deferred();
  const shown = [];
  const load = startAdminLoad({
    path: "/users",
    request: () => pending.promise,
    onResult: (value) => shown.push(value),
    onError: (error) => shown.push(error),
  });
  await Promise.resolve();
  load.cancel();
  pending.reject(Error("old failure"));
  await load.promise;
  assert.deepEqual(shown, []);
  const unmounted = startAdminLoad({
    path: "/users",
    request: () => {
      throw Error("must not start");
    },
    onResult: () => assert.fail(),
    onError: () => assert.fail(),
  });
  unmounted.cancel();
  await unmounted.promise;
});
test("malformed admin data becomes a retryable error rather than crashing a screen", async () => {
  for (const result of [
    null,
    {},
    { data: null },
    { data: {} },
    { data: [null] },
    { data: [{}] },
    { data: ["wrong"] },
    { data: [], pagination: { page: 0, total: 0, hasNextPage: false } },
  ])
    assert.throws(() => validateAdminData("/users", result), /incomplete/);
  assert.deepEqual(validateAdminData("/users", { data: [] }), { data: [] });
  assert.deepEqual(validateAdminData("/overview", { data: { users: 0 } }), {
    data: { users: 0 },
  });
  assert.deepEqual(validateAdminData("/orders/id", { data: { id: "id" } }), {
    data: { id: "id" },
  });
  let error;
  const load = startAdminLoad({
    path: "/users",
    request: async () => ({ data: null }),
    onResult: () => assert.fail(),
    onError: (value) => (error = value),
  });
  await load.promise;
  assert.match(error, /incomplete records/);
});
test("admin mutations preserve stale-record errors and are never automatically replayed", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response(
        JSON.stringify({
          error: { code: "RECORD_CHANGED", message: "Refresh this record." },
        }),
        { status: 409, headers: { "content-type": "application/json" } },
      );
    };
    await assert.rejects(
      adminRequest("/users/id", { method: "PATCH", body: { isActive: false } }),
      (error) => error.code === "RECORD_CHANGED" && error.status === 409,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = old;
  }
});
