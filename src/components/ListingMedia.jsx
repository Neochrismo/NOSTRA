import { useRef, useState } from 'react';
import { mediaUrl } from '../lib/camera-api';

export default function ListingMedia({ media = [], title, thumbnails = false }) {
  const ready = media.filter((capture) => (!capture.status || capture.status === 'READY') && capture.url);
  // Remount when the collection changes so the visible slide and counter stay together.
  return ready.length ? <CaptureCarousel key={ready.map((capture) => capture.id || capture.url).join('|')} captures={ready} title={title} thumbnails={thumbnails} /> : <p className="rounded-xl bg-stone-50 border p-5 text-stone-600">No completed live captures uploaded yet.</p>;
}

function CaptureCarousel({ captures, title, thumbnails }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  function goTo(index) {
    const element = track.current;
    if (!element) return;
    const next = Math.max(0, Math.min(index, captures.length - 1));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ left: next * element.clientWidth, behavior: reduceMotion ? 'instant' : 'smooth' });
  }
  function updateSlide() {
    const element = track.current;
    if (!element?.clientWidth) return;
    const next = Math.max(0, Math.min(Math.round(element.scrollLeft / element.clientWidth), captures.length - 1));
    setActive(next);
    element.querySelectorAll('video').forEach((video) => {
      if (Number(video.dataset.slide) !== next) video.pause();
    });
  }
  return <section aria-label={`${title} photos and videos`} aria-roledescription="carousel" className={thumbnails?"relative min-w-0":"relative min-w-0 mb-5"}>
    <div className="relative"><div data-scroll-key={'media:'+(captures[0].id||captures[0].url)} ref={track} onScroll={updateSlide} tabIndex={0}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          goTo(active + (event.key === 'ArrowRight' ? 1 : -1));
        }
      }}
      className="flex w-full overflow-x-auto snap-x snap-mandatory rounded-xl border border-stone-200 bg-stone-50 focus-visible:outline-2 focus-visible:outline-green-700"
      style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
      {captures.map((capture, index) => <figure key={capture.id || capture.url} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${captures.length}`} className="w-full min-w-0 shrink-0 snap-center snap-always">
        <div className="flex aspect-[4/3] w-full items-center justify-center bg-stone-100">
          {capture.mediaType === 'IMAGE'
            ? <img src={mediaUrl(capture.url)} alt={`${title} — live photo ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} draggable={false} className="h-full w-full object-cover" />
            : <video data-slide={index} src={mediaUrl(capture.url)} controls playsInline preload="none" aria-label={`${title} — live video ${index + 1}`} className="h-full w-full object-cover bg-black" />}
        </div>
      </figure>)}
    </div>
    {captures.length > 1 && <>
      <button type="button" aria-label="Previous photo or video" disabled={active === 0} onClick={() => goTo(active - 1)} className="absolute left-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm disabled:invisible hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 6-6 6 6 6" /></svg></button>
      <span role="status" aria-live="polite" aria-atomic="true" aria-label={`Capture ${active + 1} of ${captures.length}`} className="pointer-events-none absolute right-3 top-3 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white">{active + 1} / {captures.length}</span>
      <button type="button" aria-label="Next photo or video" disabled={active === captures.length - 1} onClick={() => goTo(active + 1)} className="absolute right-2 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm disabled:invisible hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg></button>
    </>}
    </div>
    {thumbnails && captures.length > 1 && <div className="hidden lg:flex gap-1.5 overflow-x-auto pt-2" aria-label="Choose a photo or video">{captures.map((capture,index)=><button key={capture.id||capture.url} type="button" aria-label={`Show ${capture.mediaType==='IMAGE'?'photo':'video'} ${index+1}`} aria-pressed={active===index} onClick={()=>goTo(index)} className={'h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 '+(active===index?'border-green-700':'border-stone-200')}>
      {capture.mediaType==='IMAGE'?<img src={mediaUrl(capture.url)} alt="" loading="lazy" className="h-full w-full object-cover"/>:<span aria-hidden="true" className="flex h-full w-full items-center justify-center bg-stone-900 text-white">▶</span>}
    </button>)}</div>}
  </section>;
}
