'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import SafeNextImage from '@/components/SafeNextImage';
import { HOME_SECTION_CLASS, HOME_SECTION_INNER_CLASS } from '@/lib/storefrontCarousel';
import { getLocalizedProductName, limitProductCardName, cleanDisplayText } from '@/lib/displayText';
import { getProductThumbnailUrl } from '@/lib/productMedia';
import { cardImageSrc } from '@/lib/cardImage';
import { getProductPath } from '@/lib/productUrl';
import { filterStorefrontInStockProducts } from '@/lib/productVisibility';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { PLACEHOLDER_IMAGE } from '@/lib/mediaUrls';

const PAIR_SIZE = 2;
const FETCH_LIMIT = 8;
const OFFERS_SLIDER_SLUG = 'special-offers';
const OFFERS_SLIDER_TITLE = 'special offers';
const ARRIVALS_SLIDER_SLUG = 'new-arrivals';
const ARRIVALS_SLIDER_TITLE = 'new arrivals';

function motionReduced() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canHover() {
  return typeof window !== 'undefined'
    && window.matchMedia('(hover: hover)').matches;
}

function ShopNowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function arrivalLine(product, language) {
  const short = cleanDisplayText(
    language === 'ar'
      ? (product?.shortDescriptionAr || product?.shortDescription || '')
      : (product?.shortDescription || ''),
  );
  if (short) return short;
  const brand = cleanDisplayText(language === 'ar' ? (product?.brandAr || product?.brand || '') : (product?.brand || ''));
  if (brand) return brand;
  const category = product?.category;
  const categoryName = typeof category === 'string'
    ? category.trim()
    : cleanDisplayText(language === 'ar' ? (category?.nameAr || category?.name || '') : (category?.name || ''));
  if (categoryName && !/^[a-f0-9]{24}$/i.test(categoryName)) return categoryName;
  return language === 'ar' ? 'وصل حديثاً' : 'Just landed';
}

function offerDiscountPercent(product) {
  const explicit = Math.round(Number(product?.discount || 0));
  if (explicit > 0) return explicit;
  const sale = Number(product?.price || 0);
  const regular = Number(product?.AED || product?.mrp || 0);
  if (regular > sale && sale > 0) return Math.round(((regular - sale) / regular) * 100);
  return 0;
}

function offerLine(product, language) {
  const discount = offerDiscountPercent(product);
  if (discount > 0) return language === 'ar' ? `خصم ${discount}%` : `${discount}% off`;
  const brand = cleanDisplayText(language === 'ar' ? (product?.brandAr || product?.brand || '') : (product?.brand || ''));
  if (brand) return brand;
  return language === 'ar' ? 'عرض خاص' : 'Special offer';
}

function findSliderSection(sections, slug, title) {
  const list = Array.isArray(sections) ? sections : [];
  return list.find((section) => String(section?.slug || '').trim().toLowerCase() === slug)
    || list.find((section) => String(section?.title || '').trim().toLowerCase() === title)
    || null;
}

function EditorialCard({ product, language, isArabic, line, index }) {
  const name = limitProductCardName(getLocalizedProductName(product, language), 42);
  const image = cardImageSrc(getProductThumbnailUrl(product, { fallback: PLACEHOLDER_IMAGE }), 512);
  const href = getProductPath(product);
  const cardRef = useRef(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || motionReduced() || !canHover()) return undefined;
    let raf = 0;
    let x = 0;
    let y = 0;
    const onMove = (event) => {
      const rect = card.getBoundingClientRect();
      x = (event.clientX - rect.left) / rect.width - 0.5;
      y = (event.clientY - rect.top) / rect.height - 0.5;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        card.style.setProperty('--mx', x.toFixed(3));
        card.style.setProperty('--my', y.toFixed(3));
      });
    };
    const onLeave = () => {
      card.style.setProperty('--mx', '0');
      card.style.setProperty('--my', '0');
    };
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);
    return () => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <article ref={cardRef} className="hm-arrivals__card" style={{ '--i': index }}>
      <Link href={href} className="hm-arrivals__media" aria-label={name}>
        <SafeNextImage
          src={image}
          alt={name}
          fill
          sizes="(max-width: 767px) 100vw, 50vw"
          className="hm-arrivals__image object-contain"
        />
        <span className="hm-arrivals__frame" aria-hidden="true" />
      </Link>
      <div className="hm-arrivals__meta">
        <div className="hm-arrivals__copy">
          <h3 className="hm-arrivals__name">
            <Link href={href}>{name}</Link>
          </h3>
          <p className="hm-arrivals__line">{line}</p>
        </div>
        <Link href={href} className="hm-arrivals__shop">
          {isArabic ? 'تسوق الآن' : 'Shop now'}
          <ShopNowIcon />
        </Link>
      </div>
    </article>
  );
}

