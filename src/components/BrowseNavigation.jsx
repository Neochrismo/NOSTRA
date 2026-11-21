
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  Link,
  useLocation,
  useNavigationType,
} from "react-router-dom";

import { useCatalogue } from "../context/catalogue-context";
import { useBrowseReturn } from "../context/browse-context";
import { browseStore, shoppingHref } from "../lib/browse-state";

const RESTORE_TIMEOUT = 12000;
const RESTORE_TOLERANCE = 2;

const PRODUCT_ROUTE = /^\/products?(?:\/|$)/i;

const RETURN_ROUTES =
  /^\/(?:dashboard|profile|messages|notifications|cart|wishlist|orders|login|signup)(?:\/|$)/i;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function getCurrentHref(location) {
  return `${location.pathname}${location.search}${location.hash}`;
}

function getScrollSnapshot() {
  const rails = {};

  document.querySelectorAll("[data-scroll-key]").forEach((element) => {
    const key = element.getAttribute("data-scroll-key");

    if (key) {
      rails[key] = element.scrollLeft;
    }
  });

  const focusedLink = document.activeElement?.closest?.("a[href]");

  return {
    y: window.scrollY,
    rails,
    focus: focusedLink?.getAttribute("href") || null,
  };
}

function getBrowseRoute(pathname, href, categories) {
  if (PRODUCT_ROUTE.test(pathname)) {
    return null;
  }

  return shoppingHref(href, categories);
}

function getContentElement() {
  return document.querySelector("[data-route-content]") || document.body;
}

function isBrowseReady(content) {
  return Boolean(
    content.matches?.('[data-browse-ready="true"]') ||
      content.querySelector('[data-browse-ready="true"]')
  );
}

function getHashTarget(hash) {
  if (!hash || hash === "#") return null;

  try {
    return document.getElementById(
      decodeURIComponent(hash.slice(1))
    );
  } catch {
    return null;
  }
}

function getHeaderOffset() {
  return (
    document
      .querySelector(".nostra-header")
      ?.getBoundingClientRect().height || 0
  );
}

function restoreHorizontalRails(rails) {
  if (!rails) return;

  document.querySelectorAll("[data-scroll-key]").forEach((element) => {
    const key = element.getAttribute("data-scroll-key");

    if (!key || !Object.prototype.hasOwnProperty.call(rails, key)) {
      return;
    }

    const left = Number(rails[key]);

    if (Number.isFinite(left)) {
      element.scrollLeft = Math.max(0, left);
    }
  });
}

function getMaxScrollY() {
  const root = document.documentElement;
  const body = document.body;

  const height = Math.max(
    root.scrollHeight,
    body?.scrollHeight || 0
  );

  return Math.max(0, height - window.innerHeight);
}

function scrollImmediately(y) {
  window.scrollTo({
    top: Math.max(0, y),
    left: 0,
    behavior: "instant",
  });
}

function restoreFocus(content, href) {
  if (!href) return;

  const target = Array.from(
    content.querySelectorAll("a[href]")
  ).find((element) => element.getAttribute("href") === href);

  if (!target?.isConnected) return;

  target.focus({ preventScroll: true });
}

