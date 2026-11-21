import test from "node:test";
import assert from "node:assert/strict";
import { createCloudflareHandler } from "../cloudflare/worker.js";
import { privateEntryPaths } from "../src/lib/private-routes.js";

const settings = {
  SEO_PUBLIC_API_URL: "https://abarovia-api.onrender.com/api",
  VITE_SITE_URL: "https://abarovia.com",
  VITE_SEO_INDEXABLE: "false",
};

test("API proxy preserves login cookies, origin, query and response cookies without caching", async () => {
  let calls = 0;
  const handle = createCloudflareHandler({
    fetchImpl: async (request) => {
      calls++;
      assert.equal(
        request.url,
        "https://abarovia-api.onrender.com/api/auth/login?test=1",
      );
      assert.equal(request.headers.get("origin"), "https://abarovia.com");
      assert.equal(request.headers.get("cookie"), "nostra_session=synthetic");
      assert.equal(request.headers.get("x-forwarded-for"), null);
      assert.equal(request.headers.get("x-forwarded-host"), null);
      assert.equal(request.redirect, "manual");
      assert.deepEqual(await request.json(), { humanConfirmed: true });
      return Response.json(
        { data: { ok: true } },
        {
          headers: {
            "Set-Cookie":
              "nostra_session=new-synthetic; Path=/api; Secure; HttpOnly; SameSite=Lax",
            "Cache-Control": "public, max-age=3600",
            "Cloudflare-CDN-Cache-Control": "public, max-age=3600",
          },
        },
      );
    },
  });
  const response = await handle(
    new Request("https://abarovia.com/api/auth/login?test=1", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://abarovia.com",
        Cookie: "nostra_session=synthetic",
        "X-Forwarded-For": "spoofed",
        "X-Forwarded-Host": "untrusted.example",
      },
      body: JSON.stringify({ humanConfirmed: true }),
    }),
    settings,
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("set-cookie"), /Secure; HttpOnly/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("cloudflare-cdn-cache-control"), null);
  assert.equal(calls, 1);
});

test("capture uploads and video ranges stream through without changing their bytes", async () => {
  const capture = new Uint8Array([0, 1, 2, 255]);
  const handle = createCloudflareHandler({
    fetchImpl: async (request) => {
      if (request.method === "PUT") {
        assert.deepEqual(new Uint8Array(await request.arrayBuffer()), capture);
        assert.equal(
          request.headers.get("x-nostra-capture"),
          "synthetic metadata",
        );
        return new Response(null, { status: 204 });
      }
      assert.equal(request.headers.get("range"), "bytes=0-3");
      return new Response(capture, {
        status: 206,
        headers: {
          "Content-Range": "bytes 0-3/100",
          "Content-Type": "video/mp4",
          "Accept-Ranges": "bytes",
        },
      });
    },
  });
  const upload = await handle(
    new Request(
      "https://abarovia.com/api/seller/products/test/media/one/chunks/0",
      {
        method: "PUT",
        headers: { "X-Nostra-Capture": "synthetic metadata" },
        body: capture,
      },
    ),
    settings,
  );
  assert.equal(upload.status, 204);
  const playback = await handle(
    new Request("https://abarovia.com/api/media/video", {
      headers: { Range: "bytes=0-3" },
    }),
    settings,
  );
  assert.equal(playback.status, 206);
  assert.equal(playback.headers.get("content-range"), "bytes 0-3/100");
  assert.deepEqual(new Uint8Array(await playback.arrayBuffer()), capture);
});

test("upstream redirects are not followed and failures do not leak credentials", async () => {
  const redirect = createCloudflareHandler({
    fetchImpl: async (request) => {
      assert.equal(request.redirect, "manual");
      return new Response(null, {
        status: 302,
        headers: { Location: "/api/auth/login" },
      });
    },
  });
  assert.equal(
    (await redirect(new Request("https://abarovia.com/api/test"), settings))
      .status,
    302,
  );
  const handle = createCloudflareHandler({
    fetchImpl: async () => {
      throw Error("private connection detail");
    },
  });
  const response = await handle(
    new Request("https://abarovia.com/api/test"),
    settings,
  );
  assert.equal(response.status, 503);
  assert(!(await response.text()).includes("private connection detail"));
  let requested = false;
  const invalid = createCloudflareHandler({
    fetchImpl: async () => {
      requested = true;
    },
  });
  assert.equal(
    (
      await invalid(new Request("https://abarovia.com/api/test"), {
        ...settings,
        SEO_PUBLIC_API_URL: "http://unsafe.example/api",
      })
    ).status,
    503,
  );
  assert.equal(requested, false);
});

test("live product HTML uses the asset binding and never forwards the visitor session", async () => {
  const handle = createCloudflareHandler({
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers, undefined);
      return Response.json({
        data: {
          slug: "maize",
          name: "Maize",
          description: "Fresh maize.",
          representativeImage: "/maize.jpg",
          subcategory: {
            name: "Cereals",
            slug: "cereals",
            category: { name: "Food Crops", slug: "food-crops" },
          },
          listings: [],
        },
        pagination: { total: 0 },
      });
    },
  });
  const response = await handle(
    new Request("https://abarovia.com/products/maize", {
      headers: { Cookie: "private-session" },
    }),
    {
      ...settings,
      ASSETS: {
        fetch: async (request) => {
          assert.equal(new URL(request.url).pathname, "/");
          assert.equal(request.headers.get("cookie"), null);
          return new Response(
            '<html><head><!-- SEO:START --><!-- SEO:END --></head><body><!-- APP:START --><div id="root"></div><!-- APP:END --><script src="/assets/app.js"></script></body></html>',
          );
        },
      },
    },
  );
  assert.equal(response.status, 200);
  assert.match(await response.text(), /property="og:title" content="Maize/);
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
});

test("ordinary static files pass directly to the assets binding", async () => {
  const request = new Request("https://abarovia.com/assets/app.js");
  const handle = createCloudflareHandler({
    fetchImpl: async () => {
      throw Error("Must not contact backend");
    },
  });
  const response = await handle(request, {
    ASSETS: {
      fetch: async (input) => {
        assert.equal(input, request);
        return new Response("static file");
      },
    },
  });
  assert.equal(await response.text(), "static file");
});

test("direct nested account links receive their entry shell without exposing cookies or indexing", async () => {
  const handle = createCloudflareHandler();
  for (const [path, entry] of [
    ["/orders/example/payment", "orders"],
    ["/messages/example", "messages"],
    ["/admin/listings", "admin"],
    ["/sell/listings/example", "sell"],
  ]) {
    assert(privateEntryPaths.includes(entry));
    const response = await handle(
      new Request("https://abarovia.com" + path, {
        headers: { Cookie: "private-session" },
      }),
      {
        ASSETS: {
          fetch: async (request) => {
            assert.equal(new URL(request.url).pathname, "/" + entry + "/");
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
  assert.equal(
    (
      await handle(
        new Request("https://abarovia.com/orders/example", { method: "POST" }),
        {},
      )
    ).status,
    405,
  );
});
