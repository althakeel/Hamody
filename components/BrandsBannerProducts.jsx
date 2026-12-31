'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import {
  HOME_SECTION_CAROUSEL_INNER_CLASS,
  HOME_SECTION_CLASS,
  HOME_SECTION_HEADING_CLASS,
  getCarouselProductCardClass,
} from '@/lib/storefrontCarousel';
import { clampFeaturedColumns } from '@/lib/featuredProductLimit';

const GLIDE_MS = 760;
const DRAG_THRESHOLD = 8;

function easeInOutCubic(progress) {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clampScrollLeft(track, value) {
  const max = Math.max(0, track.scrollWidth - track.clientWidth);
  const rtl = getComputedStyle(track).direction === 'rtl';
  return rtl ? Math.min(0, Math.max(-max, value)) : Math.max(0, Math.min(max, value));
}

function ArrowButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center border border-[#D9CDBF] bg-white text-[#1C1714] transition hover:border-[#1C1714] disabled:cursor-default disabled:opacity-35"
    >
      {children}
    </button>
  );
}

export default function BrandsBannerProducts({
  products = [],
  productIds = [],
  title = '',
  titleAr = '',
  columns = 6,
  viewAllHref = '/shop',
}) {
  const { isArabic, t } = useStorefrontI18n();
  const heading = isArabic
    ? (String(titleAr || '').trim() || 'أفضل الاختيارات')
    : (String(title || '').trim() || 'Best Picks!');
  const columnCount = clampFeaturedColumns(columns, 6);
  const [loadedProducts, setLoadedProducts] = useState(Array.isArray(products) ? products : []);
  const visible = loadedProducts;
  const trackRef = useRef(null);
  const glideRafRef = useRef(0);
  const dragRef = useRef({
    pointerId: null,
    startX: 0,
    startY: 0,
    startScroll: 0,
    dragging: false,
    moved: false,
  });
  const suppressClickRef = useRef(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(visible.length > columnCount);
  const cardClassName = getCarouselProductCardClass(columnCount);
  const href = String(viewAllHref || '').trim() || '/shop';
  const remainingIdsKey = (Array.isArray(productIds) ? productIds : [])
    .map((id) => String(id || '').trim())
    .filter(Boolean)
    .join(',');

  useEffect(() => {
    const next = Array.isArray(products) ? products : [];
    setLoadedProducts((current) => (current.length > next.length ? current : next));
  }, [products]);

  useEffect(() => {
    const ids = remainingIdsKey ? remainingIdsKey.split(',') : [];
    if (ids.length <= (Array.isArray(products) ? products.length : 0)) return undefined;

    let cancelled = false;
    const start = () => {
      fetch('/api/products/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productIds: ids }),
      })
        .then((response) => (response.ok ? response.json() : { products: [] }))
        .then((data) => {
          if (cancelled) return;
          const incoming = Array.isArray(data?.products) ? data.products : [];
          if (incoming.length) setLoadedProducts(incoming);
        })
        .catch(() => {});
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(start, { timeout: 1800 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timer = window.setTimeout(start, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [products, remainingIdsKey]);

  const updateArrowState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const offset = Math.abs(track.scrollLeft);
    setCanScrollPrev(offset > 4);
    setCanScrollNext(offset < maxScroll - 4);
  }, []);

  const stopGlide = useCallback(() => {
    if (glideRafRef.current) {
      cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = 0;
    }
    const track = trackRef.current;
    if (track) {
      track.style.scrollSnapType = '';
      track.style.scrollBehavior = '';
    }
  }, []);

  const glideBy = useCallback((delta) => {
    const track = trackRef.current;
    if (!track) return;
    stopGlide();
    const from = track.scrollLeft;
    const to = clampScrollLeft(track, from + delta);
    if (Math.abs(to - from) < 1) {
      updateArrowState();
      return;
    }
    if (prefersReducedMotion()) {
      track.scrollLeft = to;
      updateArrowState();
      return;
    }
    track.style.scrollSnapType = 'none';
    track.style.scrollBehavior = 'auto';
    let startedAt = null;
    const step = (timestamp) => {
      if (startedAt === null) startedAt = timestamp;
      const progress = Math.min(1, (timestamp - startedAt) / GLIDE_MS);
      track.scrollLeft = from + (to - from) * easeInOutCubic(progress);
      if (progress < 1) {
        glideRafRef.current = requestAnimationFrame(step);
        return;
      }
      glideRafRef.current = 0;
      track.style.scrollSnapType = '';
      track.style.scrollBehavior = '';
      updateArrowState();
    };
    glideRafRef.current = requestAnimationFrame(step);
  }, [stopGlide, updateArrowState]);

  const getStep = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 280;
    const card = track.firstElementChild;
    const styles = window.getComputedStyle(track);
    const gap = parseFloat(styles.columnGap || styles.gap || '12') || 12;
    return (card?.getBoundingClientRect().width || track.clientWidth / 2) + gap;
  }, []);

  const snapToNearest = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const step = getStep();
    if (step <= 0) return;
    const rtl = getComputedStyle(track).direction === 'rtl';
    const offset = Math.abs(track.scrollLeft);
    const index = Math.round(offset / step);
    const target = clampScrollLeft(track, (rtl ? -1 : 1) * index * step);
    glideBy(target - track.scrollLeft);
  }, [getStep, glideBy]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    updateArrowState();
    track.addEventListener('scroll', updateArrowState, { passive: true });
    window.addEventListener('resize', updateArrowState);
    return () => {
      track.removeEventListener('scroll', updateArrowState);
      window.removeEventListener('resize', updateArrowState);
      stopGlide();
    };
  }, [stopGlide, updateArrowState, visible.length, columnCount]);

  const scrollByCard = (direction) => {
    if (glideRafRef.current) return;
    const track = trackRef.current;
    if (!track) return;
    const rtl = getComputedStyle(track).direction === 'rtl';
    glideBy(direction * getStep() * (rtl ? -1 : 1));
  };

  const handlePointerDown = (event) => {
    if (event.pointerType === 'touch') return;
    if (event.button !== 0) return;
    if (event.target.closest('button, input, select, textarea')) return;
    const track = trackRef.current;
    if (!track) return;
    stopGlide();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: track.scrollLeft,
      dragging: false,
      moved: false,
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    const track = trackRef.current;
    if (!track || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.pointerId = null;
        return;
      }
      drag.dragging = true;
      track.style.scrollSnapType = 'none';
      track.style.scrollBehavior = 'auto';
      track.setPointerCapture?.(event.pointerId);
    }
    drag.moved = true;
    event.preventDefault();
    track.scrollLeft = clampScrollLeft(track, drag.startScroll - dx);
  };

  const endDrag = (event) => {
    const drag = dragRef.current;
    const track = trackRef.current;
    if (!track || drag.pointerId !== event.pointerId) return;
    if (drag.dragging) {
      try {
        track.releasePointerCapture?.(event.pointerId);
      } catch {
        // Pointer may already be released.
      }
      if (drag.moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        snapToNearest();
      } else {
        track.style.scrollSnapType = '';
        track.style.scrollBehavior = '';
      }
    }
    dragRef.current = {
      pointerId: null,
      startX: 0,
      startY: 0,
      startScroll: 0,
      dragging: false,
      moved: false,
    };
  };

  const handleClickCapture = (event) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  if (!visible.length) return null;

  const PrevIcon = isArabic ? ChevronRight : ChevronLeft;
  const NextIcon = isArabic ? ChevronLeft : ChevronRight;

  return (
    <section className={HOME_SECTION_CLASS}>
      <div className={HOME_SECTION_CAROUSEL_INNER_CLASS}>
        <div className="mb-4 flex items-end justify-between gap-3 sm:mb-5">
          {String(heading || '').trim() ? (
            <h2 className={`${HOME_SECTION_HEADING_CLASS} !mt-0`}>{heading}</h2>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 items-center gap-4 sm:gap-6">
            <Link
              href={href}
              className="inline-flex h-8 items-center text-[11px] font-medium uppercase tracking-[0.08em] text-[#1C1714] transition hover:opacity-70"
            >
              {t('product.viewAllLink')}
            </Link>
            <div className="flex items-center gap-1.5">
              <ArrowButton
                label={isArabic ? 'السابق' : 'Previous products'}
                disabled={!canScrollPrev}
                onClick={() => scrollByCard(-1)}
              >
                <PrevIcon size={14} strokeWidth={1.6} />
              </ArrowButton>
              <ArrowButton
                label={isArabic ? 'التالي' : 'Next products'}
                disabled={!canScrollNext}
                onClick={() => scrollByCard(1)}
              >
                <NextIcon size={14} strokeWidth={1.6} />
              </ArrowButton>
            </div>
          </div>
        </div>
        <div
          ref={trackRef}
          dir={isArabic ? 'rtl' : 'ltr'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={handleClickCapture}
          className="flex w-full min-w-0 cursor-grab items-stretch gap-3 overflow-x-auto pb-1 scrollbar-hide snap-x snap-proximity select-none active:cursor-grabbing"
        >
          {visible.map((product, index) => (
            <ProductCard
              key={product._id || product.id || index}
              product={product}
              className={cardClassName}
              priorityImages={false}
              deferImages={index >= columnCount}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
