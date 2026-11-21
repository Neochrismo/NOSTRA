import { createProductPageHandler } from "../src/lib/product-page-handler.js";

function publicApi(env) {
  const url = new URL(env.SEO_PUBLIC_API_URL || "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !url.pathname.endsWith("/api")
  ) {
    throw Error("The public API must be an HTTPS address ending in /api.");
  }
  return url;
}

function unavailable() {
  return Response.json(
    {
      error: {
        code: "API_UNAVAILABLE",
        message:
          "The service is temporarily unavailable. Please retry. Your saved captures are kept.",
      },
    },
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Retry-After": "10",
      },
    },
  );
}

// Only /api and /products invoke this Worker. Static files bypass it.
export function createCloudflareHandler({ fetchImpl = fetch } = {}) {
  let productHandler;
  let productSettings;
  return async function handle(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        const upstream = publicApi(env);
        upstream.pathname = upstream.pathname + url.pathname.slice(4);
        upstream.search = url.search;
        const headers = new Headers(request.headers);
        // Never trust client-supplied forwarding headers or cache private API responses.
        for (const name of [
          "host",
          "connection",
          "forwarded",
          "x-forwarded-host",
          "x-forwarded-proto",
          "x-forwarded-for",
        ])
          headers.delete(name);
        headers.set("X-Forwarded-Proto", "https");
        const incoming = new Request(upstream, request);
        const response = await fetchImpl(
          new Request(incoming, { headers, redirect: "manual" }),
        );
        const outgoing = new Response(response.body, response);
        outgoing.headers.delete("CDN-Cache-Control");
        outgoing.headers.delete("Cloudflare-CDN-Cache-Control");
        outgoing.headers.set("Cache-Control", "no-store");
        outgoing.headers.set("X-Robots-Tag", "noindex, nofollow");
        return outgoing;
      } catch {
        return unavailable();
      }
    }
    if (url.pathname.startsWith("/products/")) {
      const settings = JSON.stringify([
        env.SEO_PUBLIC_API_URL,
        env.SEO_API_URL,
        env.VITE_SITE_URL,
        env.VITE_SEO_INDEXABLE,
      ]);
      if (!productHandler || settings !== productSettings) {
        productSettings = settings;
        productHandler = createProductPageHandler({
          env,
          fetchImpl,
          templateFetch: (assetUrl, options) =>
            env.ASSETS.fetch(new Request(new URL("/", assetUrl), options)),
        });
      }
      const slug = url.pathname.slice("/products/".length).replace(/\/$/, "");
      return productHandler(request, { params: { slug } });
    }
    return env.ASSETS.fetch(request);
  };
}

export default { fetch: createCloudflareHandler() };
