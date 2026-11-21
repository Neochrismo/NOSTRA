import { useState } from "react";
import { productShareDetails } from "../lib/product-sharing";
import { DEFAULT_SITE_URL } from "../lib/seo";
export default function ShareProduct({
  product,
  totalOffers,
  compact = false,
}) {
  const details = productShareDetails(product, {
      site: import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL,
      totalOffers,
    }),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [manual, setManual] = useState(false);
  async function copy() {
    setMessage("");
    try {
      if (!navigator.clipboard?.writeText) throw Error("Clipboard unavailable");
      await navigator.clipboard.writeText(details.url);
      setMessage("Product link copied.");
    } catch {
      setManual(true);
      setMessage("Copy the product link below to share it.");
    }
  }
  async function share() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (navigator.share)
        await navigator.share({
          title: product.name + " | ABAROVIA",
          text: details.text,
          url: details.url,
        });
      else await copy();
    } catch (error) {
      if (error.name !== "AbortError") {
        setManual(true);
        setMessage("Sharing could not open. Copy the product link below.");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      aria-label="Share this product"
      className={compact ? "relative shrink-0" : "mt-2 mb-4"}
    >
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={share}
          disabled={busy}
          aria-label={busy ? "Opening share options" : "Share product"}
          title="Share product"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-green-900 hover:bg-green-50 focus-visible:outline-2 focus-visible:outline-green-800 disabled:opacity-50"
        >
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
          </svg>
        </button>
      </div>
      {message && (
        <p
          role="status"
          className={
            compact
              ? "absolute right-0 top-full z-10 w-60 rounded-lg border border-stone-200 bg-white p-3 text-sm text-green-800 shadow-lg"
              : "text-sm text-green-800 mt-2"
          }
        >
          {message}
        </p>
      )}
      {manual && (
        <label
          className={
            compact
              ? "absolute right-0 top-full z-10 mt-20 w-64 rounded-lg border border-stone-200 bg-white p-3 text-xs text-stone-500 shadow-lg"
              : "block text-xs text-stone-500 mt-3"
          }
        >
          Product link
          <input
            readOnly
            value={details.url}
            onFocus={(event) => event.target.select()}
            className="block border rounded-lg p-3 mt-1 w-full max-w-2xl text-sm text-stone-700"
          />
        </label>
      )}
    </section>
  );
}
