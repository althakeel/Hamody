'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SafeNextImage from '@/components/SafeNextImage';
import { getLocalizedCategorySliderSideImage } from '@/lib/categorySliderCopy';

const AUTOPLAY_MS = 4500;

const CARD_COPY = {
  'camping-collection': {
    en: 'Camping Furniture',
    imageClass: 'absolute inset-0 h-full w-full object-contain object-center',
  },
  coffee: {
    en: 'Coffee Makers',
    imageClass: 'absolute inset-0 h-full w-full object-contain object-center',
  },
  'new-arrivals': {
    en: 'New Arrivals',
    imageClass: 'absolute inset-0 h-full w-full object-contain object-center',
  },
  'special-offers': {
    en: 'Special Offers',
    imageClass: 'absolute inset-0 h-full w-full object-contain object-center',
  },
};

const CARD_HREFS = {
  'camping-collection': '/category/camping-furniture',
  coffee: '/category/coffee-makers-machines',
  'new-arrivals': '/new-arrivals',
  'special-offers': '/offers',
};

function collectionHref(section) {
  const viewAllHref = String(section?.viewAllHref || '').trim();
  if (viewAllHref) return viewAllHref;
  const mapped = CARD_HREFS[String(section?.slug || '').trim()];
  if (mapped) return mapped;
  const sideImageHref = String(section?.sideImageHref || '').trim();
  if (sideImageHref) return sideImageHref;
  return '/categories';
}

function collectionCopy(section) {
  const mapped = CARD_COPY[String(section?.slug || '').trim()];
  if (mapped) {
    return {
      titleEn: mapped.en,
      imageClass: mapped.imageClass,
    };
  }

  return {
    titleEn: String(section?.title || section?.category || '').trim(),
    imageClass: 'absolute inset-0 h-full w-full object-cover object-center',
  };
}

function wrappedOffset(index, activeIndex, count) {
  let offset = index - activeIndex;
  if (offset > count / 2) offset -= count;
  if (offset < -count / 2) offset += count;
  return offset;
}

