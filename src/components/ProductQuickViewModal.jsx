import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

export default function ProductQuickViewModal({ product, onClose }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const element = dialog.current;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          onClose();
      }}
      className="m-auto max-h-[85vh] w-[min(44rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-black/60"
    >
      <div className="relative grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <button
          type="button"
          aria-label="Close quick view"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border bg-white text-xl text-stone-800"
        >
          ×
        </button>
        <img
          src={product.image || "/catalogue-placeholder.svg"}
          alt={product.name}
          className="aspect-square w-full rounded-xl bg-stone-50 object-cover"
          onError={(event) => {
            if (
              event.currentTarget.getAttribute("src") !==
              "/catalogue-placeholder.svg"
            )
              event.currentTarget.src = "/catalogue-placeholder.svg";
          }}
        />
        <div className="flex min-w-0 flex-col items-start justify-center pr-5">
          <p className="text-xs text-green-800">
            {[product.category, product.subCategory]
              .filter(Boolean)
              .join(" / ")}
          </p>
          <h2
            id={titleId}
            className="mt-2 text-2xl font-bold capitalize text-stone-900"
          >
            {product.name}
          </h2>
          {product.description && (
            <p className="mt-3 line-clamp-6 text-sm leading-relaxed text-stone-600">
              {product.description}
            </p>
          )}
          <p className="mt-4 text-sm text-stone-600">
            Open the product to compare available seller offers, prices and
            delivery options.
          </p>
          <Link
            to={`/products/${product.slug || product.id}`}
            state={{ fromBrowse: true }}
            onClick={onClose}
            className="mt-5 rounded-lg bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900"
          >
            View product and sellers
          </Link>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
