import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  pageMetadata,
  renderMeta,
  safeJson,
  catalogueStructuredData,
} from "../src/lib/seo.js";
import { generateSeo } from "../scripts/prerender-seo.mjs";
test("canonical metadata strips tracking, escapes content and rejects unsafe URLs", () => {
  const meta = pageMetadata(
    {
      title: "Maize <script>",
      description: "Fresh & dried maize",
      image: "javascript:alert(1)",
      url: "/products/maize?utm_source=chat&page=2#private",
    },
    "https://abaro.example",
  );
  assert.equal(meta.url, "https://abaro.example/products/maize?page=2");
  assert.equal(meta.image, "https://abaro.example/og-default.png");
  const html = renderMeta(meta, { text: "</script><script>alert(1)</script>" });
  assert(!html.includes("<script>alert"));
  assert(html.includes("&lt;script&gt;"));
  assert(safeJson({ text: "</script>" }).includes("\\u003c"));
  assert.throws(() =>
    pageMetadata({ url: "https://evil.example" }, "https://abaro.example"),
  );
  assert.equal(pageMetadata({ noindex: true }).robots, "noindex, nofollow");
});
test("SEO build creates crawlable catalogue HTML, unique social metadata and private noindex entries", async () => {
  const out = await mkdtemp(join(tmpdir(), "abaro-seo-"));
  const cat = {
      id: "cat",
      name: "Food Crops",
      slug: "food-crops",
      subcategories: [{ id: "sub", name: "Cereals", slug: "cereals" }],
    },
    sub = {
      id: "sub",
      name: "Cereals",
      slug: "cereals",
      category: { name: cat.name, slug: cat.slug },
    },
    product = {
      id: "product",
      name: "Maize",
      slug: "food-crops-cereals-maize",
      description: "Maize & cereals for buyers.",
      representativeImage: "/maize.jpg",
      subcategory: sub,
      listings: [],
    };
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url.startsWith("/api/categories"))
      res.end(JSON.stringify({ data: [cat] }));
    else if (req.url.startsWith("/api/catalogue-products?"))
      res.end(
        JSON.stringify({ data: [product], pagination: { hasNextPage: false } }),
      );
    else if (req.url.startsWith("/api/catalogue-products/"))
      res.end(JSON.stringify({ data: product }));
    else {
      res.statusCode = 404;
      res.end("{}");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await writeFile(
      join(out, "index.html"),
      '<!doctype html><html lang="en"><head><!-- SEO:START --><!-- SEO:END --></head><body><div id="root"></div><script src="/assets/app.js"></script></body></html>',
    );
    const { pages } = await generateSeo({
      outDir: out,
      apiUrl: "http://127.0.0.1:" + server.address().port + "/api",
      siteUrl: "https://abaro.example",
    });
    assert.equal(pages.length, 4);
    const html = await readFile(
      join(out, "products", product.slug, "index.html"),
      "utf8",
    );
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert(html.includes("Maize – Compare Seller Offers | ABAROVIA"));
    assert(html.includes("https://abaro.example/products/" + product.slug));
    assert(
      html.includes(
        'property="og:image" content="https://abaro.example/maize.jpg"',
      ),
    );
    assert(html.includes("<h1>Maize</h1>"));
    assert(html.includes("No approved, available seller listings yet."));
    assert(!html.includes("yourdomain.com"));
    assert(
      (await readFile(join(out, "orders", "index.html"), "utf8")).includes(
        "noindex, nofollow",
      ),
    );
    assert(
      (await readFile(join(out, "404.html"), "utf8")).includes(
        "Page not found",
      ),
    );
    for (const kind of ["terms", "privacy"]) {
      const policy = await readFile(join(out, kind, "index.html"), "utf8");
      assert(policy.includes("customersupport@abarovia.com"));
      assert(policy.includes("Draft for review"));
      assert(policy.includes("noindex, nofollow"));
      assert(
        policy.includes(kind === "terms" ? 'id="logistics"' : 'id="rights"'),
      );
    }
    const sitemap = await readFile(join(out, "sitemap.xml"), "utf8");
    assert(sitemap.includes("/food-crops/cereals"));
    assert(!sitemap.includes("/orders"));
    assert(!sitemap.includes("/terms"));
    assert(!sitemap.includes("/privacy"));
    assert(!sitemap.includes("<lastmod>"));
    const crawlerRules = await readFile(join(out, "robots.txt"), "utf8");
    assert(crawlerRules.includes("Disallow: /api/\n"));
    for (const route of ["categories", "catalogue-products", "auth/me$"])
      assert(crawlerRules.includes(`Allow: /api/${route}\n`));
    const verificationPage = await readFile(
      join(out, "verify-email", "index.html"),
      "utf8",
    );
    assert(verificationPage.includes("noindex, nofollow"));
    assert(verificationPage.includes("/assets/app.js"));
    const redirects = await readFile(join(out, "_redirects"), "utf8");
    assert(!redirects.includes("/* /404.html 404"));
    assert(!redirects.includes("/api/* https://"));
    assert((await readFile(join(out, "404.html"), "utf8")).includes("noindex"));
    assert(redirects.includes("/orders/* /orders/index.html 200"));
    assert(redirects.includes("/verify-email/* /verify-email/index.html 200"));
    const schema = catalogueStructuredData(product, "https://abaro.example");
    assert(!JSON.stringify(schema).includes("aggregateRating"));
    assert(!JSON.stringify(schema).includes('"price"'));
    await generateSeo({
      outDir: out,
      apiUrl: "http://127.0.0.1:" + server.address().port + "/api",
      siteUrl: "https://abaro.example",
      indexable: false,
    });
    assert(
      (await readFile(join(out, "robots.txt"), "utf8")).includes("Disallow: /"),
    );
    assert(
      !(await readFile(join(out, "sitemap.xml"), "utf8")).includes("<loc>"),
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (out.startsWith(join(tmpdir(), "abaro-seo-")))
      await rm(out, { recursive: true, force: true });
  }
});
