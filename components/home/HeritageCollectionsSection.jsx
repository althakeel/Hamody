'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import SafeNextImage from '@/components/SafeNextImage';
import { HOME_SECTION_CLASS, HOME_SECTION_INNER_CLASS } from '@/lib/storefrontCarousel';
import { getLocalizedCategorySliderSideImage } from '@/lib/categorySliderCopy';
import { toPublicCategoryPath } from '@/lib/categorySlug';
import { decodeHtmlEntities } from '@/lib/displayText';
import { readableUploadUrl } from '@/lib/readableUploadUrl';

const MOVE_PX_PER_SEC = 42;

function collectionHref(section) {
  const viewAllHref = String(section?.viewAllHref || '').trim();
  if (viewAllHref) return viewAllHref;
  const sideImageHref = String(section?.sideImageHref || '').trim();
  if (sideImageHref) return sideImageHref;
  const slug = String(section?.slug || '').trim();
  if (slug) return toPublicCategoryPath(slug);
  return '/categories';
}

function collectionCopy(section) {
  return {
    titleEn: decodeHtmlEntities(String(section?.title || section?.category || '').trim()),
  };
}

function isHiddenCollectionSlug(slug) {
  return /christmas|chrismas|xmas/i.test(String(slug || ''));
}

function extraCollectionCards(categories) {
  return (Array.isArray(categories) ? categories : [])
    .filter((category) => {
      const slug = String(category?.slug || '').trim();
      const image = String(category?.image || '').trim();
      if (!slug || !image || category?.parentId) return false;
      if (isHiddenCollectionSlug(slug) || isHiddenCollectionSlug(category?.name)) return false;
      return true;
    })
    .sort(
      (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)
        || String(a.name || '').localeCompare(String(b.name || '')),
    )
    .map((category) => ({
      _id: category._id,
      slug: category.slug,
      title: decodeHtmlEntities(String(category.name || '').trim()),
      sideImage: readableUploadUrl(category.image),
      viewAllHref: toPublicCategoryPath(category.slug),
      sectionType: 'collection',
    }));
}

function CollectionCard({ section, discoverLabel }) {
  const copy = collectionCopy(section);
  const href = collectionHref(section);
  const image = getLocalizedCategorySliderSideImage(section, 'en');
  const external = /^https?:\/\//i.test(href);
  const cardClass = 'hm-col__card group flex min-w-0 flex-col items-center bg-transparent';

  const body = (
    <>
      <div className="hm-arch-frame w-full">
        <div className="hm-arch relative w-full overflow-hidden bg-white">
          {image ? (
            <SafeNextImage
              src={image}
              alt={copy.titleEn}
              fill
              className="hm-arch__cover object-contain transition duration-[1200ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] md:group-hover:scale-[1.04]"
              sizes="(max-width: 767px) 62vw, 280px"
            />
          ) : null}
        </div>
      </div>
      <div className="flex w-full flex-col items-center px-2 pt-4 text-center text-[#1C3A2A] sm:pt-5">
        <p
          className="text-[15px] font-semibold text-[#1C3A2A] sm:text-base"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          {copy.titleEn}
        </p>
        <span className="mt-2 text-[12px] tracking-wide text-[#6B6258]">
          {discoverLabel}
        </span>
      </div>
    </>
  );

  if (external) {
    return (
      <a href={href} className={cardClass}>
        {body}
      </a>
    );
  }

  return (
    <Link href={href} className={cardClass}>
      {body}
    </Link>
  );
}

