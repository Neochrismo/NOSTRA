import { DEFAULT_SITE_URL, absolutePublicUrl, siteOrigin } from "./seo.js";
const clean = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();
export function productShareDetails(
  product,
  { site = DEFAULT_SITE_URL, totalOffers = product.listings?.length || 0 } = {},
) {
  const name = clean(product.name) || "Agricultural product",
    offers = product.listings || [],
    single = totalOffers === 1 && offers.length === 1 ? offers[0] : null;
  const photo =
    single?.images?.[0] ||
    product.representativeImage ||
    offers.find((offer) => offer.images?.length)?.images[0];
  const image = absolutePublicUrl(
    photo && !/\.svg(?:[?#]|$)/i.test(photo) ? photo : "/og-default.png",
    site,
  );
  const seller = clean(single?.seller?.sellerProfile?.displayName),
    unit = clean(single?.unitLabel || single?.unit?.toLowerCase());
  const amount =
    single && /^\d+(?:\.\d{1,2})?$/.test(String(single.price))
      ? `${single.currency} ${Number(single.price).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${unit ? " per " + unit : ""}.`
      : "";
  const description = single
    ? [
        amount,
        seller ? "Sold by " + seller + "." : "",
        clean(single.description || product.description),
      ]
        .filter(Boolean)
        .join(" ")
    : [
        clean(product.subcategory?.name),
        totalOffers > 1 ? "Compare seller offers for " + name + "." : "",
        clean(product.description),
      ]
        .filter(Boolean)
        .join(" · ");
  const url = new URL(
    "/products/" + encodeURIComponent(product.slug),
    siteOrigin(site),
  ).href;
  return {
    title: name + " – Compare Seller Offers",
    description: description.slice(0, 165),
    image,
    imageAlt: name + " on ABAROVIA",
    url,
    text: name + " — " + description.slice(0, 180),
  };
}
