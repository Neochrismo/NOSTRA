
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useBrowseReturn } from "../context/browse-context";
import { shoppingHref } from "../lib/browse-state";
import { useCatalogue } from "../context/catalogue-context";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishListContext";
import { useNotifications } from "../context/notifications-context";

import Icon from "./Icon";

const ACCOUNT_ROUTES =
  /^\/(?:dashboard|profile|seller|sell|logistics|login|signup|orders|order-problems|wishlist)(?:\/|$)/i;

const MAX_SEARCH_LENGTH = 200;
const MAX_SUGGESTIONS = 6;

function Badge({ count = 0 }) {
  const value = Number(count) || 0;

  if (value <= 0) return null;

  return (
    <span
      aria-hidden="true"
      className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-green-700 px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-white"
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}

function getCountLabel(label, count) {
  const value = Number(count) || 0;

  if (!value) return label;

  const description =
    label === "Messages" ||
    label === "Notifications" ||
    label === "Alerts"
      ? "unread"
      : label === "Cart"
        ? "items"
        : "saved";

  return `${label}, ${value} ${description}`;
}

function SearchBox({
  mobile = false,
  value,
  onChange,
  onSubmit,
  onFocus,
  open,
  results,
  onClose,
  fromBrowse,
}) {
  return (
    <form
      role="search"
      onSubmit={onSubmit}
      className={
        mobile
          ? "relative mt-3 md:hidden"
          : "relative mx-3 hidden max-w-lg flex-1 md:block"
      }
    >
      <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 focus-within:border-green-700 focus-within:ring-2 focus-within:ring-green-700/20">
        <Icon
          name="search"
          className="h-5 w-5 shrink-0 text-stone-400"
        />

        <input
          type="search"
          maxLength={MAX_SEARCH_LENGTH}
          aria-label="Search products"
          placeholder="Search products, crops and more"
          autoComplete="off"
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          className="w-full min-w-0 bg-transparent py-2.5 text-sm outline-none"
        />
      </label>

      {open && value.trim() && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
          {results.length > 0 ? (
            results.map((product) => (
              <Link
                key={product.id}
                to={`/products/${product.id}`}
                state={{ fromBrowse }}
                onClick={onClose}
                className="flex items-center gap-3 p-3 hover:bg-green-50 focus-visible:bg-green-50"
              >
                <img
                  src={
                    product.image ||
                    "/catalogue-placeholder.svg"
                  }
                  alt=""
                  loading="lazy"
                  className="h-10 w-10 rounded-lg bg-stone-50 object-cover"
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src =
                      "/catalogue-placeholder.svg";
                  }}
                />

                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {product.name}
                  </span>

                  <span className="text-xs text-stone-500">
                    View products &amp; sellers
                  </span>
                </span>
              </Link>
            ))
          ) : (
            <p className="p-4 text-sm text-stone-500">
              No matching catalogue products.
            </p>
          )}

          <Link
            to={`/search?q=${encodeURIComponent(value.trim())}`}
            onClick={onClose}
            className="block border-t bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"
          >
            View all results →
          </Link>
        </div>
      )}
    </form>
  );
}

function IconLink({ name, to, label, count = 0, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={getCountLabel(label, count)}
      title={label}
      className="relative flex h-11 w-11 items-center justify-center rounded-xl text-stone-600 hover:bg-green-50 hover:text-green-800"
    >
      <span className="relative">
        <Icon name={name} />
        <Badge count={count} />
      </span>
    </Link>
  );
}