export default function BrowseNavigation() {
  const location = useLocation();
  const action = useNavigationType();
  const { categories } = useCatalogue();

  const current = useRef(null);
  const position = useRef(null);
  const restoring = useRef(false);
  const restoreTask = useRef(null);

  const href = getCurrentHref(location);

  // Disable native browser scroll restoration.
  useIsomorphicLayoutEffect(() => {
    const previous = window.history.scrollRestoration;

    window.history.scrollRestoration = "manual";

    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  // Update browsing history independently of scroll restoration.
  // Changes to categories will not restart the restoration effect.
  useIsomorphicLayoutEffect(() => {
    const browse = getBrowseRoute(
      location.pathname,
      href,
      categories
    );

    if (browse) {
      browseStore.setLast(browse);
    }
  }, [href, location.pathname, categories]);

  // Save scroll positions during scrolling and navigation.
  useIsomorphicLayoutEffect(() => {
    let frame = null;

    function save() {
      const entry = current.current;

      if (!entry || restoring.current) return;

      const snapshot = getScrollSnapshot();

      position.current = snapshot;

      browseStore.save(
        entry.key,
        entry.href,
        snapshot
      );
    }

    function scheduleSave() {
      if (restoring.current) return;

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      frame = requestAnimationFrame(() => {
        frame = null;
        save();
      });
    }

    function handleClick(event) {
      if (event.target?.closest?.("a[href]")) {
        save();
      }
    }

    window.addEventListener("scroll", scheduleSave, {
      passive: true,
      capture: true,
    });

    document.addEventListener("click", handleClick, true);
    window.addEventListener("pagehide", save);

    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      save();

      window.removeEventListener(
        "scroll",
        scheduleSave,
        true
      );

      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("pagehide", save);
    };
  }, []);

  // Scroll restoration is tied to navigation, not category updates.
  useIsomorphicLayoutEffect(() => {
    const previous = current.current;

    if (restoreTask.current) {
      restoreTask.current(false);
      restoreTask.current = null;
    }

    if (previous && !restoring.current) {
      const snapshot = position.current || getScrollSnapshot();

      browseStore.save(
        previous.key,
        previous.href,
        snapshot
      );
    }

    const entry = {
      key: location.key,
      href,
      pathname: location.pathname,
    };

    current.current = entry;

    // A catalogue route is identified by its readiness marker,
    // independently of asynchronous category updates.
    const browse = Boolean(
      document.querySelector("[data-browse-ready]")
    );

    const queryReplace =
      previous?.pathname === location.pathname &&
      action !== "POP" &&
      (action === "REPLACE" ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(
          document.activeElement?.tagName
        ));

    if (queryReplace) {
      position.current = getScrollSnapshot();
      restoring.current = false;
      return undefined;
    }

    const resumeBrowse = Boolean(location.state?.resumeBrowse);
    const resetBrowse = Boolean(location.state?.resetBrowse);

    const target = resetBrowse
      ? null
      : browseStore.read(
          location.key,
          href,
          resumeBrowse
        );

    const shouldRestore = Boolean(
      target && (action === "POP" || resumeBrowse)
    );

    const savedY = shouldRestore
      ? Math.max(0, Number(target.y) || 0)
      : 0;

    position.current = shouldRestore
      ? target
      : { y: 0, rails: {}, focus: null };

    restoring.current = true;

    let settled = false;
    let frame = null;
    let timeout = null;
    let observer = null;
    let resizeObserver = null;

    const content = getContentElement();

    function stop(capture = true) {
      if (settled) return;

      settled = true;
      restoring.current = false;

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      if (timeout !== null) {
        clearTimeout(timeout);
      }

      observer?.disconnect();
      resizeObserver?.disconnect();

      window.removeEventListener("wheel", cancelRestore);
      window.removeEventListener("touchstart", cancelRestore);
      window.removeEventListener("keydown", cancelRestore);
      window.removeEventListener("pointerdown", cancelRestore);

      if (capture && current.current === entry) {
        const snapshot = getScrollSnapshot();

        position.current = snapshot;

        browseStore.save(
          entry.key,
          entry.href,
          snapshot
        );
      }

      if (restoreTask.current === stop) {
        restoreTask.current = null;
      }
    }

    function cancelRestore() {
      stop(true);
    }

    function attemptRestore() {
      if (settled || current.current !== entry) return;

      const ready =
        !browse || isBrowseReady(content);

      if (!ready) return;

      const hashTarget = getHashTarget(location.hash);

      if (hashTarget && !shouldRestore) {
        const top =
          hashTarget.getBoundingClientRect().top +
          window.scrollY -
          getHeaderOffset() -
          16;

        scrollImmediately(top);
        stop(true);
        return;
      }

      const maxY = getMaxScrollY();

      if (
        shouldRestore &&
        maxY + RESTORE_TOLERANCE < savedY
      ) {
        return;
      }

      if (shouldRestore) {
        restoreHorizontalRails(target.rails);
      }

      scrollImmediately(savedY);

      if (shouldRestore && target.focus) {
        restoreFocus(content, target.focus);
      }

      stop(true);
    }

    function scheduleRestore() {
      if (settled) return;

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      frame = requestAnimationFrame(() => {
        frame = null;
        attemptRestore();
      });
    }

    observer = new MutationObserver(scheduleRestore);

    observer.observe(content, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-browse-ready",
        "style",
        "class",
      ],
    });

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(scheduleRestore);
      resizeObserver.observe(content);
      resizeObserver.observe(document.documentElement);
    }

    timeout = window.setTimeout(() => {
      if (settled) return;

      if (shouldRestore) {
        restoreHorizontalRails(target.rails);
      }

      scrollImmediately(
        Math.min(savedY, getMaxScrollY())
      );

      stop(true);
    }, RESTORE_TIMEOUT);

    window.addEventListener("wheel", cancelRestore, {
      passive: true,
    });

    window.addEventListener("touchstart", cancelRestore, {
      passive: true,
    });

    window.addEventListener("keydown", cancelRestore);

    window.addEventListener("pointerdown", cancelRestore, {
      passive: true,
    });

    restoreTask.current = stop;

    scheduleRestore();

    return () => {
      stop(false);
    };
  }, [
    location.key,
    location.pathname,
    location.search,
    location.hash,
    location.state,
    action,
    href,
  ]);

  return null;
}

export function ContinueBrowsing() {
  const { href, label, collection } = useBrowseReturn();
  const { pathname } = useLocation();

  if (
    !href ||
    href === "/" ||
    !RETURN_ROUTES.test(pathname)
  ) {
    return null;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-4">
      <Link
        to={href}
        state={{
          resumeBrowse: true,
          fromBrowse: collection,
        }}
        className="inline-flex max-w-full items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-900"
      >
        <span aria-hidden="true">←</span>

        <span className="truncate">
          Continue browsing {label}
        </span>
      </Link>
    </div>
  );
}

export function BackToBrowsing({ fallback = "/" }) {
  const location = useLocation();
  const { categories } = useCatalogue();
  const { collection } = useBrowseReturn();

  const target =
    shoppingHref(location.state?.fromBrowse, categories) ||
    collection ||
    fallback;

  return (
    <Link
      className="inline-block text-sm font-semibold text-green-800 mb-4"
      to={target}
      state={{ resumeBrowse: true }}
    >
      ← Back to browsing
    </Link>
  );
}
