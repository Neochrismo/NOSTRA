// The banner uses the same website-owned images as the catalogue cards.
export function heroProducts(
  products,
  limit = 8,
  origin = globalThis.location?.origin || "https://abarovia.com",
) {
  const seen = new Set();
  return products
    .filter((product) => {
      const image = product.image;
      if (
        !product.slug ||
        typeof image !== "string" ||
        image.includes("catalogue-placeholder.svg")
      )
        return false;
      if (image.startsWith("//")) return false;
      let url;
      try {
        url = new URL(image, origin);
      } catch {
        return false;
      }
      if (
        url.origin !== origin ||
        url.username ||
        url.password ||
        seen.has(url.href)
      )
        return false;
      seen.add(url.href);
      return true;
    })
    .slice(0, limit);
}
