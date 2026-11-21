import test from "node:test";
import assert from "node:assert/strict";
import { requestWithDeadline } from "../src/lib/request-signal.js";
import { parseLoginOptions } from "../src/lib/login-options.js";
import {
  createChallengeLoader,
  startLoginChallenge,
} from "../src/lib/login-challenge.js";
import { authRequest } from "../src/lib/auth-api.js";
import { verifyEmailButton } from "../src/lib/email-verification.js";

test("deadline settles even when the operation ignores cancellation, and retry works", async () => {
  await assert.rejects(
    requestWithDeadline(() => new Promise(() => {}), { milliseconds: 10 }),
    { code: "REQUEST_TIMEOUT" },
  );
  assert.equal(await requestWithDeadline(async () => 42), 42);
});
test("deadline includes a stalled response body", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      status: 200,
      ok: true,
      json: () => new Promise(() => {}),
    });
    await assert.rejects(authRequest("/login-options", { timeoutMs: 10 }), {
      code: "REQUEST_TIMEOUT",
    });
  } finally {
    globalThis.fetch = old;
  }
});
test("cancelled page never starts an authentication request", async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;
  await assert.rejects(
    requestWithDeadline(
      () => {
        called = true;
      },
      { signal: controller.signal },
    ),
    { name: "AbortError" },
  );
  assert.equal(called, false);
});
test("invalid settings fail visibly instead of leaving a pending form", () => {
  for (const value of [
    null,
    undefined,
    {},
    { required: "false" },
    { required: true },
    { required: true, siteKey: "" },
  ])
    assert.throws(() => parseLoginOptions(value));
  assert.deepEqual(parseLoginOptions({ required: false }), {
    required: false,
    siteKey: null,
  });
  assert.equal(
    parseLoginOptions({ required: true, siteKey: "public-key" }).siteKey,
    "public-key",
  );
});
function clock() {
  let id = 0;
  const timers = new Map();
  return {
    setTimer: (fn) => {
      timers.set(++id, fn);
      return id;
    },
    clearTimer: (key) => timers.delete(key),
    fire() {
      const callbacks = [...timers.values()];
      timers.clear();
      callbacks.forEach((fn) => fn());
    },
    timers,
  };
}
test("script loading is shared, times out and can retry", async () => {
  const time = clock();
  let api;
  const scripts = [];
  const load = createChallengeLoader({
    document: {
      createElement: () => ({
        remove() {
          this.removed = true;
        },
      }),
      head: { append: (s) => scripts.push(s) },
    },
    getApi: () => api,
    ...time,
  });
  const first = load();
  assert.equal(load(), first);
  time.fire();
  await assert.rejects(first, /too long/);
  assert.equal(scripts[0].removed, true);
  const second = load();
  api = { render() {} };
  scripts[1].onload();
  assert.equal(await second, api);
});
function challenge() {
  const time = clock();
  let options;
  let removed = 0;
  let token = "";
  let error = "";
  const stop = startLoginChallenge({
    api: {
      render: (_, settings) => {
        options = settings;
        return "widget";
      },
      remove: () => removed++,
    },
    element: { clientWidth: 250 },
    siteKey: "key",
    onToken: (value) => (token = value),
    onError: (value) => (error = value),
    ...time,
  });
  return {
    time,
    stop,
    get options() {
      return options;
    },
    get token() {
      return token;
    },
    get error() {
      return error;
    },
    get removed() {
      return removed;
    },
  };
}
test("stalled challenge offers recovery and ignores late success", () => {
  const run = challenge();
  assert.equal(run.options.size, "compact");
  run.time.fire();
  assert.match(run.error, /taking too long/);
  run.options.callback("late");
  assert.equal(run.token, "");
  assert.equal(run.removed, 1);
  run.stop();
  assert.equal(run.removed, 1);
});
test("successful challenge clears watchdog, expiration removes the token", () => {
  const run = challenge();
  run.options.callback("valid");
  assert.equal(run.token, "valid");
  assert.equal(run.time.timers.size, 0);
  run.options["expired-callback"]();
  assert.equal(run.token, "");
  assert.match(run.error, /expired/);
});
test("interactive timeout and disposal cannot leave a usable late token", () => {
  const run = challenge();
  run.options["before-interactive-callback"]();
  run.time.fire();
  assert.match(run.error, /too long/);
  const next = challenge();
  next.stop();
  next.options.callback("late");
  assert.equal(next.token, "");
});
test("failed email button request is retryable without refreshing the page", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      if (++calls === 1) throw Error("offline");
      return new Response(
        JSON.stringify({ data: { email: "test@example.invalid" } }),
      );
    };
    const token = "b".repeat(64);
    await assert.rejects(verifyEmailButton(token), {
      code: "SERVICE_UNAVAILABLE",
    });
    assert.equal(
      (await verifyEmailButton(token)).email,
      "test@example.invalid",
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = old;
  }
});
