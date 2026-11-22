import test from "node:test";
import assert from "node:assert/strict";
import {
  startNotificationPolling,
  notificationState,
} from "../src/lib/notification-polling.js";
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
test("badges poll less often, stop while hidden/offline, and slow down when idle", async () => {
  let time = 0,
    calls = 0,
    tick,
    online = true;
  const doc = new EventTarget(),
    win = new EventTarget();
  doc.visibilityState = "visible";
  const stop = startNotificationPolling({
    load: async () => {
      calls++;
    },
    document: doc,
    window: win,
    now: () => time,
    isOnline: () => online,
    setTimer: (fn) => {
      tick = fn;
      return 1;
    },
    clearTimer: () => {},
  });
  await flush();
  assert.equal(calls, 1);
  time = 30000;
  tick();
  await flush();
  assert.equal(calls, 2);
  doc.visibilityState = "hidden";
  time = 60000;
  tick();
  await flush();
  assert.equal(calls, 2);
  doc.visibilityState = "visible";
  online = false;
  win.dispatchEvent(new Event("focus"));
  await flush();
  assert.equal(calls, 2);
  online = true;
  win.dispatchEvent(new Event("online"));
  await flush();
  assert.equal(calls, 3);
  time = 180000;
  tick();
  await flush();
  assert.equal(calls, 4);
  time = 210000;
  tick();
  await flush();
  assert.equal(calls, 4);
  doc.dispatchEvent(new Event("pointerdown"));
  await flush();
  assert.equal(calls, 5);
  stop();
  time = 300000;
  tick();
  win.dispatchEvent(new Event("nostra:notifications"));
  await flush();
  assert.equal(calls, 5);
});
test("unchanged badge counts do not refetch the full notification page", () => {
  const state = notificationState(null, "a", {
    unreadMessages: 2,
    unreadNotifications: 3,
  });
  assert.equal(
    notificationState(state, "a", {
      unreadMessages: 2,
      unreadNotifications: 3,
    }),
    state,
  );
  assert.equal(
    notificationState(state, "a", { unreadMessages: 2, unreadNotifications: 4 })
      .revision,
    2,
  );
  assert.equal(
    notificationState(
      state,
      "a",
      { unreadMessages: 2, unreadNotifications: 3 },
      { force: true },
    ).revision,
    2,
  );
  assert.equal(
    notificationState(state, "b", { unreadMessages: 0, unreadNotifications: 0 })
      .revision,
    1,
  );
});
