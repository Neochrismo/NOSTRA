import { productDocument } from "../../src/lib/product-document.js";
import { siteOrigin, DEFAULT_SITE_URL } from "../../src/lib/seo.js";

export function createProductPageHandler({
  fetchImpl = fetch,
  env = process.env,
} = {}) {
  const templates = new Map();
  const unavailable = (status, message) =>
    new Response(
      '<!doctype html><html lang="en"><head><title>' +
        message +
        ' | ABAROVIA</title><meta name="robots" content="noindex,nofollow"></head><body><h1>' +
        message +
        '</h1><p>Please try again or <a href="/">return to ABAROVIA</a>.</p></body></html>',
      {
        status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow",
          ...(status === 503 ? { "Retry-After": "30" } : {}),
        },
      },
    );
  async function template(origin) {
    const cached = templates.get(origin);
    if (cached && cached.until > Date.now()) return cached.promise;
    const promise = fetchImpl(new URL("/index.html", origin), {
      signal: AbortSignal.timeout(10000),
    })
      .then(async (response) => {
        if (!response.ok) throw Error("Template unavailable");
        const html = await response.text();
        if (!html.includes("<!-- SEO:START -->"))
          throw Error("Invalid template");
        return html;
      })
      .catch((error) => {
        templates.delete(origin);
        throw error;
      });
    templates.set(origin, { until: Date.now() + 60000, promise });
    while (templates.size > 2) templates.delete(templates.keys().next().value);
    return promise;
  }
  return async function handler(request, context = {}) {
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    const slug = context.params?.slug;
    if (
      typeof slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 200
    )
      return unavailable(404, "Product not found");
    try {
      const apiValue = env.SEO_PUBLIC_API_URL || env.SEO_API_URL;
      if (!apiValue) throw Error("Public catalogue API not configured");
      const api = new URL(apiValue);
      if (api.protocol !== "https:" || api.username || api.password)
        throw Error("Use a public HTTPS catalogue API");
      const site = siteOrigin(env.VITE_SITE_URL || DEFAULT_SITE_URL),
        origin = siteOrigin(
          env.DEPLOY_PRIME_URL || env.URL || new URL(request.url).origin,
        );
      const pageValue = new URL(request.url).searchParams.get("page"),
        page = /^[1-9][0-9]{0,3}$/.test(pageValue || "")
          ? Number(pageValue)
          : 1;
      const response = await fetchImpl(
        api.href.replace(/\/$/, "") +
          "/catalogue-products/" +
          encodeURIComponent(slug) +
          "?page=" +
          page +
          "&limit=20",
        { signal: AbortSignal.timeout(10000) },
      );
      if (response.status === 404) return unavailable(404, "Product not found");
      if (!response.ok) throw Error("Catalogue unavailable");
      const result = await response.json();
      if (result.data?.slug !== slug || !Array.isArray(result.data.listings))
        throw Error("Invalid catalogue response");
      const noindex = env.VITE_SEO_INDEXABLE === "false",
        html = productDocument(await template(origin), result.data, {
          site,
          totalOffers: result.pagination?.total ?? result.data.listings.length,
          page,
          noindex,
        });
      return new Response(request.method === "HEAD" ? null : html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
          "Netlify-CDN-Cache-Control":
            "public, max-age=60, stale-while-revalidate=30",
          "X-Content-Type-Options": "nosniff",
          ...(noindex ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
        },
      });
    } catch {
      return unavailable(503, "Product temporarily unavailable");
    }
  };
}
export default createProductPageHandler();
export const config = {
  path: "/products/:slug",
  method: ["GET", "HEAD"],
  preferStatic: false,
};
