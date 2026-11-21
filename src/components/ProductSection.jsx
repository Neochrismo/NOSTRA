import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CatalogueCard from "./CatalogueCard";
import ProductCard from "./ProductCard";
export default function ProductSection({
  title,
  products,
  viewAllLink,
  subtitle,
  preview = false,
}) {
  const rail = useRef(null),
    headingId = useId();
  const [edges, setEdges] = useState({ left: false, right: false });
  const count = products?.length || 0;
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const update = () => {
      const left = element.scrollLeft > 1,
        right =
          element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      setEdges((previous) =>
        previous.left === left && previous.right === right
          ? previous
          : { left, right },
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    const frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [count]);
  function scroll(direction) {
    const element = rail.current;
    if (!element) return;
    const distance =
      (element.firstElementChild?.getBoundingClientRect().width || 160) +
      parseFloat(getComputedStyle(element).gap || "8");
    element.scrollBy({
      left: direction * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  if (!count) return null;
  return (
    <section
      aria-labelledby={headingId}
      className={
        preview
          ? "product-section category-preview relative h-full rounded-2xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4"
          : "product-section rounded-2xl bg-[#2d7d46] p-3 sm:p-5 my-5 sm:my-7 relative"
      }
    >
      <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
        <div className="min-w-0">
          <h2
            id={headingId}
            className={
              "text-lg sm:text-2xl font-bold tracking-tight " +
              (preview ? "text-green-950" : "text-white")
            }
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] sm:text-sm text-white/85 mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {viewAllLink && (
          <Link
            to={viewAllLink}
            className="shrink-0 inline-flex items-center justify-center gap-1 rounded-full bg-white px-3 py-2 text-[11px] sm:text-sm font-semibold text-green-950 hover:bg-green-50"
            aria-label={"See all " + title}
          >
            See all <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      <div
        data-scroll-key={"products:" + (viewAllLink || title)}
        ref={rail}
        role="list"
        aria-label={title + " products"}
        className="product-rail flex gap-2 sm:gap-3 overflow-x-auto snap-x snap-mandatory pb-1"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
      >
        {products.map((product) => (
          <div
            role="listitem"
            key={product.id}
            className="product-rail-card min-w-0 shrink-0 snap-start"
          >
            {product.isCatalogue ? (
              <CatalogueCard product={product} />
            ) : (
              <ProductCard product={product} />
            )}
          </div>
        ))}
      </div>
      {[
        [true, -1, "Scroll left"],
        [false, 1, "Scroll right"],
      ].map(([left, direction, label]) => (
        <button
          key={label}
          type="button"
          disabled={left ? !edges.left : !edges.right}
          onClick={() => scroll(direction)}
          aria-label={title + ": " + label}
          className={
            "hidden sm:grid place-items-center absolute " +
            (left ? "left-1" : "right-1") +
            " top-[56%] -translate-y-1/2 h-9 w-9 rounded-full bg-white text-green-950 shadow-md disabled:invisible hover:bg-green-50"
          }
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d={left ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
          </svg>
        </button>
      ))}
    </section>
  );
}
