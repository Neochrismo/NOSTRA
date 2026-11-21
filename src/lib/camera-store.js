const DB_NAME = "nostra-camera-drafts";
let opening;
const storageError = () =>
  Object.assign(new Error(storageMessage), { code: "DEVICE_STORAGE" });
const storageMessage =
  "Device storage is not responding. Close other ABAROVIA tabs and retry. Your saved captures have not been deleted.";
function open() {
  if (!opening) {
    let request;
    const attempt = new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, db) => {
        if (settled) {
          db?.close();
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (error) reject(error);
        else {
          db.onversionchange = () => {
            db.close();
            opening = null;
          };
          db.onclose = () => {
            opening = null;
          };
          resolve(db);
        }
      };
      const timer = setTimeout(() => finish(storageError()), 3000);
      try {
        request = indexedDB.open(DB_NAME, 1);
      } catch (error) {
        finish(error);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("drafts"))
          db.createObjectStore("drafts", { keyPath: "key" });
        if (!db.objectStoreNames.contains("captures")) {
          const captures = db.createObjectStore("captures", { keyPath: "id" });
          captures.createIndex("draftKey", "draftKey");
        }
      };
      request.onsuccess = () => finish(null, request.result);
      request.onerror = () => finish(request.error || storageError());
      request.onblocked = () => finish(storageError());
    });
    opening = attempt;
    attempt.catch(() => {
      if (opening === attempt) opening = null;
    });
  }
  return opening;
}
async function transaction(stores, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    const timer = setTimeout(() => {
      try {
        tx.abort();
      } catch {
        /* Already settled. */
      }
      db.close();
      opening = null;
      reject(storageError());
    }, 8000);
    tx.oncomplete = () => {
      clearTimeout(timer);
      resolve(result?.result);
    };
    tx.onerror = () => {
      clearTimeout(timer);
      reject(tx.error || storageError());
    };
    tx.onabort = () => {
      clearTimeout(timer);
      reject(tx.error || storageError());
    };
    try {
      result = action(tx);
    } catch (error) {
      clearTimeout(timer);
      try {
        tx.abort();
      } catch {
        /* Already inactive. */
      }
      reject(error);
    }
  });
}
const operation = (store, mode, action) =>
  transaction(store, mode, (tx) => action(tx.objectStore(store)));
export const loadDraft = (key) =>
  operation("drafts", "readonly", (s) => s.get(key));
const deviceKey = (draft) => `${draft.userId}:device:${draft.clientDraftId}`;
const putDraft = (store, draft) => {
  const value = { ...draft, localSavedAt: Date.now() };
  store.put(value);
  if (value.userId && value.clientDraftId)
    store.put({ ...value, key: deviceKey(value) });
};
export const saveDraft = (draft) =>
  transaction("drafts", "readwrite", (tx) =>
    putDraft(tx.objectStore("drafts"), draft),
  );
export const listDeviceDrafts = async (userId) =>
  (await operation("drafts", "readonly", (s) => s.getAll()))
    .filter(
      (d) =>
        d.userId === userId &&
        d.key.startsWith(`${userId}:device:`) &&
        !d.alreadySubmitted &&
        (!d.productId || d.dirty || d.wantsSync),
    )
    .sort((a, b) => (b.localSavedAt || 0) - (a.localSavedAt || 0));
export const saveCapture = (capture, draft) =>
  draft
    ? transaction(["drafts", "captures"], "readwrite", (tx) => {
        putDraft(tx.objectStore("drafts"), draft);
        return tx.objectStore("captures").put(capture);
      })
    : operation("captures", "readwrite", (s) => s.put(capture));
export const removeCapture = (id) =>
  operation("captures", "readwrite", (s) => s.delete(id));
export const listCaptures = (key) =>
  operation("captures", "readonly", (s) => s.index("draftKey").getAll(key));
export async function clearDraft(
  key,
  { captureKey = key, clientDraftId, userId } = {},
) {
  // Delete acknowledged captures and metadata atomically, without loading video blobs.
  return transaction(["drafts", "captures"], "readwrite", (tx) => {
    if (!clientDraftId) tx.objectStore("drafts").delete(key);
    else {
      const metadata = tx.objectStore("drafts").get(key);
      metadata.onsuccess = () => {
        if (metadata.result?.clientDraftId === clientDraftId)
          tx.objectStore("drafts").delete(key);
      };
    }
    if (clientDraftId && userId)
      tx.objectStore("drafts").delete(`${userId}:device:${clientDraftId}`);
    if (captureKey === false) return;
    const cursor = tx
      .objectStore("captures")
      .index("draftKey")
      .openKeyCursor(captureKey);
    cursor.onsuccess = () => {
      if (cursor.result) {
        tx.objectStore("captures").delete(cursor.result.primaryKey);
        cursor.result.continue();
      }
    };
  });
}
export async function protectStorage() {
  if (navigator.storage?.persist) return navigator.storage.persist();
  return false;
}
export async function parkDraft(fromKey, toKey, userId) {
  if (fromKey === toKey) return;
  const source = await loadDraft(fromKey);
  if (!source || source.userId !== userId || !toKey.startsWith(`${userId}:`))
    throw new Error("Draft account mismatch.");
  const existing = await loadDraft(toKey);
  if (existing && existing.userId !== userId)
    throw new Error("Draft account mismatch.");
  return transaction(["drafts", "captures"], "readwrite", (tx) => {
    tx.objectStore("drafts").put(existing || { ...source, key: toKey });
    tx.objectStore("drafts").delete(fromKey);
    const cursor = tx
      .objectStore("captures")
      .index("draftKey")
      .openCursor(fromKey);
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (row) {
        if (row.value.userId === userId)
          row.update({ ...row.value, draftKey: toKey });
        row.continue();
      }
    };
  });
}
