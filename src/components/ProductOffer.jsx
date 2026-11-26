import ShippingDetailsSummary from "./ShippingDetailsSummary";
import ListingMedia from "./ListingMedia";
import ShareProduct from "./ShareProduct";
import SellerIdentity from "./SellerIdentity";
import MessageSeller from "./MessageSeller";
import OfferPurchase from "./OfferPurchase";
import ProductDelivery from "./ProductDelivery";
import PublicReviews from "./PublicReviews";
import { displayUnit } from "../lib/product-unit";

export default function ProductOffer({ offer, product, totalOffers, user }) {
  const category = product.subcategory.category;
  return (
    <article
      id={"listing-" + offer.id}
      className="min-w-0 rounded-2xl border border-stone-200 bg-white overflow-hidden"
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,.85fr)] gap-x-6 gap-y-3 lg:gap-y-6 p-4 sm:p-6">
        <div className="min-w-0">
          <ListingMedia
            media={offer.media || []}
            title={offer.title}
            thumbnails
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-green-800 mb-2">
            {category.name} / {product.subcategory.name}
          </p>
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 text-2xl sm:text-3xl font-semibold leading-tight break-words">
              {offer.title}
            </h2>
            <ShareProduct product={product} totalOffers={totalOffers} compact />
          </div>
          <div className="mt-5 border-y border-stone-100 py-4">
            <p className="text-green-900 text-3xl font-bold">
              {offer.currency}{" "}
              {Number(offer.price).toLocaleString("en-NG", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              <span className="text-base font-normal text-stone-500">
                {" "}
                / {displayUnit(offer)}
              </span>
            </p>
            <p className="text-sm text-stone-600 mt-2">
              {offer.availableQuantity} {displayUnit(offer)} available · Minimum
              order {offer.minOrderQuantity} {displayUnit(offer)}
            </p>
          </div>
          <OfferPurchase offer={offer} />
          <p className="text-sm text-stone-500 mt-4">
            Confirm delivery arrangements before placing your order.
          </p>
        </div>
        <aside className="min-w-0 rounded-xl border border-stone-200 p-4 self-start">
          <h3 className="font-semibold">Delivery options</h3>
          <p className="text-xs text-stone-500 mt-2">
            Pickup location:{" "}
            {[offer.originLga, offer.originState, offer.originCountry]
              .filter(Boolean)
              .join(", ") || "Confirm with the seller"}
          </p>
          <ProductDelivery offer={offer} initiallyOpen compact />
          <div className="mt-5 border-t border-stone-200 pt-4">
            <h3 className="font-semibold">Seller information</h3>
            <SellerIdentity seller={offer.seller?.sellerProfile} />
            {user?.id !== offer.seller?.id && (
              <MessageSeller productId={offer.id} />
            )}
          </div>
        </aside>
      </div>
      <div className="border-t border-stone-200 p-4 sm:p-6">
        <h3 className="text-xl font-semibold">Product details</h3>
        <p className="text-stone-600 whitespace-pre-wrap break-words leading-relaxed mt-4">
          {offer.description || product.description}
        </p>
        <h3 className="text-lg font-semibold mt-6">Specifications</h3>
        <dl className="grid grid-cols-2 lg:grid-cols-3 gap-4 mt-4 text-sm">
          {[
            ["Common name", product.commonName],
            ["Grade", offer.grade],
            [
              "Location",
              [offer.originLga, offer.originState, offer.originCountry]
                .filter(Boolean)
                .join(", "),
            ],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt className="text-stone-500">{label}</dt>
                <dd className="font-medium mt-1 break-words">{value}</dd>
              </div>
            ))}
        </dl>
        <ShippingDetailsSummary listing={offer} />
        <PublicReviews offer={offer} />
      </div>
    </article>
  );
}