export default function Navbar() {
  const { products = [], categories = [] } = useCatalogue();
  const { user, logout } = useAuth();
  const { cartItems = [] } = useCart();
  const { wishlistCount = 0 } = useWishlist();

  const {
    unreadMessages = 0,
    unreadNotifications = 0,
  } = useNotifications();

  const navigate = useNavigate();
  const location = useLocation();

  const {
    href: resumeHref,
    collection: resumeCollection,
  } = useBrowseReturn();

  const rootRef = useRef(null);

  const [search, setSearch] = useState("");
  const [resultsOpen, setResultsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const isSearchPage = location.pathname === "/search";

  const searchQuery = useMemo(() => {
    return new URLSearchParams(location.search).get("q") || "";
  }, [location.search]);

  const searchValue = isSearchPage ? searchQuery : search;

  const browseActive = shoppingHref(
    location.pathname + location.search,
    categories
  );

  const isAdmin = Array.isArray(user?.roles)
    ? user.roles.includes("ADMIN")
    : false;

  const cartCount = Array.isArray(cartItems)
    ? cartItems.length
    : 0;

  const results = useMemo(() => {
    const term = searchValue.trim().toLowerCase();

    if (!term || isSearchPage) return [];

    return products
      .filter((product) => {
        const text =
          `${product.name || ""} ${product.category || ""}`.toLowerCase();

        return text.includes(term);
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [products, searchValue, isSearchPage]);

  const close = () => {
    setMenuOpen(false);
    setResultsOpen(false);
    setAccountOpen(false);
  };

  // Close dropdowns when clicking outside the header.
  useEffect(() => {
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setResultsOpen(false);
        setAccountOpen(false);
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setResultsOpen(false);
        setAccountOpen(false);
        setMenuOpen(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      handlePointerDown
    );

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDown
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  // Close menus on browser back/forward navigation.
  useEffect(() => {
    function handlePopState() {
      setMenuOpen(false);
      setResultsOpen(false);
      setAccountOpen(false);
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener(
        "popstate",
        handlePopState
      );
    };
  }, []);

  function handleSearchChange(event) {
    const value = event.target.value.slice(
      0,
      MAX_SEARCH_LENGTH
    );

    if (isSearchPage) {
      const next = new URLSearchParams(location.search);

      if (value.trim()) {
        next.set("q", value);
      } else {
        next.delete("q");
      }

      next.delete("page");

      navigate(
        `/search${next.toString() ? `?${next}` : ""}`,
        { replace: true }
      );
    } else {
      setSearch(value);
      setResultsOpen(true);
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();

    const term = searchValue.trim();

    const next = isSearchPage
      ? new URLSearchParams(location.search)
      : new URLSearchParams();

    if (term) {
      next.set("q", term);
    } else {
      next.delete("q");
    }

    next.delete("page");

    close();

    navigate(
      `/search${next.toString() ? `?${next}` : ""}`
    );
  }

  async function handleLogout() {
    try {
      const success = await logout();

      if (success) {
        close();

        navigate("/", {
          replace: true,
          state: { resetBrowse: true },
        });
      }
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  function isTabActive(label, to) {
    if (label === "Home") {
      return Boolean(browseActive);
    }

    if (label === "Account") {
      return ACCOUNT_ROUTES.test(location.pathname);
    }

    if (label === "Cart") {
      return ["/cart", "/checkout"].includes(
        location.pathname
      );
    }

    return (
      location.pathname === to ||
      location.pathname.startsWith(`${to}/`)
    );
  }

  const accountLinks = (
    <>
      <Link
        to="/dashboard"
        onClick={close}
        className="block px-4 py-3 hover:bg-green-50"
      >
        Your dashboards
      </Link>

      <Link
        to="/profile"
        onClick={close}
        className="block px-4 py-3 hover:bg-green-50"
      >
        Profile settings
      </Link>

      <Link
        to="/orders"
        onClick={close}
        className="block px-4 py-3 hover:bg-green-50"
      >
        Your orders
      </Link>

      {isAdmin && (
        <Link
          to="/admin"
          onClick={close}
          className="block px-4 py-3 hover:bg-green-50"
        >
          Admin dashboard
        </Link>
      )}

      <button
        type="button"
        onClick={handleLogout}
        className="w-full border-t border-stone-100 px-4 py-3 text-left text-red-700 hover:bg-red-50"
      >
        Sign out
      </button>
    </>
  );

  const searchProps = {
    value: searchValue,
    onChange: handleSearchChange,
    onSubmit: handleSearchSubmit,
    onFocus: () => setResultsOpen(true),
    open: resultsOpen && !isSearchPage,
    results,
    onClose: () => {
      setSearch("");
      close();
    },
    fromBrowse: location.pathname + location.search,
  };

  const mobileTabs = [
    {
      name: "home",
      to: "/",
      label: "Home",
      count: 0,
    },
    {
      name: "message",
      to: "/messages",
      label: "Messages",
      count: unreadMessages,
    },
    {
      name: "cart",
      to: "/cart",
      label: "Cart",
      count: cartCount,
    },
    {
      name: "bell",
      to: "/notifications",
      label: "Alerts",
      count: unreadNotifications,
    },
    {
      name: "user",
      to: user ? "/dashboard" : "/login",
      label: "Account",
      count: 0,
    },
  ];

  return (
    <>
      <header
        ref={rootRef}
        className="nostra-header sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur"
      >
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="grid h-11 w-11 -ml-2 shrink-0 place-items-center rounded-xl text-stone-700 hover:bg-stone-100 md:hidden"
              aria-label={
                menuOpen
                  ? "Close navigation"
                  : "Open navigation"
              }
              aria-expanded={menuOpen}
              aria-controls="mobile-main-navigation"
              onClick={() => {
                setMenuOpen((previous) => !previous);
                setAccountOpen(false);
                setResultsOpen(false);
              }}
            >
              <Icon name={menuOpen ? "close" : "menu"} />
            </button>

            <Link
              to="/"
              state={{ resetBrowse: true }}
              onClick={close}
              className="flex shrink-0 items-center gap-1.5 text-2xl font-extrabold tracking-tight text-green-800"
            >
              <Icon name="leaf" className="h-7 w-7" />
              ABAROVIA
              <span className="sr-only">home</span>
            </Link>

            <SearchBox {...searchProps} />

            <div className="ml-auto hidden items-center gap-0.5 md:flex">
              <IconLink
                name="heart"
                to="/wishlist"
                label="Wishlist"
                count={wishlistCount}
                onClick={close}
              />

              <IconLink
                name="message"
                to="/messages"
                label="Messages"
                count={unreadMessages}
                onClick={close}
              />

              <IconLink
                name="bell"
                to="/notifications"
                label="Notifications"
                count={unreadNotifications}
                onClick={close}
              />

              <IconLink
                name="cart"
                to="/cart"
                label="Cart"
                count={cartCount}
                onClick={close}
              />

              <div className="relative ml-2">
                {user ? (
                  <>
                    <button
                      type="button"
                      aria-label="Account menu"
                      aria-expanded={accountOpen}
                      aria-haspopup="menu"
                      onClick={() =>
                        setAccountOpen((previous) => !previous)
                      }
                      className="h-10 w-10 rounded-full bg-green-800 font-bold text-white ring-4 ring-green-50"
                    >
                      {user.name?.[0]?.toUpperCase() || "U"}
                    </button>

                    {accountOpen && (
                      <div className="absolute right-0 top-full mt-3 w-60 overflow-hidden rounded-2xl border border-stone-200 bg-white text-sm shadow-xl">
                        <div className="border-b border-stone-100 px-4 py-3">
                          <p className="truncate font-semibold">
                            {user.name}
                          </p>

                          <p className="truncate text-xs text-stone-500">
                            {user.email}
                          </p>
                        </div>

                        {accountLinks}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    to="/login"
                    onClick={close}
                    className="rounded-xl bg-green-800 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <Link
              to="/sell"
              onClick={close}
              className="ml-auto rounded-full border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-800 md:hidden"
            >
              Sell
            </Link>
          </div>

          <SearchBox {...searchProps} mobile />

          {menuOpen && (
            <nav
              id="mobile-main-navigation"
              aria-label="Mobile navigation"
              className="mt-4 max-h-[60dvh] overflow-y-auto border-t border-stone-100 pt-3 md:hidden"
            >
              <div className="mb-4 grid grid-cols-2 gap-2">
                {[
                  ["/dashboard", "Your dashboards"],
                  ["/sell", "Sell products"],
                  [
                    "/logistics/register",
                    "Provide delivery",
                  ],
                  [
                    "/wishlist",
                    `Wishlist${
                      wishlistCount
                        ? ` (${wishlistCount})`
                        : ""
                    }`,
                  ],
                  ["/orders", "Your orders"],
                  ["/profile", "Profile settings"],
                ].map(([to, label]) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={close}
                    className="rounded-xl bg-stone-50 p-3 text-sm font-medium"
                  >
                    {label}
                  </Link>
                ))}
              </div>

              <p className="mb-2 px-2 text-xs font-bold uppercase tracking-widest text-stone-400">
                Browse categories
              </p>

              {categories.map((category) => (
                <Link
                  key={category.id || category.slug}
                  to={`/category/${category.slug}`}
                  onClick={close}
                  className="block border-b border-stone-100 px-2 py-3 text-sm"
                >
                  {category.name}
                </Link>
              ))}

              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={close}
                  className="block py-3 font-semibold text-green-800"
                >
                  Admin dashboard
                </Link>
              )}

              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-3 text-red-700"
                >
                  Sign out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={close}
                  className="block py-3 font-semibold text-green-800"
                >
                  Sign in / Create account
                </Link>
              )}
            </nav>
          )}
        </div>
      </header>

      <nav
        aria-label="Mobile quick navigation"
        className="mobile-dock fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur md:hidden"
        style={{
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {mobileTabs.map(({ name, to, label, count }) => {
            const active = isTabActive(label, to);

            const destination =
              label === "Home" && !browseActive
                ? resumeHref || "/"
                : to;

            const navigationState =
              label === "Home"
                ? browseActive || !resumeHref
                  ? { resetBrowse: true }
                  : {
                      resumeBrowse: true,
                      fromBrowse: resumeCollection,
                    }
                : undefined;

            return (
              <Link
                key={label}
                to={destination}
                state={navigationState}
                onClick={close}
                aria-current={active ? "page" : undefined}
                aria-label={getCountLabel(label, count)}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold ${
                  active
                    ? "bg-green-50/70 text-green-800"
                    : "text-stone-500"
                }`}
              >
                <span className="relative">
                  <Icon
                    name={name}
                    className="h-[22px] w-[22px]"
                  />
                  <Badge count={count} />
                </span>

                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
