import ShippingDetailsSummary from "../components/ShippingDetailsSummary";
import SellerIdentity from "../components/SellerIdentity";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { sellerRequest } from "../lib/seller-api";
import { displayUnit } from "../lib/product-unit";
import ListingMedia from "../components/ListingMedia";
import Footer from "../components/Footer";
function statusText(listing) {
  if (listing.status === "ARCHIVED") return "Archived";
  return (
    {
      PENDING: "Awaiting approval",
      CHANGES_REQUESTED: "Changes requested",
      SUSPENDED: "Suspended",
      APPROVED: listing.publiclyVisible
        ? "Published"
        : "Approved — currently unavailable",
      DRAFT: "Draft",
    }[listing.reviewStatus] || "Draft"
  );
}
function Preview({ id }) {
  const [attempt, setAttempt] = useState(0),
    [state, setState] = useState(null);
  const key = `${id}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    sellerRequest(`/products/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) setState({ key, data: result.data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key, error: error.message });
      });
    return () => controller.abort();
  }, [id, key]);
  if (state?.key !== key)
    return (
      <p role="status" className="p-8">
        Loading your saved listing…
      </p>
    );
  if (state.error)
    return (
      <div role="alert" className="rounded-xl border border-red-200 p-5">
        <p>{state.error}</p>
        <button
          className="underline mr-4 mt-3"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Try again
        </button>
        <Link className="underline" to="/sell">
          Back to your listings
        </Link>
      </div>
    );
  const listing = state.data;
  if (!Array.isArray(listing.media) || !listing.shop)
    return (
      <div role="alert" className="rounded-xl border p-5">
        <p>
          The full listing preview is not available from this server yet.
          Refresh after the server update, then try again.
        </p>
        <button
          className="underline mt-3"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Retry preview
        </button>
      </div>
    );
  const product = listing.catalogueProduct,
    subcategory = product?.subcategory;
  const money = Number(listing.price).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const notice = listing.publiclyVisible
    ? "This listing is published and available on the public catalogue page."
    : listing.reviewStatus === "PENDING"
      ? "Your listing and uploaded captures were submitted. They remain private while awaiting approval. Once approved, your offer will appear under Seller listings on the public catalogue page."
      : listing.reviewStatus === "CHANGES_REQUESTED"
        ? "The reviewer requested changes. Read the message below, update the listing, and submit it again."
        : listing.reviewStatus === "SUSPENDED"
          ? "This listing is suspended and hidden from buyers. Contact support about the reviewer’s message."
          : listing.status === "ARCHIVED"
            ? "This listing is archived and hidden from buyers."
            : listing.reviewStatus === "APPROVED"
              ? "This listing is approved but is currently unavailable to buyers. Check stock and listing availability."
              : "This is a saved draft. Complete the required live captures and submit it for approval when ready.";
  const facts = [
    ["Common name", product?.commonName],
    ["Category", subcategory?.category?.name],
    ["Subcategory", subcategory?.name],
    ["Grade", listing.grade || "Not specified"],
    [
      "Available quantity",
      `${listing.availableQuantity} ${displayUnit(listing)}`,
    ],
    ["Total stock", `${listing.stockQuantity} ${displayUnit(listing)}`],
    ["Minimum order", `${listing.minOrderQuantity} ${displayUnit(listing)}`],
    [
      "Location",
      [listing.originLga, listing.originState, listing.originCountry]
        .filter(Boolean)
        .join(", "),
    ],
    ["Last saved", new Date(listing.updatedAt).toLocaleString()],
  ];
  const incomplete = listing.media.filter((m) => m.status !== "READY").length;
  return (
    <>
      <div
        className={`mb-7 rounded-xl border p-5 ${listing.publiclyVisible ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}
      >
        <p className="font-bold">{statusText(listing)}</p>
        <p className="mt-2 text-sm leading-relaxed">{notice}</p>
        {listing.reviewNote && (
          <p className="mt-3 border-t pt-3">
            <strong>Reviewer message:</strong> {listing.reviewNote}
          </p>
        )}
      </div>

      <div className="grid gap-8 min-w-0 max-w-3xl mx-auto">
        <section>
          <ListingMedia media={listing.media} title={listing.title} />
          {incomplete > 0 && (
            <p className="text-amber-800 mt-3 text-sm">
              {incomplete} capture{incomplete === 1 ? "" : "s"} still need to
              finish uploading. Continue from the device holding those
              recordings.
            </p>
          )}
        </section>
        <section>
          <h1 className="text-3xl font-bold">{listing.title}</h1>
          <p className="text-2xl font-bold text-green-800 mt-5">
            {listing.currency} {money}{" "}
            <span className="text-base font-normal">
              / {displayUnit(listing)}
            </span>
          </p>
          <SellerIdentity seller={listing.shop} />
          <h2 className="font-semibold mt-6 mb-2">Description</h2>
          <p className="whitespace-pre-wrap text-stone-700 leading-relaxed">
            {listing.description}
          </p>
          <dl className="grid sm:grid-cols-2 gap-4 mt-6">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-stone-500">{label}</dt>
                  <dd className="font-medium break-words mt-1">{value}</dd>
                </div>
              ))}
          </dl>
          <ShippingDetailsSummary listing={listing} />
          <div className="flex flex-wrap gap-4 mt-7">
            <Link
              to="/sell"
              className="rounded-lg bg-green-800 text-white px-4 py-3"
            >
              Manage your listings
            </Link>
            {product?.slug && (
              <Link
                to={`/products/${product.slug}`}
                className="text-green-800 underline py-3"
              >
                View public catalogue
              </Link>
            )}
          </div>
          <p className="text-sm text-stone-500 mt-4">
            This preview shows your saved listing and uploaded captures.
          </p>
        </section>
      </div>
    </>
  );
}
export default function SellerListingPreview() {
  const { listingId } = useParams();
  const { user, loading } = useAuth();
  return (
    <>
      <main className="max-w-7xl mx-auto p-4 sm:p-8">
        <Link to="/sell" className="inline-block text-green-800 underline mb-5">
          ← Your listings
        </Link>
        <p className="text-sm uppercase tracking-wider font-semibold text-stone-500 mb-4">
          Private listing preview
        </p>
        {loading ? (
          <p>Checking your session…</p>
        ) : !user ? (
          <p>
            Sign in to view your saved listing.{" "}
            <Link className="underline" to="/login" state={{ from: "/sell" }}>
              Sign in
            </Link>
          </p>
        ) : (
          <Preview key={`${user.id}:${listingId}`} id={listingId} />
        )}
      </main>
      <Footer />
    </>
  );
}
