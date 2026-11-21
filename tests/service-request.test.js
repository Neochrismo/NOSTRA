import test from "node:test";
import assert from "node:assert/strict";
import { serviceGet, waitForService } from "../src/lib/service-request.js";
import { authRequest } from "../src/lib/auth-api.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
const quick = { timeoutMs: 10, retryDelayMs: 1 };

test("startup HTML is retried as a read and never becomes catalogue data", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () =>
      ++calls === 1
        ? new Response("<html>Starting</html>", {
            headers: { "content-type": "text/html" },
          })
        : json({ data: ["ready"] });
    assert.deepEqual(await serviceGet("/categories", quick), {
      data: ["ready"],
    });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = old;
  }
});
test("a request that outlasts its first deadline can succeed on the bounded retry", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () =>
      ++calls === 1 ? new Promise(() => {}) : json({ data: [] });
    assert.deepEqual(await serviceGet("/categories", quick), { data: [] });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = old;
  }
});
test("unavailability cannot retry forever", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return json({ error: { message: "Unavailable" } }, 503);
    };
    await assert.rejects(
      serviceGet("/categories", quick),
      (error) => error.status === 503,
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = old;
  }
});
test("permission and rate limit responses never retry", async () => {
  const old = globalThis.fetch;
  try {
    for (const status of [401, 403, 404, 422, 429]) {
      let calls = 0;
      globalThis.fetch = async () => {
        calls++;
        return json({ error: { code: "DENIED", message: "Denied" } }, status);
      };
      await assert.rejects(
        serviceGet("/categories", quick),
        (error) => error.status === status,
      );
      assert.equal(calls, 1);
    }
  } finally {
    globalThis.fetch = old;
  }
});
test("leaving the page cancels the read and prevents retries", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  const controller = new AbortController();
  try {
    globalThis.fetch = async () => {
      calls++;
      controller.abort();
      return new Promise(() => {});
    };
    await assert.rejects(
      serviceGet("/categories", { ...quick, signal: controller.signal }),
      { name: "AbortError" },
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = old;
  }
});
test("login startup probe is a safe GET and does not send entered credentials", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.match(url, /\/ready$/);
      assert.equal(options.body, undefined);
      assert.equal(options.method, undefined);
      return json({ ready: true });
    };
    await waitForService(quick);
  } finally {
    globalThis.fetch = old;
  }
});
test("unexpected login HTML gives an actionable error without replaying the POST", async () => {
  const old = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response("<html>Starting</html>", {
        headers: { "content-type": "text/html" },
      });
    };
    await assert.rejects(
      authRequest("/login", {
        method: "POST",
        body: { email: "test@example.invalid" },
      }),
      (error) =>
        error.code === "SERVICE_UNAVAILABLE" &&
        /details are kept/.test(error.message),
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = old;
  }
});
test("Safari request errors become useful messages while validation details stay intact", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      throw new DOMException(
        "The string did not match the expected pattern.",
        "SyntaxError",
      );
    };
    await assert.rejects(
      authRequest("/login", { method: "POST" }),
      (error) =>
        error.code === "SERVICE_UNAVAILABLE" &&
        !error.message.includes("pattern"),
    );
    globalThis.fetch = async () =>
      json(
        {
          error: {
            code: "EMAIL_NOT_VERIFIED",
            message: "Verify your email.",
            details: [],
          },
        },
        403,
      );
    await assert.rejects(
      authRequest("/login", { method: "POST" }),
      (error) => error.code === "EMAIL_NOT_VERIFIED" && error.status === 403,
    );
  } finally {
    globalThis.fetch = old;
  }
});
