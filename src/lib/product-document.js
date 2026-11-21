import {
  escapeHtml as e,
  pageMetadata,
  renderMeta,
  catalogueStructuredData,
} from "./seo.js";
import { productShareDetails } from "./product-sharing.js";
export function productDocumentBody(p) {
  const cat = p.subcategory.category,
    sub = p.subcategory;
  return (
    '<header><a href="/">ABAROVIA</a></header><main><h1>' +
    e(p.name) +
    '</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/' +
    e(cat.slug) +
    '">' +
    e(cat.name) +
    '</a> / <a href="/' +
    e(cat.slug) +
    "/" +
    e(sub.slug) +
    '">' +
    e(sub.name) +
    "</a></nav><p>" +
    e(p.description) +
    "</p>" +
    (p.commonName ? "<p>Also known as " + e(p.commonName) + "</p>" : "") +
    (p.listings.length
      ? p.listings
          .map(
            (o) =>
              '<article id="listing-' +
              e(o.id) +
              '"><h2>' +
              e(o.title) +
              "</h2><p>" +
              e(o.currency) +
              " " +
              e(o.price) +
              " per " +
              e(o.unitLabel || o.unit.toLowerCase()) +
              "</p><p>Sold by " +
              e(o.seller?.sellerProfile?.displayName || "Seller") +
              "</p><p>" +
              e(o.description) +
              "</p><p>Grade: " +
              e(o.grade || "Not specified") +
              "</p><p>Available quantity: " +
              e(o.availableQuantity) +
              " " +
              e(o.unitLabel || o.unit.toLowerCase()) +
              "</p></article>",
          )
          .join("")
      : "<p>No approved, available seller listings yet.</p>") +
    '</main><footer><a href="/">Explore ABAROVIA</a></footer>'
  );
}
export function replaceAppRoot(template, body) {
  const root = '<div id="root">' + body + "</div>";
  return template.includes("<!-- APP:START -->")
    ? template.replace(
        /<!-- APP:START -->[\s\S]*?<!-- APP:END -->/,
        "<!-- APP:START -->" + root + "<!-- APP:END -->",
      )
    : template.replace(/<div id="root">[\s\S]*?<\/div>/, root);
}
export function productDocument(
  template,
  product,
  {
    site,
    totalOffers = product.listings.length,
    page = 1,
    noindex = false,
  } = {},
) {
  if (
    !template.includes("<!-- SEO:START -->") ||
    !template.includes("<!-- SEO:END -->")
  )
    throw Error("Product HTML template is missing SEO markers");
  const sharing = productShareDetails(product, { site, totalOffers }),
    meta = pageMetadata(
      {
        ...sharing,
        url:
          "/products/" +
          encodeURIComponent(product.slug) +
          (page > 1 ? "?page=" + page : ""),
        noindex,
      },
      site,
    );
  const head = renderMeta(meta, catalogueStructuredData(product, site));
  return replaceAppRoot(
    template.replace(
      /<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/,
      "<!-- SEO:START -->\n" + head + "\n<!-- SEO:END -->",
    ),
    productDocumentBody(product),
  );
}
