import test from "node:test";
import assert from "node:assert/strict";
import {
  verifyEmailButton,
  pendingVerificationEmail,
  rememberVerificationEmail,
} from "../src/lib/email-verification.js";
import { authRequest } from "../src/lib/auth-api.js";

test("repeated effects share the one-use email button request; transient failures can retry", async () => {
  const oldFetch = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response(
        JSON.stringify({ data: { email: "synthetic@example.invalid" } }),
        { status: 200 },
      );
    };
    const token = "a".repeat(64);
    const first = verifyEmailButton(token);
    assert.equal(first, verifyEmailButton(token));
    assert.equal((await first).email, "synthetic@example.invalid");
    assert.equal(calls, 1);
    await verifyEmailButton(token, true);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("corrected registration can retry after validation and retains field error details", async () => {
  const oldFetch = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () =>
      ++calls === 1
        ? new Response(
            JSON.stringify({
              error: {
                code: "VALIDATION_ERROR",
                message: "Invalid phone",
                details: [{ path: ["phone"], message: "Use a country code" }],
              },
            }),
            { status: 422 },
          )
        : new Response(JSON.stringify({ data: { verificationSent: true } }), {
            status: 201,
          });
    await assert.rejects(
      authRequest("/register", { method: "POST", body: { phone: "bad" } }),
      (error) => error.status === 422 && error.details[0].path[0] === "phone",
    );
    assert.equal(
      (
        await authRequest("/register", {
          method: "POST",
          body: { phone: "+2348123456789" },
        })
      ).verificationSent,
      true,
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("verification remains usable when browser storage is unavailable", () => {
  const old = globalThis.sessionStorage;
  try {
    globalThis.sessionStorage = {
      getItem() {
        throw Error("blocked");
      },
      setItem() {
        throw Error("blocked");
      },
      removeItem() {
        throw Error("blocked");
      },
    };
    assert.equal(pendingVerificationEmail(), "");
    assert.doesNotThrow(() =>
      rememberVerificationEmail("synthetic@example.invalid"),
    );
  } finally {
    old === undefined
      ? delete globalThis.sessionStorage
      : (globalThis.sessionStorage = old);
  }
});
