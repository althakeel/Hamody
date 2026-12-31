'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { fetchStorefrontJson } from '@/lib/storefrontPublicFetch';

const LOGO_SIZE = 96;
const LOGO_GAP = 24;
const LOGO_PAD = 14;
const PHONE_LOGO_SIZE = 64;
const PHONE_LOGO_GAP = 14;
const PHONE_LOGO_PAD = 10;
const LOOP_SPEED_PX_PER_SEC = 42;

function brandMetrics(phone) {
  return phone
    ? { size: PHONE_LOGO_SIZE, gap: PHONE_LOGO_GAP, pad: PHONE_LOGO_PAD }
    : { size: LOGO_SIZE, gap: LOGO_GAP, pad: LOGO_PAD };
}

function sharpLogoSrc(src) {
  const value = String(src || '').trim();
  if (!value.includes('/api/media/')) return value;
  return `${value}${value.includes('?') ? '&' : '?'}logo=3`;
}

function BrandLogo({ src, onEmpty }) {
  return (
    <span
      className="hamody-brand-logo flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E2E7E8] bg-white"
    >
      <img
        src={sharpLogoSrc(src)}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain object-center"
        onError={() => onEmpty?.()}
      />
    </span>
  );
}

export default function CategoryInterestSection({ initialBrands = [] }) {
  const { t, language, isArabic } = useStorefrontI18n();
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const offsetRef = useRef(0);
  const seededBrands = Array.isArray(initialBrands) ? initialBrands : [];
  const [brands, setBrands] = useState(seededBrands);
  const [ready, setReady] = useState(seededBrands.length > 0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [phoneLogos, setPhoneLogos] = useState(false);
  const [emptyIds, setEmptyIds] = useState([]);
  const { size: logoSize, gap: logoGap } = brandMetrics(phoneLogos);

  useEffect(() => {
    if (seededBrands.length) return undefined;
    let active = true;
    fetchStorefrontJson('/api/public/brands', { cache: 'default', ttlMs: 180_000 })
      .then((data) => {
        if (!active) return;
        setBrands(Array.isArray(data?.brands) ? data.brands : []);
      })
      .catch(() => {
        if (active) setBrands([]);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [seededBrands.length]);

  const cards = useMemo(() => {
    return brands.flatMap((brand) => {
      const image = String(brand?.image || '').trim();
      const href = String(brand?.path || '').trim();
      const title = String(language === 'ar' ? brand?.nameAr || brand?.name : brand?.name || '').trim();
      if (!image || !href || !title) return [];
      return [{
        id: String(brand.id || brand.slug || title),
        href,
        title,
        image,
      }];
    });
  }, [brands, language]);

  const visibleCards = useMemo(
    () => cards.filter((card) => !emptyIds.includes(card.id)),
    [cards, emptyIds],
  );

  useLayoutEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const updatePhone = () => setPhoneLogos(media.matches);
    updatePhone();
    media.addEventListener('change', updatePhone);
    return () => media.removeEventListener('change', updatePhone);
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const update = () => setViewportWidth(viewport.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [ready, visibleCards.length]);

  const sequence = useMemo(() => {
    if (!visibleCards.length) return [];
    const slot = logoSize + logoGap;
    const repeats = Math.max(1, Math.ceil(Math.max(viewportWidth, slot) / (visibleCards.length * slot)));
    return Array.from({ length: repeats }, () => visibleCards).flat();
  }, [visibleCards, viewportWidth, logoSize, logoGap]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !ready || sequence.length === 0) return undefined;

    let frameId = 0;
    let lastTime = performance.now();
    offsetRef.current = 0;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now) => {
      const copy = track.children[0];
      const loopWidth = copy ? copy.getBoundingClientRect().width : 0;
      const delta = Math.min(64, now - lastTime) / 1000;
      lastTime = now;

      if (loopWidth > 8 && !reduceMotion) {
        offsetRef.current = (offsetRef.current + LOOP_SPEED_PX_PER_SEC * delta) % loopWidth;
        const x = isArabic ? offsetRef.current : -offsetRef.current;
        track.style.transform = `translate3d(${x}px, 0, 0)`;
      }

      if (!reduceMotion) frameId = window.requestAnimationFrame(tick);
    };

    if (reduceMotion) {
      track.style.transform = 'translate3d(0, 0, 0)';
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
    return () => window.cancelAnimationFrame(frameId);
  }, [ready, sequence, isArabic]);

  if (ready && visibleCards.length === 0 && emptyIds.length >= cards.length) return null;

  return (
    <section className="w-full min-w-0 overflow-x-clip" aria-label={t('topBrands.title')}>
      <div className="hamody-brand-carousel min-w-0">
        <div ref={viewportRef} className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 start-0 z-10 w-12 bg-gradient-to-r from-[#F7F1E6] to-transparent rtl:bg-gradient-to-l sm:w-16" />
          <div className="pointer-events-none absolute inset-y-0 end-0 z-10 w-12 bg-gradient-to-l from-[#F7F1E6] to-transparent rtl:bg-gradient-to-r sm:w-16" />
          <div
            ref={trackRef}
            className="flex w-max items-center will-change-transform"
          >
            {(ready ? [0, 1] : [0]).map((copy) => (
              <div
                key={copy}
                className="flex shrink-0 items-center gap-3.5 pe-3.5 sm:gap-6 sm:pe-6"
                dir={isArabic ? 'rtl' : 'ltr'}
              >
                {(ready ? sequence : Array.from({ length: 8 }, (_, item) => ({ id: `skeleton-${item}` }))).map((card, index) => (
                  ready ? (
                    <Link
                      key={`${copy}-${index}-${card.id}`}
                      href={card.href}
                      aria-label={card.title}
                      className="flex shrink-0 items-center"
                    >
                      <BrandLogo
                        src={card.image}
                        onEmpty={() => {
                          setEmptyIds((current) => (
                            current.includes(card.id) ? current : [...current, card.id]
                          ));
                        }}
                      />
                    </Link>
                  ) : (
                    <div
                      key={card.id}
                      className="hamody-brand-logo shrink-0 animate-pulse rounded-full bg-slate-100"
                    />
                  )
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
