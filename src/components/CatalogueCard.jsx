import { lazy, Suspense, useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const ProductQuickViewModal = lazy(() => import("./ProductQuickViewModal"));

export default function CatalogueCard({ product }) {
  const location = useLocation();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const closeQuickView = useCallback(() => setQuickViewOpen(false), []);

  return (
    <div className="group relative h-full min-w-0">
      <Link
        state={{
          fromBrowse: location.pathname + location.search + location.hash,
        }}
        to={`/products/${product.slug}`}
        aria-label={`View ${product.name} and sellers`}
        className="catalogue-card flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-stone-200/70 bg-white transition hover:border-green-600 hover:shadow-sm"
      >
        <div className="aspect-square w-full overflow-hidden bg-stone-50">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              if (
                event.currentTarget.getAttribute("src") !==
                "/catalogue-placeholder.svg"
              )
                event.currentTarget.src = "/catalogue-placeholder.svg";
            }}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-2 sm:p-2.5 lg:p-3">
          <h3 className="line-clamp-2 min-h-[2.5em] text-[13px] font-semibold capitalize leading-[1.25] text-stone-800 group-hover:text-green-800 sm:text-sm lg:text-base">
            {product.name}
          </h3>
          <p className="mt-1 truncate text-[10px] leading-4 text-stone-500 sm:text-[11px]">
            {product.subCategory}
          </p>
          <span className="mt-auto pt-2 text-[11px] font-semibold text-green-800 sm:text-xs">
            View sellers <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
      <button
        type="button"
        aria-label={`Quick view ${product.name}`}
        aria-haspopup="dialog"
        onClick={() => setQuickViewOpen(true)}
        className="absolute right-2 top-2 hidden rounded-full border border-stone-200 bg-white/95 px-3 py-2 text-xs font-semibold text-green-900 opacity-0 shadow-sm transition group-hover:opacity-100 group-focus-within:opacity-100 lg:block"
      >
        Quick view
      </button>
      {quickViewOpen && (
        <Suspense
          fallback={
            <p
              role="status"
              className="absolute bottom-1 inset-x-1 rounded bg-white p-2 text-xs text-green-900"
            >
              Opening quick view…
            </p>
          }
        >
          <ProductQuickViewModal product={product} onClose={closeQuickView} />
        </Suspense>
      )}
    </div>
  );
}
