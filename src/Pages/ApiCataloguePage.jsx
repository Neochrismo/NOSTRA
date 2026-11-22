import { BackToBrowsing } from "../components/BrowseNavigation";
import { cataloguePagination } from "../lib/catalogue-pagination.js";
import SEO from "../components/SEO";
import { breadcrumbData, DEFAULT_SITE_URL } from "../lib/seo.js";
import { useEffect, useRef } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { useCatalogue } from "../context/catalogue-context";
import { categoryPreviews } from "../lib/category-previews";
import CatalogueStatus from "../components/CatalogueStatus";
import ProductGrid from "../components/ProductGrid";
import ProductSection from "../components/ProductSection";
import Footer from "../components/Footer";

function SubcategoryTabs({ parent, selected }) {
  const rail = useRef(null);
  useEffect(() => {
    const element = rail.current,
      active = element?.querySelector('[aria-current="page"]');
    if (!element || !active) return;
    const left = active.offsetLeft - element.offsetLeft,
      right = left + active.offsetWidth;
    if (left < element.scrollLeft)
      element.scrollTo({ left, behavior: "instant" });
    else if (right > element.scrollLeft + element.clientWidth)
      element.scrollTo({
        left: right - element.clientWidth,
        behavior: "instant",
      });
  }, [selected, parent.slug]);
  const pill = (active) =>
    "shrink-0 whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-medium transition " +
    (active
      ? "border-green-800 bg-green-800 text-white"
      : "border-stone-200 bg-white text-green-800 hover:border-green-600 hover:bg-green-50");
  return (
    <>
      <nav
        data-scroll-key={"subcategory-tabs:" + parent.slug}
        ref={rail}
        aria-label={parent.name + " subcategories"}
        className="subcategory-tabs flex flex-nowrap gap-2 overflow-x-auto max-w-full pb-2 mb-1"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
      >
        <Link
          className={pill(!selected)}
          aria-current={!selected ? "page" : undefined}
          to={"/" + parent.slug}
        >
          Overview
        </Link>
        {parent.subcategories.map((sub) => (
          <Link
            key={sub.slug}
            className={pill(selected === sub.slug)}
            aria-current={selected === sub.slug ? "page" : undefined}
            to={"/" + parent.slug + "/" + sub.slug}
          >
            {sub.name}
          </Link>
        ))}
      </nav>
      <p className="text-[11px] text-stone-400 mb-5 sm:hidden">
        Swipe to browse subcategories →
      </p>
    </>
  );
}

export default function ApiCataloguePage() {
  const { categorySlug, subcategorySlug } = useParams(),
    { categories, products, loading, error } = useCatalogue();
  const [params, setParams] = useSearchParams();
  const sort = params.get("sort") === "name-desc" ? "name-desc" : "name";
  const setPage = (value) => {
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next);
  };
  const setSort = (value) => {
    const next = new URLSearchParams(params);
    value === "name-desc" ? next.set("sort", value) : next.delete("sort");
    next.delete("page");
    setParams(next);
  };
  const category = categories.find(
    (c) =>
      c.slug === categorySlug ||
      (categorySlug === "forest-products" && c.slug === "forestry-products"),
  );
  const parent =
    category ||
    (!categorySlug
      ? categories.find((c) =>
          c.subcategories?.some((s) => s.slug === subcategorySlug),
        )
      : null);
  const sub = parent?.subcategories?.find((s) => s.slug === subcategorySlug);
  if (loading || error)
    return (
      <>
        <CatalogueStatus />
        <Footer />
      </>
    );
  if (!parent || (subcategorySlug && !sub))
    return (
      <>
        <SEO title="Category not found" noindex />
        <main className="max-w-7xl mx-auto p-8">
          <BackToBrowsing />
          <h1>Category not found</h1>
          <Link to="/">Return home</Link>
        </main>
      </>
    );
  const matches = products.filter(
    (p) =>
      p.categorySlug === parent.slug &&
      (!sub || p.subcategorySlug === sub.slug),
  );
  const ordered = sub
    ? [...matches].sort((a, b) =>
        sort === "name-desc"
          ? b.name.localeCompare(a.name)
          : a.name.localeCompare(b.name),
      )
    : [];
  const pages = Math.max(1, Math.ceil(ordered.length / 24));
  const { current, canonicalParams, changed } = cataloguePagination(
    params,
    pages,
  );
  const cataloguePath = "/" + parent.slug + (sub ? "/" + sub.slug : "");
  if (changed)
    return (
      <Navigate
        replace
        to={{
          pathname: cataloguePath,
          search: canonicalParams.toString()
            ? "?" + canonicalParams.toString()
            : "",
        }}
      />
    );
  const previews = sub ? [] : categoryPreviews(parent, products);
  return (
    <>
      <SEO
        title={(sub?.name || parent.name) + " – Agricultural Products"}
        description={
          "Explore " +
          (sub?.name || parent.name).toLowerCase() +
          " on ABAROVIA. Browse agricultural products and compare available seller offers."
        }
        url={
          "/" +
          parent.slug +
          (sub ? "/" + sub.slug : "") +
          (current > 1 ? "?page=" + current : "")
        }
        structuredData={breadcrumbData(
          [
            ["Home", "/"],
            [parent.name, "/" + parent.slug],
            ...(sub ? [[sub.name, "/" + parent.slug + "/" + sub.slug]] : []),
          ],
          import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL,
        )}
      />
      <main
        data-browse-ready="true"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
      >
        <nav aria-label="Breadcrumb" className="text-sm text-stone-500 mb-4">
          <Link to="/">Home</Link> /{" "}
          <Link to={"/" + parent.slug}>{parent.name}</Link>
          {sub && " / " + sub.name}
        </nav>
        <h1 className="text-3xl font-bold mb-4">{sub?.name || parent.name}</h1>
        <SubcategoryTabs parent={parent} selected={sub?.slug} />
        {sub ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <p className="text-sm text-stone-500">
                {matches.length} catalogue products
              </p>
              <label className="flex items-center gap-2 text-sm text-stone-600">
                Sort
                <select
                  className="max-w-full border border-stone-200 rounded-lg bg-white px-2 py-2"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                  }}
                >
                  <option value="name">Name A–Z</option>
                  <option value="name-desc">Name Z–A</option>
                </select>
              </label>
            </div>
            <ProductGrid
              products={ordered.slice((current - 1) * 24, current * 24)}
            />
            {pages > 1 && (
              <nav
                aria-label="Catalogue pages"
                className="flex justify-center items-center gap-5 mt-8"
              >
                <button
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </button>
                <span>
                  {current} / {pages}
                </span>
                <button
                  disabled={current === pages}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {previews.map((group) =>
              group.products.length ? (
                <ProductSection
                  key={group.subcategory.id || group.subcategory.slug}
                  title={group.subcategory.name}
                  products={group.products}
                  preview
                  viewAllLink={"/" + parent.slug + "/" + group.subcategory.slug}
                />
              ) : (
                <section
                  key={group.subcategory.id || group.subcategory.slug}
                  className="border border-stone-200 rounded-2xl p-4"
                >
                  <h2 className="text-lg font-semibold">
                    {group.subcategory.name}
                  </h2>
                  <p className="text-sm text-stone-500 mt-2">
                    No catalogue products yet.
                  </p>
                  <Link
                    className="inline-block text-sm text-green-800 font-semibold mt-3"
                    to={"/" + parent.slug + "/" + group.subcategory.slug}
                  >
                    Open subcategory →
                  </Link>
                </section>
              ),
            )}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