function CollectionCard({ section, discoverLabel, isActive, onInactiveSelect }) {
  const copy = collectionCopy(section);
  const href = collectionHref(section);
  const image = getLocalizedCategorySliderSideImage(section, 'en');
  const external = /^https?:\/\//i.test(href);
  const cardClass =
    'group flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_18px_40px_-22px_rgba(60,45,30,0.45)]';

  const handleClick = (event) => {
    if (!isActive) {
      event.preventDefault();
      onInactiveSelect?.();
    }
  };

  const body = (
    <>
      <div className="relative aspect-square overflow-hidden bg-[#E7DCCB]">
        {image ? (
          <SafeNextImage
            src={image}
            alt={copy.titleEn}
            className={`${copy.imageClass} transition duration-[1200ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
              isActive ? 'md:group-hover:scale-[1.04]' : ''
            }`}
            sizes="(max-width: 767px) 68vw, 320px"
          />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col items-center px-3 py-5 text-center text-[#1C3A2A] sm:px-4 sm:py-6">
        <p
          className="text-[15px] font-semibold text-[#1C3A2A] sm:text-base"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          {copy.titleEn}
        </p>
        <span className="mt-3 text-[12px] tracking-wide text-[#6B6258]">
          {discoverLabel}
        </span>
      </div>
    </>
  );

  if (external) {
    return (
      <a href={href} className={cardClass} onClick={handleClick} tabIndex={isActive ? 0 : -1}>
        {body}
      </a>
    );
  }

  return (
    <Link href={href} className={cardClass} onClick={handleClick} tabIndex={isActive ? 0 : -1}>
      {body}
    </Link>
  );
}

export default function HeritageCollectionsSection({ sections = [] }) {
  const cards = (Array.isArray(sections) ? sections : []).filter(
    (section) => String(section?.sectionType || '').toLowerCase() !== 'banner',
  );
  const count = cards.length;
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const touchStartX = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const [stageHeight, setStageHeight] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const go = useCallback(
    (nextIndex) => {
      if (count < 1) return;
      setActiveIndex(((nextIndex % count) + count) % count);
    },
    [count],
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const measure = () => {
      const slide = stage.querySelector('[data-cf-slide]');
      if (slide) setStageHeight(slide.offsetHeight);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(stage);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [count, activeIndex]);

  useEffect(() => {
    if (count < 2 || reduceMotion || held || !visible || document.hidden) {
      setPlaying(false);
      return undefined;
    }
    setPlaying(true);
    const timer = window.setTimeout(() => go(activeIndex + 1), AUTOPLAY_MS);
    const onVisibility = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeIndex, count, go, held, reduceMotion, visible]);

  if (!count) return null;

  const discoverLabel = 'Discover →';
  const showControls = count > 1;

  return (
    <section
      ref={rootRef}
      lang="en"
      dir="ltr"
      className="relative w-full overflow-hidden bg-[#F3EBDD]"
      style={{
        backgroundImage:
          'radial-gradient(rgba(120, 96, 64, 0.05) 0.6px, transparent 0.6px), radial-gradient(rgba(255,255,255,0.35) 0.8px, transparent 0.8px)',
        backgroundSize: '7px 7px, 11px 11px',
        backgroundPosition: '0 0, 3px 4px',
      }}
    >
      <div className="mx-auto w-full max-w-[1180px] px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8A8176]">
            Collections
          </p>
          <h2
            className="mt-3 text-[28px] font-semibold leading-tight text-[#1C3A2A] sm:text-[36px]"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
          >
            Choose Your Adventure
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#6B6258] sm:text-[15px]">
            Camping gear, coffee for the dunes and the latest arrivals, curated for life outdoors in the Emirates.
          </p>
        </div>

        <div
          className={`hm-cf relative mt-8 sm:mt-10 ${playing ? 'is-playing' : ''}`}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onTouchStart={(event) => {
            setHeld(true);
            touchStartX.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const startX = touchStartX.current;
            touchStartX.current = null;
            setHeld(false);
            if (startX == null) return;
            const dx = (event.changedTouches[0]?.clientX ?? startX) - startX;
            if (Math.abs(dx) > 40) go(activeIndex + (dx < 0 ? 1 : -1));
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              go(activeIndex + 1);
            }
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              go(activeIndex - 1);
            }
          }}
        >
          <div
            ref={stageRef}
            className="hm-cf__stage relative overflow-hidden"
            style={{ height: stageHeight || undefined }}
          >
            {cards.map((section, index) => {
              const offset = wrappedOffset(index, activeIndex, count);
              const hidden = Math.abs(offset) > 1;
              const isActive = offset === 0;
              return (
                <div
                  key={section._id || section.id || section.slug || index}
                  data-cf-slide=""
                  className={`hm-cf__slide ${isActive ? 'is-active' : ''}`}
                  data-hidden={hidden ? 'true' : 'false'}
                  style={{ '--o': offset, '--a': Math.abs(offset) }}
                  aria-hidden={hidden}
                >
                  <CollectionCard
                    section={section}
                    discoverLabel={discoverLabel}
                    isActive={isActive}
                    onInactiveSelect={() => go(index)}
                  />
                </div>
              );
            })}
          </div>

          {showControls ? (
            <>
              <button
                type="button"
                className="hm-cf__arrow hm-cf__arrow--prev"
                aria-label="Previous collection"
                onClick={() => go(activeIndex - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="hm-cf__arrow hm-cf__arrow--next"
                aria-label="Next collection"
                onClick={() => go(activeIndex + 1)}
              >
                <ChevronRight size={18} />
              </button>
              <div className="hm-cf__bars">
                {cards.map((section, index) => (
                  <button
                    key={`cf-bar-${section._id || section.slug || index}`}
                    type="button"
                    className={`hm-cf__bar ${index === activeIndex ? 'is-active' : ''}`}
                    aria-label={`Show ${collectionCopy(section).titleEn}`}
                    aria-current={index === activeIndex ? 'true' : 'false'}
                    onClick={() => go(index)}
                  >
                    <span />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function HeritageCollectionsSkeleton() {
  return (
    <section className="w-full bg-[#F3EBDD]" aria-hidden="true">
      <div className="mx-auto w-full max-w-[1180px] px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <div className="h-3 w-24 animate-pulse rounded bg-[#E4D8C6]" />
          <div className="h-8 w-52 animate-pulse rounded bg-[#E4D8C6]" />
          <div className="h-7 w-64 animate-pulse rounded bg-[#E4D8C6]" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#EADFCF]" />
        </div>
        <div className="relative mx-auto mt-8 h-[340px] max-w-[720px] sm:h-[400px]">
          <div className="absolute left-1/2 top-0 w-[min(68vw,280px)] -translate-x-1/2 overflow-hidden rounded-2xl bg-white md:w-[320px]">
            <div className="aspect-square animate-pulse bg-[#E7DCCB]" />
            <div className="space-y-2 px-4 py-5">
              <div className="mx-auto h-4 w-28 animate-pulse rounded bg-[#EFE6D8]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
