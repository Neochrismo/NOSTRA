
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { mediaUrl } from "../lib/camera-api";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function getCaptureKey(capture) {
  return String(capture.id || capture.url);
}

function prefersReducedMotion() {
  return window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches ?? false;
}

function getSlides(track) {
  return Array.from(track.children).filter(
    (element) => element.hasAttribute("data-media-slide")
  );
}

function getSlideLeft(track, slide) {
  const trackRect = track.getBoundingClientRect();
  const slideRect = slide.getBoundingClientRect();

  return slideRect.left - trackRect.left + track.scrollLeft;
}

function getNearestSlide(track) {
  const slides = getSlides(track);

  if (!slides.length) return 0;

  let nearest = 0;
  let smallestDistance = Infinity;

  slides.forEach((slide, index) => {
    const left = getSlideLeft(track, slide);
    const distance = Math.abs(track.scrollLeft - left);

    if (distance < smallestDistance) {
      smallestDistance = distance;
      nearest = index;
    }
  });

  return nearest;
}

export default function ListingMedia({
  media = [],
  title = "Listing",
  thumbnails = false,
}) {
  const ready = Array.isArray(media)
    ? media.filter(
        (capture) =>
          capture &&
          (!capture.status || capture.status === "READY") &&
          capture.url
      )
    : [];

  if (!ready.length) {
    return (
      <p className="rounded-xl bg-stone-50 border p-5 text-stone-600">
        No completed live captures uploaded yet.
      </p>
    );
  }

  return (
    <CaptureCarousel
      captures={ready}
      title={title}
      thumbnails={thumbnails}
    />
  );
}

