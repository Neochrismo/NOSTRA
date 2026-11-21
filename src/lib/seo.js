export const DEFAULT_SITE_URL = "https://abarovia.com";
export const DEFAULT_DESCRIPTION =
  "Explore agricultural products, compare seller offers and connect with producers on ABAROVIA.";
export function siteOrigin(value = DEFAULT_SITE_URL) {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error("Use an HTTP or HTTPS public website address.");
  return url.origin;
}
export function absolutePublicUrl(
  value,
  site = DEFAULT_SITE_URL,
  fallback = "/og-default.png",
) {
  try {
    const url = new URL(value || fallback, siteOrigin(site));
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : new URL(fallback, site).href;
  } catch {
    return new URL(fallback, siteOrigin(site)).href;
  }
}
export function pageMetadata(
  {
    title,
    description,
    image,
    url = "/",
    noindex = false,
    type = "website",
    imageAlt = "ABAROVIA agricultural marketplace",
    imageType,
  } = {},
  site = DEFAULT_SITE_URL,
) {
  const origin = siteOrigin(site),
    canonical = new URL(url, origin);
  if (canonical.origin !== origin)
    throw Error("Canonical pages must belong to this website.");
  canonical.hash = "";
  const page = canonical.searchParams.get("page");
  canonical.search = "";
  if (page && /^[1-9][0-9]*$/.test(page) && Number(page) > 1)
    canonical.searchParams.set("page", page);
  const picture = absolutePublicUrl(image, origin),
    defaultImage = picture === new URL("/og-default.png", origin).href,
    extension = new URL(picture).pathname.split(".").pop().toLowerCase(),
    mime = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
      imageType,
    )
      ? imageType
      : {
          jpg: "image/jpeg",
          jpeg: "image/jpeg",
          png: "image/png",
          webp: "image/webp",
          gif: "image/gif",
        }[extension];
  return {
    imageType: mime,
    imageWidth: defaultImage ? 1200 : undefined,
    imageHeight: defaultImage ? 630 : undefined,
    title: title
      ? `${title} | ABAROVIA`
      : "ABAROVIA | Agricultural Marketplace",
    description: (description || DEFAULT_DESCRIPTION)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 165),
    image: picture,
    imageAlt,
    url: canonical.href,
    type,
    noindex,
    robots: noindex
      ? "noindex, nofollow"
      : "index, follow, max-image-preview:large",
  };
}
export const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export const safeJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
export function renderMeta(meta, structuredData) {
  const attr = escapeHtml;
  return `<title data-rh="true">${attr(meta.title)}</title>
<meta data-rh="true" name="description" content="${attr(meta.description)}">
<meta data-rh="true" name="robots" content="${meta.robots}">
<link data-rh="true" rel="canonical" href="${attr(meta.url)}">
<meta data-rh="true" property="og:site_name" content="ABAROVIA">
<meta data-rh="true" property="og:type" content="${attr(meta.type)}">
<meta data-rh="true" property="og:title" content="${attr(meta.title)}">
<meta data-rh="true" property="og:description" content="${attr(meta.description)}">
<meta data-rh="true" property="og:url" content="${attr(meta.url)}">
<meta data-rh="true" property="og:image" content="${attr(meta.image)}">
${meta.image.startsWith("https:") ? '<meta data-rh="true" property="og:image:secure_url" content="' + attr(meta.image) + '">' : ""}
${meta.imageType ? '<meta data-rh="true" property="og:image:type" content="' + attr(meta.imageType) + '">' : ""}
${meta.imageWidth ? '<meta data-rh="true" property="og:image:width" content="' + meta.imageWidth + '">' : ""}
${meta.imageHeight ? '<meta data-rh="true" property="og:image:height" content="' + meta.imageHeight + '">' : ""}
<meta data-rh="true" property="og:image:alt" content="${attr(meta.imageAlt)}">
<meta data-rh="true" name="twitter:card" content="summary_large_image">
<meta data-rh="true" name="twitter:title" content="${attr(meta.title)}">
<meta data-rh="true" name="twitter:description" content="${attr(meta.description)}">
<meta data-rh="true" name="twitter:image" content="${attr(meta.image)}">
<meta data-rh="true" name="twitter:image:alt" content="${attr(meta.imageAlt)}">
${structuredData ? '<script data-rh="true" type="application/ld+json">' + safeJson(structuredData) + "</script>" : ""}`;
}
export function breadcrumbData(items, site = DEFAULT_SITE_URL) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: new URL(path, siteOrigin(site)).href,
    })),
  };
}
export function catalogueStructuredData(product, site = DEFAULT_SITE_URL) {
  const path = "/products/" + product.slug,
    url = new URL(path, siteOrigin(site)).href;
  const graph = [
    breadcrumbData(
      [
        ["Home", "/"],
        [
          product.subcategory.category.name,
          "/" + product.subcategory.category.slug,
        ],
        [
          product.subcategory.name,
          "/" +
            product.subcategory.category.slug +
            "/" +
            product.subcategory.slug,
        ],
        [product.name, path],
      ],
      site,
    ),
  ];
  if (product.listings?.length) {
    const images = product.listings
      .flatMap((o) => (o.images || []).slice(0, 1))
      .map((src) => absolutePublicUrl(src, site));
    graph.push({
      "@type": "Product",
      "@id": url + "#product",
      name: product.name,
      description: product.description,
      image: images.length
        ? images
        : [absolutePublicUrl(product.representativeImage, site)],
      offers: product.listings.map((o) => ({
        "@type": "Offer",
        url: url + "#listing-" + o.id,
        price: String(o.price),
        priceCurrency: o.currency,
        availability: "https://schema.org/InStock",
        seller: {
          "@type": "Organization",
          name: o.seller?.sellerProfile?.displayName || "Seller",
        },
      })),
    });
  }
  return {
    "@context": "https://schema.org",
    "@graph": graph.map((item) => {
      const clean = { ...item };
      delete clean["@context"];
      return clean;
    }),
  };
}
