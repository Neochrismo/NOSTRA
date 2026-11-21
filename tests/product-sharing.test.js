import test from "node:test";
import assert from "node:assert/strict";
import { productShareDetails } from "../src/lib/product-sharing.js";
import { pageMetadata, renderMeta } from "../src/lib/seo.js";
import { createProductPageHandler } from "../src/lib/product-page-handler.js";
const base = {
  slug: "maize",
  name: "Maize",
  description: "Fresh maize available from agricultural producers.",
  representativeImage: "/maize.jpg",
  subcategory: {
    name: "Cereals",
    slug: "cereals",
    category: { name: "Food Crops", slug: "food-crops" },
  },
  listings: [],
};
const offer = {
  id: "offer-one",
  title: "Yellow maize",
  description: "Yellow maize, freshly harvested.",
  price: "2500",
  currency: "NGN",
  unit: "KG",
  availableQuantity: "20",
  images: ["/api/media/photo-one"],
  seller: { sellerProfile: { displayName: "Example Farm" } },
};
test("product sharing uses a clean product URL, its photograph and useful single-offer details", () => {
  const sharing = productShareDetails(
    { ...base, listings: [offer] },
    { site: "https://abaro.example", totalOffers: 1 },
  );
  assert.equal(sharing.url, "https://abaro.example/products/maize");
  assert.equal(sharing.image, "https://abaro.example/api/media/photo-one");
  assert(sharing.description.includes("NGN 2,500.00 per kg"));
  assert(sharing.description.includes("Example Farm"));
  assert(sharing.description.length <= 165);
});
test("catalogue sharing never presents one seller’s price as a promise for multiple sellers", () => {
  const sharing = productShareDetails(
    { ...base, listings: [offer] },
    { site: "https://abaro.example", totalOffers: 21 },
  );
  assert.equal(sharing.image, "https://abaro.example/maize.jpg");
  assert(!sharing.description.includes("2,500"));
  assert(sharing.description.includes("Compare seller offers"));
  const empty = productShareDetails(
    { ...base, representativeImage: "/catalogue-placeholder.svg" },
    { site: "https://abaro.example" },
  );
  assert.equal(empty.image, "https://abaro.example/og-default.png");
  const meta = pageMetadata(empty, "https://abaro.example"),
    html = renderMeta(meta);
  assert.equal(meta.imageWidth, 1200);
  assert(html.includes("og:image:secure_url"));
  assert(html.includes("og:image:type"));
});
const template =
  '<!doctype html><html><head><!-- SEO:START --><title>Home</title><!-- SEO:END --></head><body><!-- APP:START --><div id="root"><main><div>Homepage only</div></main></div><!-- APP:END --><script src="/assets/app.js"></script></body></html>';
test("live product HTML supplies OG without JavaScript, including for products added after the build", async () => {
  let templateRequests = 0;
  const requests = [];
  const handler = createProductPageHandler({
    env: {
      SEO_PUBLIC_API_URL: "https://api.abaro.example/api",
      VITE_SITE_URL: "https://abaro.example",
    },
    fetchImpl: async (url, options) => {
      requests.push({ url: String(url), options });
      if (String(url).endsWith("/index.html")) {
        templateRequests++;
        return new Response(template);
      }
      return Response.json({
        data: { ...base, listings: [offer] },
        pagination: { total: 1 },
      });
    },
  });
  const request = new Request(
    "https://abaro.example/products/maize?utm_source=whatsapp",
    { headers: { Cookie: "private_session=do-not-forward" } },
  );
  const response = await handler(request, { params: { slug: "maize" } });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert(html.includes('property="og:title" content="Maize'));
  assert(
    html.includes(
      'property="og:description" content="NGN 2,500.00 per kg. Sold by Example Farm.',
    ),
  );
  assert(
    html.includes(
      'property="og:image" content="https://abaro.example/api/media/photo-one"',
    ),
  );
  assert(html.includes("<h1>Maize</h1>"));
  assert(!html.includes("Homepage only"));
  assert(html.includes("/assets/app.js"));
  assert(!html.includes("Recently viewed"));
  assert(requests.every((r) => !r.options.headers));
  const head = await handler(new Request(request.url, { method: "HEAD" }), {
    params: { slug: "maize" },
  });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(templateRequests, 1);
});
test("missing and unavailable products return truthful statuses; private staging stays noindex", async () => {
  const handler = createProductPageHandler({
    env: { SEO_PUBLIC_API_URL: "https://api.abaro.example/api" },
    fetchImpl: async () => new Response("{}", { status: 404 }),
  });
  assert.equal(
    (
      await handler(new Request("https://abaro.example/products/missing"), {
        params: { slug: "missing" },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await handler(new Request("https://abaro.example/products/bad"), {
        params: { slug: "../../private" },
      })
    ).status,
    404,
  );
  const unavailable = createProductPageHandler({
    env: {},
    fetchImpl: async () => {
      throw Error("Must not fetch");
    },
  });
  const failed = await unavailable(
    new Request("https://abaro.example/products/maize"),
    { params: { slug: "maize" } },
  );
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("cache-control"), "no-store");
  const staging = createProductPageHandler({
    env: {
      SEO_PUBLIC_API_URL: "https://api.abaro.example/api",
      VITE_SITE_URL: "https://abaro.example",
      VITE_SEO_INDEXABLE: "false",
    },
    fetchImpl: async (url) =>
      String(url).endsWith("/index.html")
        ? new Response(template)
        : Response.json({ data: base, pagination: { total: 0 } }),
  });
  assert.equal(
    (
      await staging(new Request("https://abaro.example/products/maize"), {
        params: { slug: "maize" },
      })
    ).headers.get("x-robots-tag"),
    "noindex, nofollow",
  );
});