function CaptureCarousel({ captures, title, thumbnails }) {
  const trackRef = useRef(null);
  const thumbnailsRef = useRef(null);

  const scrollFrame = useRef(null);
  const activeIndexRef = useRef(0);
  const selectedKeyRef = useRef(null);
  const previousKeysRef = useRef([]);
  const navigatingRef = useRef(false);
  const navigationTimerRef = useRef(null);

  const [active, setActive] = useState(0);

  const captureKeys = captures.map(getCaptureKey);
  const captureSignature = JSON.stringify(captureKeys);

  const activeCapture = captures[active] || captures[0];

  const setActiveSlide = useCallback(
    (index) => {
      const next = Math.max(
        0,
        Math.min(index, captures.length - 1)
      );

      activeIndexRef.current = next;
      selectedKeyRef.current = getCaptureKey(captures[next]);

      setActive((previous) =>
        previous === next ? previous : next
      );
    },
    [captures]
  );

  const pauseOtherVideos = useCallback((activeIndex) => {
    const track = trackRef.current;

    if (!track) return;

    track.querySelectorAll("video[data-slide]").forEach((video) => {
      if (Number(video.dataset.slide) !== activeIndex) {
        video.pause();
      }
    });
  }, []);

  const scrollToSlide = useCallback(
    (index, behavior = "smooth") => {
      const track = trackRef.current;

      if (!track) return;

      const slides = getSlides(track);

      if (!slides.length) return;

      const next = Math.max(
        0,
        Math.min(index, slides.length - 1)
      );

      const slide = slides[next];
      const left = getSlideLeft(track, slide);

      track.scrollTo({
        left,
        behavior:
          prefersReducedMotion() || behavior === "instant"
            ? "instant"
            : "smooth",
      });
    },
    []
  );

  const goTo = useCallback(
    (index) => {
      const next = Math.max(
        0,
        Math.min(index, captures.length - 1)
      );

      // Stop playback as soon as navigation starts.
      pauseOtherVideos(next);

      navigatingRef.current = true;

      if (navigationTimerRef.current !== null) {
        clearTimeout(navigationTimerRef.current);
      }

      setActiveSlide(next);
      scrollToSlide(next);

      // Allow native scrolling to finish before accepting
      // a new active index from scroll events.
      navigationTimerRef.current = window.setTimeout(() => {
        navigatingRef.current = false;
        navigationTimerRef.current = null;

        const track = trackRef.current;

        if (track) {
          const actual = getNearestSlide(track);
          setActiveSlide(actual);
          pauseOtherVideos(actual);
        }
      }, prefersReducedMotion() ? 0 : 450);
    },
    [
      captures.length,
      pauseOtherVideos,
      scrollToSlide,
      setActiveSlide,
    ]
  );

  const updateSlide = useCallback(() => {
    if (navigatingRef.current) return;

    const track = trackRef.current;

    if (!track) return;

    const next = getNearestSlide(track);

    if (next !== activeIndexRef.current) {
      setActiveSlide(next);
      pauseOtherVideos(next);
    }
  }, [setActiveSlide, pauseOtherVideos]);

  const handleScroll = useCallback(() => {
    if (scrollFrame.current !== null) {
      cancelAnimationFrame(scrollFrame.current);
    }

    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      updateSlide();
    });
  }, [updateSlide]);

  // Preserve the selected capture when media are added,
  // removed, or reordered.
  useIsomorphicLayoutEffect(() => {
    const previousKeys = previousKeysRef.current;
    const selectedKey = selectedKeyRef.current;

    let nextIndex = 0;

    if (selectedKey) {
      const existingIndex = captureKeys.indexOf(selectedKey);

      if (existingIndex >= 0) {
        nextIndex = existingIndex;
      } else {
        nextIndex = Math.min(
          activeIndexRef.current,
          captures.length - 1
        );
      }
    }

    if (!previousKeys.length) {
      nextIndex = 0;
    }

    previousKeysRef.current = captureKeys;

    if (navigationTimerRef.current !== null) {
      clearTimeout(navigationTimerRef.current);
      navigationTimerRef.current = null;
    }

    navigatingRef.current = false;

    setActiveSlide(nextIndex);
    scrollToSlide(nextIndex, "instant");
    pauseOtherVideos(nextIndex);

    // The signature tracks actual capture identities.
  }, [captureSignature]);

  // Maintain alignment when the carousel changes width.
  useEffect(() => {
    const track = trackRef.current;

    if (!track || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    let frame = null;

    const observer = new ResizeObserver(() => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }

      frame = requestAnimationFrame(() => {
        frame = null;

        scrollToSlide(activeIndexRef.current, "instant");
      });
    });

    observer.observe(track);

    getSlides(track).forEach((slide) => {
      observer.observe(slide);
    });

    return () => {
      observer.disconnect();

      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [captureSignature, scrollToSlide]);

  // Stop all videos when the carousel unmounts.
  useEffect(() => {
    const track = trackRef.current;

    return () => {
      if (scrollFrame.current !== null) {
        cancelAnimationFrame(scrollFrame.current);
      }

      if (navigationTimerRef.current !== null) {
        clearTimeout(navigationTimerRef.current);
      }

      track?.querySelectorAll("video").forEach((video) => {
        video.pause();
      });
    };
  }, []);

  // Keep the selected thumbnail visible when possible.
  useEffect(() => {
    const container = thumbnailsRef.current;

    if (!container) return;

    const button = container.querySelector(
      `[data-thumbnail-index="${active}"]`
    );

    button?.scrollIntoView({
      behavior: "instant",
      block: "nearest",
      inline: "nearest",
    });
  }, [active]);

  const handleKeyDown = (event) => {
    if (event.target !== event.currentTarget) return;

    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        goTo(activeIndexRef.current + 1);
        break;

      case "ArrowLeft":
        event.preventDefault();
        goTo(activeIndexRef.current - 1);
        break;

      case "Home":
        event.preventDefault();
        goTo(0);
        break;

      case "End":
        event.preventDefault();
        goTo(captures.length - 1);
        break;

      default:
        break;
    }
  };

  const scrollKey = `media:${getCaptureKey(captures[0])}`;

  return (
    <section
      aria-label={`${title} photos and videos`}
      aria-roledescription="carousel"
      className={
        thumbnails
          ? "relative min-w-0"
          : "relative min-w-0 mb-5"
      }
    >
      <div className="relative">
        <div
          ref={trackRef}
          data-scroll-key={scrollKey}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          onPointerDown={() => {
            navigatingRef.current = false;

            if (navigationTimerRef.current !== null) {
              clearTimeout(navigationTimerRef.current);
              navigationTimerRef.current = null;
            }
          }}
          tabIndex={0}
          aria-label={`${title} media gallery. Use arrow keys to navigate.`}
          className="flex w-full overflow-x-auto snap-x snap-mandatory rounded-xl border border-stone-200 bg-stone-50 focus-visible:outline-2 focus-visible:outline-green-700"
          style={{
            scrollbarWidth: "none",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {captures.map((capture, index) => {
            const isImage = capture.mediaType === "IMAGE";

            return (
              <figure
                key={getCaptureKey(capture)}
                data-media-slide
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${captures.length}`}
                className="w-full min-w-0 shrink-0 snap-center snap-always"
              >
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-stone-100">
                  {isImage ? (
                    <img
                      src={mediaUrl(capture.url)}
                      alt={`${title} — live photo ${index + 1}`}
                      loading={index === 0 ? "eager" : "lazy"}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      data-slide={index}
                      src={mediaUrl(capture.url)}
                      controls
                      playsInline
                      preload="none"
                      aria-label={`${title} — live video ${index + 1}`}
                      className="h-full w-full object-cover bg-black"
                    />
                  )}
                </div>
              </figure>
            );
          })}
        </div>

        {captures.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo or video"
              disabled={active === 0}
              onClick={() => goTo(active - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm disabled:invisible hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>

            <span
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="pointer-events-none absolute right-3 top-3 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white"
            >
              {active + 1} / {captures.length}
            </span>

            <button
              type="button"
              aria-label="Next photo or video"
              disabled={active === captures.length - 1}
              onClick={() => goTo(active + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm disabled:invisible hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
          </>
        )}
      </div>

      {thumbnails && captures.length > 1 && (
        <div
          ref={thumbnailsRef}
          className="hidden lg:flex gap-1.5 overflow-x-auto pt-2"
          aria-label="Choose a photo or video"
        >
          {captures.map((capture, index) => (
            <button
              key={getCaptureKey(capture)}
              data-thumbnail-index={index}
              type="button"
              aria-label={`Show ${
                capture.mediaType === "IMAGE"
                  ? "photo"
                  : "video"
              } ${index + 1}`}
              aria-pressed={active === index}
              onClick={() => goTo(index)}
              className={
                "h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 " +
                (active === index
                  ? "border-green-700"
                  : "border-stone-200")
              }
            >
              {capture.mediaType === "IMAGE" ? (
                <img
                  src={mediaUrl(capture.url)}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-full w-full items-center justify-center bg-stone-900 text-white"
                >
                  ▶
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        Showing {activeCapture?.mediaType === "IMAGE" ? "photo" : "video"}{" "}
        {active + 1} of {captures.length}
      </span>
    </section>
  );
}
