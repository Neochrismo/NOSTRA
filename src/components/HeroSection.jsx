import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCatalogue } from "../context/catalogue-context";
import { heroProducts } from "../lib/hero-products";

export default function HeroSection() {
  const { categories, products } = useCatalogue();
  const slides = useMemo(() => heroProducts(products), [products]);
  const [position, setPosition] = useState(0);
  const [paused, setPaused] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const current = slides.length ? position % slides.length : 0;
  const product = slides[current];

  useEffect(() => {
    if (
      slides.length < 2 ||
      paused ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = window.setInterval(
      () => setPosition((value) => value + 1),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  function move(direction) {
    setPosition(
      (value) =>
        ((value % slides.length) + direction + slides.length) % slides.length,
    );
  }

  return (
    <section
      aria-label="Explore products"
      className="mx-auto my-2 w-full max-w-7xl px-2 sm:my-4 sm:px-4"
    >
      <div className="flex w-full flex-col rounded-xl border border-gray-200 bg-white shadow-sm lg:flex-row">
        <nav
          aria-label="Product categories"
          className="relative z-20 hidden rounded-l-xl border-r border-gray-100 bg-white p-4 lg:block lg:w-1/4"
          onMouseLeave={() => setActiveCategory(null)}
        >
          <h2 className="mb-3 border-b pb-2 text-base font-bold text-gray-800">
            Categories
          </h2>
          <ul className="flex flex-col gap-1.5">
            {categories.map((category) => (
              <li
                key={category.slug}
                onMouseEnter={() => setActiveCategory(category)}
              >
                <Link
                  to={`/${category.slug}`}
                  onFocus={() => setActiveCategory(category)}
                  className="flex items-center justify-between rounded px-2 py-1.5 text-xs text-gray-700 hover:bg-green-50 hover:text-green-700 xl:text-sm"
                >
                  {category.name}
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
          {activeCategory && (
            <div className="absolute left-full top-0 z-30 min-h-full w-60 rounded-r-xl border border-gray-200 bg-white p-4 shadow-xl">
              <Link
                to={`/${activeCategory.slug}`}
                className="mb-3 block border-b pb-2 text-sm font-bold text-green-800"
              >
                All {activeCategory.name} →
              </Link>
              <div className="flex flex-col gap-2">
                {(activeCategory.subCategory || []).map((subcategory) => (
                  <Link
                    key={subcategory.slug}
                    to={`/${activeCategory.slug}/${subcategory.slug}`}
                    className="py-1 text-sm text-gray-700 hover:text-green-800 hover:underline"
                  >
                    {subcategory.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Featured catalogue products"
          className="relative aspect-video w-full overflow-hidden bg-green-50 sm:h-80 lg:h-90 lg:w-2/4"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setPaused(false);
          }}
        >
          {product ? (
            <>
              <Link
                to={`/products/${product.slug}`}
                state={{ fromBrowse: true }}
                className="absolute inset-0 block"
                aria-label={`Explore ${product.name}`}
              >
                <img
                  key={product.image}
                  src={product.image}
                  alt={product.name}
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = "/catalogue-placeholder.svg";
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-5 pb-9 pt-12 text-white">
                  <p className="text-lg font-bold sm:text-2xl">
                    {product.name}
                  </p>
                  <p className="mt-1 text-sm">
                    Explore products and seller offers
                  </p>
                </div>
              </Link>
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous product"
                    onClick={() => move(-1)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-3 py-1 text-2xl text-white"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next product"
                    onClick={() => move(1)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/45 px-3 py-1 text-2xl text-white"
                  >
                    ›
                  </button>
                  <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
                    {slides.map((slide, index) => (
                      <button
                        key={slide.slug}
                        type="button"
                        aria-label={`Show ${slide.name}`}
                        aria-current={index === current ? "true" : undefined}
                        onClick={() => setPosition(index)}
                        className={`h-2.5 w-2.5 rounded-full border border-white ${index === current ? "bg-white" : "bg-black/30"}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <Link
              to="/search"
              className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-green-950"
            >
              <img
                src="/catalogue-placeholder.svg"
                alt=""
                className="h-24 w-24 object-contain"
              />
              <p className="text-xl font-bold">Explore the marketplace</p>
              <p className="text-sm">
                Browse agricultural products and seller offers
              </p>
            </Link>
          )}
        </div>

        <div className="hidden w-full flex-col justify-center gap-3 rounded-r-xl border-l border-gray-100 bg-white p-4 lg:flex lg:w-1/4">
          <Link
            to="/sell"
            className="rounded-lg bg-green-700 py-2.5 text-center text-sm font-medium text-white hover:bg-green-800"
          >
            Sell products
          </Link>
          <Link
            to="/orders"
            className="rounded-lg border border-green-700 py-2.5 text-center text-sm font-medium text-green-800 hover:bg-green-50"
          >
            Track orders
          </Link>
        </div>
      </div>
    </section>
  );
}
