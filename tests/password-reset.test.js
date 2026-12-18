import test from "node:test";
import assert from "node:assert/strict";
import { createCloudflareHandler } from "../cloudflare/worker.js";
import { privateEntryPaths } from "../src/lib/private-routes.js";
import { parseFormBotOptions } from "../src/lib/login-options.js";
import { authRequest } from "../src/lib/auth-api.js";
import {
  confirmPasswordReset,
  parseResetLink,
  passwordErrors,
  requestPasswordReset,
} from "../src/lib/password-reset.js";

const id = "0b6f7c1e-6a43-4c2e-9d7a-3f1b2c4d5e6f";
const token = "a".repeat(64);

test("reset links are read from the fragment and malformed ones are refused", () => {
  assert.deepEqual(parseResetLink(`#id=${id}&token=${token}`), { id, token });
  assert.deepEqual(parseResetLink(`id=${id}&token=${token}`), { id, token });
  for (const hash of [
    "",
    "#",
    `#id=${id}`,
    `#token=${token}`,
    `#id=not-a-uuid&token=${token}`,
    `#id=${id}&token=${token.slice(1)}`,
    `#id=${id}&token=${"z".repeat(64)}`,
  ])
    assert.equal(parseResetLink(hash), null, hash);
});

test("new passwords follow the backend's length rule and must match", () => {
  assert.match(passwordErrors("short", "short"), /12 to 128/);
  assert.match(passwordErrors("x".repeat(129), "x".repeat(129)), /12 to 128/);
  assert.match(passwordErrors("long enough password", "different one!!"), /do not match/);
  assert.equal(passwordErrors("long enough password", "long enough password"), "");
});

test("form bot checks are off unless the backend reports them, and need a site key when on", () => {
  assert.deepEqual(parseFormBotOptions({ required: true, siteKey: "login-key" }), {
    required: false,
    siteKey: null,
  });
  assert.deepEqual(parseFormBotOptions({ forms: { required: false } }), {
    required: false,
    siteKey: null,
  });
  assert.deepEqual(
    parseFormBotOptions({ forms: { required: true, siteKey: "site-key" } }),
    { required: true, siteKey: "site-key" },
  );
  assert.throws(() => parseFormBotOptions({ forms: { required: true, siteKey: "" } }));
});

test("reset requests send the normalized email and bot fields; confirmations send id, token and password", async () => {
  const oldFetch = globalThis.fetch;
  const sent = [];
  try {
    globalThis.fetch = async (url, options) => {
      sent.push({ url, body: JSON.parse(options.body), method: options.method });
      return Response.json({ data: { message: "ok" } });
    };
    await requestPasswordReset("  Person@Example.COM ", {
      humanConfirmed: true,
      botToken: "synthetic",
    });
    await confirmPasswordReset({ id, token, password: "a new passphrase 1" });
  } finally {
    globalThis.fetch = oldFetch;
  }
  assert.match(sent[0].url, /\/auth\/password-reset\/request$/);
  assert.deepEqual(sent[0].body, {
    email: "person@example.com",
    humanConfirmed: true,
    botToken: "synthetic",
  });
  assert.match(sent[1].url, /\/auth\/password-reset\/confirm$/);
  assert.deepEqual(sent[1].body, { id, token, password: "a new passphrase 1" });
  assert(sent.every((entry) => entry.method === "POST"));
});

test("password changes are refused on insecure pages before any request", async () => {
  const oldWindow = globalThis.window;
  const oldFetch = globalThis.fetch;
  let called = false;
  try {
    globalThis.window = { isSecureContext: false };
    globalThis.fetch = async () => {
      called = true;
      throw Error("Must not send");
    };
    for (const body of [
      { currentPassword: "old passphrase 1", newPassword: "new passphrase 2" },
      { id, token, password: "a new passphrase 1" },
    ])
      await assert.rejects(
        authRequest("/change-password", { method: "POST", body }),
        /HTTPS/,
      );
    assert.equal(called, false);
  } finally {
    oldWindow === undefined ? delete globalThis.window : (globalThis.window = oldWindow);
    globalThis.fetch = oldFetch;
  }
});

test("the emailed reset link and the forgot form get their private, uncached, unindexed shells", async () => {
  const handle = createCloudflareHandler();
  for (const entry of ["reset-password", "forgot-password"]) {
    assert(privateEntryPaths.includes(entry));
    const response = await handle(
      new Request(`https://abarovia.com/${entry}/`, {
        headers: { Cookie: "private-session" },
      }),
      {
        ASSETS: {
          fetch: async (request) => {
            assert.equal(new URL(request.url).pathname, `/${entry}/`);
            assert.equal(request.headers.get("cookie"), null);
            return new Response("private app shell");
          },
        },
      },
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
  }
});