export default function HeritageCollectionsSection() {
  const [storeCollections, setStoreCollections] = useState([]);
  const cards = useMemo(
    () => extraCollectionCards(storeCollections),
    [storeCollections],
  );
  const count = cards.length;
  const loopCards = useMemo(
    () => (count > 1 ? [...cards, ...cards] : cards),
    [cards, count],
  );
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const offsetRef = useRef(0);
  const halfWidthRef = useRef(0);
  const cardStepRef = useRef(280);
  const rafRef = useRef(0);
  const lastTsRef = useRef(0);
  const touchStartX = useRef(null);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const applyOffset = useCallback((next) => {
    const half = halfWidthRef.current;
    let offset = next;
    if (half > 0) {
      offset %= half;
      if (offset < 0) offset += half;
    }
    offsetRef.current = offset;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-offset}px, 0, 0)`;
    }
  }, []);

  const measure = useCallback(() => {
    const track = trackRef.current;
    const first = track?.querySelector('.hm-col__card');
    if (!track || !first) return;
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;
    cardStepRef.current = first.getBoundingClientRect().width + gap;
    halfWidthRef.current = count > 1 ? track.scrollWidth / 2 : 0;
    applyOffset(offsetRef.current);
  }, [applyOffset, count]);

  const nudge = useCallback((direction) => {
    applyOffset(offsetRef.current + direction * cardStepRef.current);
  }, [applyOffset]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/categories', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setStoreCollections(Array.isArray(data.categories) ? data.categories : []);
      })
      .catch(() => {
        if (!cancelled) setStoreCollections([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    measure();
    const track = trackRef.current;
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (track) observer?.observe(track);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [count, measure]);

  useEffect(() => {
    if (count < 2 || reduceMotion || held || !visible || document.hidden) {
      lastTsRef.current = 0;
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      return undefined;
    }

    const tick = (ts) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const delta = Math.min(48, ts - lastTsRef.current);
      lastTsRef.current = ts;
      applyOffset(offsetRef.current + (MOVE_PX_PER_SEC * delta) / 1000);
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    const onVisibility = () => {
      if (document.hidden) {
        lastTsRef.current = 0;
        if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      lastTsRef.current = 0;
    };
  }, [applyOffset, count, held, reduceMotion, visible]);

  if (!count) return null;

  const discoverLabel = 'Discover →';
  const showControls = count > 1;

  return (
    <section
      ref={rootRef}
      lang="en"
      dir="ltr"
      className={`${HOME_SECTION_CLASS} hm-col`}
      aria-label="Choose Your Adventure"
    >
      <div className={`${HOME_SECTION_INNER_CLASS} hm-col__inner`}>
        <div className="hm-col__head">
          <div>
            <p className="hm-col__kicker">Collections</p>
            <h2 className="hm-col__title">Choose Your Adventure</h2>
          </div>
          {showControls ? (
            <div className="hm-col__pager">
              <button
                type="button"
                aria-label="Previous collection"
                onClick={() => nudge(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next collection"
                onClick={() => nudge(1)}
              >
                ›
              </button>
            </div>
          ) : null}
        </div>

        <div
          ref={viewportRef}
          className="hm-col__viewport"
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
            if (Math.abs(dx) > 40) nudge(dx < 0 ? 1 : -1);
          }}
        >
          <div ref={trackRef} className="hm-col__track">
            {loopCards.map((section, index) => (
              <CollectionCard
                key={`${section._id || section.slug || 'collection'}-${index}`}
                section={section}
                discoverLabel={discoverLabel}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeritageCollectionsSkeleton() {
  return (
    <section className={`${HOME_SECTION_CLASS} hm-col`} aria-hidden="true">
      <div className={`${HOME_SECTION_INNER_CLASS} hm-col__inner`}>
        <div className="hm-col__head">
          <div>
            <div className="h-3 w-24 animate-pulse rounded bg-[#E4D8C6]" />
            <div className="mt-3 h-8 w-64 animate-pulse rounded bg-[#E4D8C6]" />
          </div>
        </div>
        <div className="hm-col__viewport">
          <div className="hm-col__track">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="hm-col__card">
                <div className="hm-arch-frame">
                  <div className="hm-arch animate-pulse bg-white" />
                </div>
                <div className="mt-4 space-y-2">
                  <div className="mx-auto h-4 w-28 animate-pulse rounded bg-[#EFE6D8]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