export default function ProductEditorialSection({
  kind = 'arrivals',
}) {
  const { language, isArabic } = useStorefrontI18n();
  const sectionRef = useRef(null);
  const [products, setProducts] = useState([]);
  const [pairIndex, setPairIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [motion, setMotion] = useState('');
  const isOffers = kind === 'offers';

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data } = await axios.get('/api/public/featured-sections', { timeout: 15000 });
        if (cancelled) return;
        let sourceProducts = isOffers
          ? (findSliderSection(data?.sections, OFFERS_SLIDER_SLUG, OFFERS_SLIDER_TITLE)?.products || [])
          : (findSliderSection(data?.sections, ARRIVALS_SLIDER_SLUG, ARRIVALS_SLIDER_TITLE)?.products || []);
        if (!isOffers && sourceProducts.length === 0) {
          const fallback = await axios.get('/api/products', {
            params: {
              paginated: 'true',
              page: 1,
              limit: FETCH_LIMIT,
              sortBy: 'newest',
              inStockOnly: 'true',
            },
            timeout: 15000,
          });
          if (cancelled) return;
          sourceProducts = Array.isArray(fallback?.data?.products) ? fallback.data.products : [];
        }
        const next = filterStorefrontInStockProducts(
          sourceProducts
            .filter((product) => product?.published !== false)
            .filter((product) => getProductThumbnailUrl(product, { fallback: '' })),
        );
        setProducts(next);
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isOffers]);

  const pairCount = Math.max(1, Math.ceil(products.length / PAIR_SIZE));
  const visible = useMemo(() => {
    const start = (pairIndex % pairCount) * PAIR_SIZE;
    return products.slice(start, start + PAIR_SIZE);
  }, [pairCount, pairIndex, products]);

  useEffect(() => {
    if (pairCount < 2) return undefined;
    if (motionReduced()) return undefined;
    const timer = window.setInterval(() => {
      setPairIndex((current) => (current + 1) % pairCount);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [pairCount]);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root || loading) return undefined;
    if (motionReduced() || !('IntersectionObserver' in window)) {
      setMotion('is-in');
      return undefined;
    }

    setMotion('is-armed');
    let frame1 = 0;
    let frame2 = 0;
    const reveal = () => {
      frame1 = window.requestAnimationFrame(() => {
        frame2 = window.requestAnimationFrame(() => setMotion('is-armed is-in'));
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      reveal();
      observer.disconnect();
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    observer.observe(root);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame1);
      window.cancelAnimationFrame(frame2);
    };
  }, [loading]);

  if (!loading && products.length === 0) return null;

  const kicker = isOffers
    ? (isArabic ? 'عروض مميزة' : 'Hot deals')
    : (isArabic ? 'وصل للتو' : 'Just landed');
  const title = isOffers
    ? (isArabic ? 'عروض خاصة' : 'Special Offers')
    : (isArabic ? 'وصل حديثاً' : 'New Arrivals');
  const viewAllHref = isOffers ? '/slider/special-offers' : '/slider/new-arrivals';
  const viewAllLabel = isArabic ? 'عرض الكل' : 'View all';
  const prevLabel = isOffers
    ? (isArabic ? 'العروض السابقة' : 'Previous offers')
    : (isArabic ? 'السابق' : 'Previous arrivals');
  const nextLabel = isOffers
    ? (isArabic ? 'العروض التالية' : 'Next offers')
    : (isArabic ? 'التالي' : 'Next arrivals');

  return (
    <section
      ref={sectionRef}
      className={`${HOME_SECTION_CLASS} hm-arrivals${motion ? ` ${motion}` : ''}`}
      aria-label={title}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <div className={`${HOME_SECTION_INNER_CLASS} hm-arrivals__inner`}>
        <div className="hm-arrivals__head">
          <div>
            <p className="hm-arrivals__kicker">{kicker}</p>
            <h2 className="hm-arrivals__title">{title}</h2>
          </div>
          <div className="hm-arrivals__tools">
            {pairCount > 1 ? (
              <div className="hm-arrivals__pager">
                <button
                  type="button"
                  aria-label={prevLabel}
                  onClick={() => setPairIndex((current) => (current - 1 + pairCount) % pairCount)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label={nextLabel}
                  onClick={() => setPairIndex((current) => (current + 1) % pairCount)}
                >
                  ›
                </button>
              </div>
            ) : null}
            <Link href={viewAllHref} className="hm-arrivals__all">
              {viewAllLabel}
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="hm-arrivals__grid">
            <div className="hm-arrivals__skeleton" />
            <div className="hm-arrivals__skeleton" />
          </div>
        ) : (
          <div key={pairIndex} className="hm-arrivals__grid">
            {visible.map((product, index) => (
              <EditorialCard
                key={product._id || product.id || product.slug}
                product={product}
                language={language}
                isArabic={isArabic}
                line={isOffers ? offerLine(product, language) : arrivalLine(product, language)}
                index={index}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
