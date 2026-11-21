import { setImmediate } from "node:timers";
import test from "node:test";
import assert from "node:assert/strict";
const turn = () => new Promise((resolve) => setImmediate(resolve));
test("blocked storage rejects promptly and a retry opens a fresh connection", async () => {
  const original = globalThis.indexedDB;
  const requests = [];
  globalThis.indexedDB = {
    open() {
      const request = {};
      requests.push(request);
      return request;
    },
  };
  try {
    const store = await import(
      `../src/lib/camera-store.js?blocked=${Date.now()}`
    );
    const pending = store.loadDraft("fixture:new");
    const rejection = assert.rejects(pending, /Close other ABAROVIA tabs/);
    requests[0].onblocked();
    await rejection;
    const retry = store.loadDraft("fixture:new");
    assert.equal(requests.length, 2);
    const db = {
      close() {},
      transaction() {
        const tx = {
          objectStore() {
            return {
              get() {
                const req = {
                  result: {
                    key: "fixture:new",
                    fields: { title: "Preserved text" },
                  },
                };
                setImmediate(() => tx.oncomplete());
                return req;
              },
            };
          },
        };
        return tx;
      },
    };
    requests[1].result = db;
    requests[1].onsuccess();
    assert.equal((await retry).fields.title, "Preserved text");
  } finally {
    globalThis.indexedDB = original;
  }
});
test("storage open timeout rejects rather than leaving the editor waiting forever", async (t) => {
  const original = globalThis.indexedDB;
  let request;
  let closed = false;
  globalThis.indexedDB = {
    open() {
      request = {};
      return request;
    },
  };
  t.mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const store = await import(
      `../src/lib/camera-store.js?timeout=${Date.now()}`
    );
    const rejection = assert.rejects(
      store.loadDraft("fixture:new"),
      /storage is not responding/,
    );
    t.mock.timers.tick(3000);
    await rejection;
    request.result = {
      close() {
        closed = true;
      },
    };
    request.onsuccess();
    assert.equal(
      closed,
      true,
      "A late connection is closed instead of overwriting the recovered editor",
    );
  } finally {
    t.mock.timers.reset();
    globalThis.indexedDB = original;
    await turn();
  }
});

test("a capture and its recovery metadata commit in one transaction without extra Blob copies", async () => {
  const original = globalThis.indexedDB;
  const writes = [];
  let scopes;
  globalThis.indexedDB = {
    open() {
      const request = {};
      setImmediate(() => {
        request.result = {
          close() {},
          transaction(stores) {
            scopes = stores;
            const tx = {
              objectStore(name) {
                return {
                  put(value) {
                    writes.push({ name, value });
                    return {};
                  },
                };
              },
            };
            setImmediate(() => tx.oncomplete());
            return tx;
          },
        };
        request.onsuccess();
      });
      return request;
    },
  };
  try {
    const store = await import(
      `../src/lib/camera-store.js?atomic=${Date.now()}`
    );
    const blob = new Blob(["saved capture"]);
    await store.saveCapture(
      { id: "capture", draftKey: "user:captures:one", userId: "user", blob },
      {
        key: "user:new",
        clientDraftId: "one",
        userId: "user",
        captureKey: "user:captures:one",
        fields: { title: "Offline maize" },
      },
    );
    assert.deepEqual(scopes, ["drafts", "captures"]);
    assert.equal(writes.filter((r) => r.name === "captures").length, 1);
    assert.equal(writes.find((r) => r.name === "captures").value.blob, blob);
    assert(
      writes.some(
        (r) => r.name === "drafts" && r.value.key === "user:device:one",
      ),
    );
  } finally {
    globalThis.indexedDB = original;
  }
});
