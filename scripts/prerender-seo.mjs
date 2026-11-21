import {
  legalDocuments,
  LEGAL_VERSION,
  LEGAL_EMAIL,
  LEGAL_NOTICE,
} from "../src/lib/legal.js";
import { productDocumentBody } from "../src/lib/product-document.js";
import { productShareDetails } from "../src/lib/product-sharing.js";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnv } from "vite";
import {
  DEFAULT_SITE_URL,
  DEFAULT_DESCRIPTION,
  siteOrigin,
  pageMetadata,
  renderMeta,
  escapeHtml as e,
  breadcrumbData,
  catalogueStructuredData,
} from "../src/lib/seo.js";

export async function generateSeo({
  outDir = "dist",
  apiUrl,
  siteUrl = DEFAULT_SITE_URL,
  indexable = true,
  publicApiUrl,
} = {}) {
  const output = resolve(outDir),
    site = siteOrigin(siteUrl),
    api = new URL(apiUrl || "http://localhost:4000/api");
  if (
    !["http:", "https:"].includes(api.protocol) ||
    api.username ||
    api.password
  )
    throw Error(
      "SEO_API_URL must be an HTTP(S) public catalogue API without credentials.",
    );
  const template = await readFile(resolve(output, "index.html"), "utf8");
  if (
    !template.includes("<!-- SEO:START -->") ||
    !template.includes("<!-- SEO:END -->")
  )
    throw Error("The built HTML is missing the SEO template markers.");
  async function get(path) {
    let response;
    try {
      response = await fetch(api.href.replace(/\/$/, "") + path, {
        signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      throw new Error(
        "Cannot reach the catalogue API at " +
          api.origin +
          ". Start the backend and keep it running while building the frontend, or set SEO_API_URL to your running backend URL ending in /api. SEO generation stopped; no fallback catalogue was published.",
        { cause: error },
      );
    }
    if (!response.ok)
      throw Error(
        "Public catalogue returned " + response.status + " for " + path,
      );
    return response.json();
  }
  const categories = (await get("/categories")).data;
  let products = [],
    page = 1,
    more = true;
  while (more) {
    const result = await get("/catalogue-products?limit=100&page=" + page++);
    products.push(...result.data);
    more = result.pagination.hasNextPage;
    if (products.length > 49000)
      throw Error(
        "Split the sitemap before publishing more than 49,000 catalogue products.",
      );
  }
  const pages = [];
  const links = (items) =>
    "<ul>" +
    items
      .map(
        ([label, path]) =>
          '<li><a href="' + e(path) + '">' + e(label) + "</a></li>",
      )
      .join("") +
    "</ul>";
  function shell(title, content) {
    return (
      '<header><a href="/">ABAROVIA</a></header><main><h1>' +
      e(title) +
      "</h1>" +
      content +
      '</main><footer><a href="/">Explore ABAROVIA</a></footer>'
    );
  }
  async function save(path, props, content, structuredData) {
    const meta = pageMetadata(
      { ...props, url: path, noindex: props.noindex || !indexable },
      site,
    );
    const html = template
      .replace(
        /<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/,
        "<!-- SEO:START -->\n" +
          renderMeta(meta, structuredData) +
          "\n<!-- SEO:END -->",
      )
      .replace(
        /<div id="root">[\s\S]*?<\/div>/,
        '<div id="root">' + content + "</div>",
      );
    const file = resolve(
      output,
      path === "/" ? "index.html" : path.replace(/^\//, "") + "/index.html",
    );
    if (
      !file.startsWith(output + String.fromCharCode(92)) &&
      !file.startsWith(output + "/") &&
      file !== resolve(output, "index.html")
    )
      throw Error("Unsafe page path");
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
    if (!props.noindex) pages.push(path);
  }
  await save(
    "/",
    { title: "Agricultural Marketplace", description: DEFAULT_DESCRIPTION },
    shell(
      "Agricultural products on ABAROVIA",
      "<p>" +
        e(DEFAULT_DESCRIPTION) +
        "</p>" +
        links(categories.map((c) => [c.name, "/" + c.slug])),
    ),
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": site + "/#organization",
          name: "ABAROVIA",
          url: site,
          logo: site + "/favicon.svg",
        },
        {
          "@type": "WebSite",
          name: "ABAROVIA",
          url: site,
          publisher: { "@id": site + "/#organization" },
        },
      ],
    },
  );
  for (const cat of categories) {
    const matching = products.filter(
      (p) => p.subcategory.category.slug === cat.slug,
    );
    await save(
      "/" + cat.slug,
      {
        title: cat.name + " – Agricultural Products",
        description:
          "Explore " +
          cat.name.toLowerCase() +
          " on ABAROVIA. Browse agricultural products and compare available seller offers.",
      },
      shell(
        cat.name,
        links(
          cat.subcategories.map((s) => [s.name, "/" + cat.slug + "/" + s.slug]),
        ) +
          cat.subcategories
            .map(
              (s) =>
                "<section><h2>" +
                e(s.name) +
                "</h2>" +
                links(
                  matching
                    .filter((p) => p.subcategory.slug === s.slug)
                    .slice(0, 3)
                    .map((p) => [p.name, "/products/" + p.slug]),
                ) +
                "</section>",
            )
            .join(""),
      ),
      breadcrumbData(
        [
          ["Home", "/"],
          [cat.name, "/" + cat.slug],
        ],
        site,
      ),
    );
    for (const sub of cat.subcategories)
      await save(
        "/" + cat.slug + "/" + sub.slug,
        {
          title: sub.name + " – Agricultural Products",
          description:
            "Explore " +
            sub.name.toLowerCase() +
            " on ABAROVIA. Browse agricultural products and compare available seller offers.",
        },
        shell(
          sub.name,
          links([
            ["Home", "/"],
            [cat.name, "/" + cat.slug],
          ]) +
            links(
              matching
                .filter((p) => p.subcategory.slug === sub.slug)
                .map((p) => [p.name, "/products/" + p.slug]),
            ),
        ),
        breadcrumbData(
          [
            ["Home", "/"],
            [cat.name, "/" + cat.slug],
            [sub.name, "/" + cat.slug + "/" + sub.slug],
          ],
          site,
        ),
      );
  }
  let cursor = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (cursor < products.length) {
        const product = products[cursor++],
          result = await get(
            "/catalogue-products/" +
              encodeURIComponent(product.slug) +
              "?page=1&limit=20",
          ),
          data = result.data,
          sharing = productShareDetails(data, {
            site,
            totalOffers: result.pagination?.total ?? data.listings.length,
          });
        await save(
          "/products/" + data.slug,
          sharing,
          productDocumentBody(data),
          catalogueStructuredData(data, site),
        );
      }
    }),
  );
  for (const [kind, document] of Object.entries(legalDocuments))
    await save(
      "/" + kind,
      {
        title: document.title,
        description: document.description,
        noindex: true,
      },
      shell(
        document.title,
        "<p>" +
          e(LEGAL_VERSION) +
          "</p><p>" +
          e(LEGAL_NOTICE) +
          "</p>" +
          document.sections
            .map(
              ([id, title, paragraphs]) =>
                '<section id="' +
                e(id) +
                '"><h2>' +
                e(title) +
                "</h2>" +
                paragraphs.map((text) => "<p>" + e(text) + "</p>").join("") +
                "</section>",
            )
            .join("") +
          '<p>Contact: <a href="mailto:' +
          e(LEGAL_EMAIL) +
          '">' +
          e(LEGAL_EMAIL) +
          "</a></p>",
      ),
    );
  const privatePaths = [
    "verify-email",
    "search",
    "login",
    "signup",
    "dashboard",
    "seller",
    "sell",
    "logistics",
    "profile",
    "cart",
    "checkout",
    "wishlist",
    "orders",
    "messages",
    "notifications",
    "order-problems",
    "admin",
  ];
  for (const path of privatePaths)
    await save(
      "/" + path,
      {
        title: "Your account",
        description:
          "Sign in to manage your ABAROVIA account, orders and activity.",
        noindex: true,
      },
      shell(
        "Your ABAROVIA account",
        "<p>This page is private. Sign in to continue.</p>",
      ),
    );
  const notFound = template
    .replace(
      /<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/,
      renderMeta(
        pageMetadata(
          { title: "Page not found", url: "/404", noindex: true },
          site,
        ),
      ),
    )
    .replace(
      '<div id="root"></div>',
      '<div id="root">' +
        shell(
          "Page not found",
          "<p>Return to the marketplace to browse products.</p>",
        ) +
        "</div>",
    );
  await writeFile(resolve(output, "404.html"), notFound);
  await writeFile(
    resolve(output, "sitemap.xml"),
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      (indexable
        ? pages
            .map(
              (path) =>
                "<url><loc>" + e(new URL(path, site).href) + "</loc></url>",
            )
            .join("")
        : "") +
      "</urlset>",
  );
  await writeFile(
    resolve(output, "robots.txt"),
    indexable
      ? "User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: " +
          site +
          "/sitemap.xml\n"
      : "User-agent: *\nDisallow: /\n",
  );
  let redirects =
    "/category/:category/:subcategory /:category/:subcategory 301\n/category/:category /:category 301\n/product/:slug /products/:slug 301\n/forest-products /forestry-products 301\n";
  for (const sub of categories.flatMap((c) =>
    c.subcategories.map((s) => ({ cat: c.slug, slug: s.slug })),
  ))
    redirects +=
      "/subcategory/" + sub.slug + " /" + sub.cat + "/" + sub.slug + " 301\n";
  if (publicApiUrl) {
    const publicApi = new URL(publicApiUrl);
    if (
      publicApi.protocol !== "https:" ||
      publicApi.username ||
      publicApi.password
    )
      throw Error("SEO_PUBLIC_API_URL must use HTTPS without credentials.");
    redirects =
      "/api/* " +
      publicApi.href.replace(/\/$/, "") +
      "/:splat 200\n" +
      redirects;
  }
  for (const path of privatePaths)
    redirects += "/" + path + "/* /" + path + "/index.html 200\n";
  redirects += "/* /404.html 404\n";
  await writeFile(resolve(output, "_redirects"), redirects);
  await writeFile(
    resolve(output, "_headers"),
    "/api/*\n  X-Robots-Tag: noindex, nofollow\n" +
      privatePaths
        .map(
          (path) =>
            "/" +
            path +
            "\n  X-Robots-Tag: noindex, nofollow\n/" +
            path +
            "/*\n  X-Robots-Tag: noindex, nofollow\n",
        )
        .join(""),
  );
  console.log(
    "Generated SEO HTML for " +
      pages.length +
      " public pages, plus private entry points, social tags, sitemap and crawler rules.",
  );
  return { pages };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const env = { ...loadEnv("production", process.cwd(), ""), ...process.env };
  try {
    await generateSeo({
      outDir: env.SEO_OUT_DIR || "dist",
      apiUrl: env.SEO_API_URL,
      siteUrl: env.VITE_SITE_URL || DEFAULT_SITE_URL,
      indexable: env.VITE_SEO_INDEXABLE !== "false",
      publicApiUrl: env.SEO_PUBLIC_API_URL,
    });
  } catch (error) {
    console.error("SEO generation failed: " + error.message);
    process.exitCode = 1;
  }
}
