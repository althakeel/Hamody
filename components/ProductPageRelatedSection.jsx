'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCarousel from '@/components/ProductCarousel';
import { useAuth } from '@/lib/useAuth';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { fetchProductsByIdsInOrder, isRenderableProduct } from '@/lib/recommendedProductCatalog';

const DISPLAY_LIMIT = 12;

function readLocalViewedIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map((id) => String(id || '').trim()).filter(Boolean).slice(0, 20);
  } catch {
    return [];
  }
}

export default function ProductPageRelatedSection({
  relatedProducts = [],
  currentProductId = '',
}) {
  const { user, loading, getToken } = useAuth();
  const { t, isArabic } = useStorefrontI18n();
  const sectionRef = useRef(null);
  const [tab, setTab] = useState('related');
  const [recentProducts, setRecentProducts] = useState([]);
  const [progress, setProgress] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const related = useMemo(
    () => (Array.isArray(relatedProducts) ? relatedProducts : []).slice(0, DISPLAY_LIMIT),
    [relatedProducts],
  );

  useEffect(() => {
    if (loading) return undefined;
    let cancelled = false;
    const excludeId = String(currentProductId || '').trim();

    const load = async () => {
      if (user) {
        try {
          const token = await getToken();
          if (token) {
            const response = await axios.get('/api/browse-history', {
              headers: { Authorization: `Bearer ${token}` },
            });
            const viewed = (Array.isArray(response.data?.history) ? response.data.history : [])
              .map((entry) => entry?.product)
              .filter((product) => isRenderableProduct(product) && String(product?._id || product?.id || '') !== excludeId)
              .slice(0, DISPLAY_LIMIT);
            if (!cancelled && viewed.length > 0) {
              setRecentProducts(viewed);
              return;
            }
          }
        } catch {
          // Guest history in this browser is the fallback.
        }
      }

      const ids = readLocalViewedIds().filter((id) => id !== excludeId);
      if (ids.length === 0) {
        if (!cancelled) setRecentProducts([]);
        return;
      }

      try {
        const loaded = await fetchProductsByIdsInOrder(ids);
        if (!cancelled) {
          setRecentProducts(
            loaded
              .filter((product) => String(product?._id || product?.id || '') !== excludeId)
              .slice(0, DISPLAY_LIMIT),
          );
        }
      } catch {
        if (!cancelled) setRecentProducts([]);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [user, loading, getToken, currentProductId]);

  const activeProducts = tab === 'recent' ? recentProducts : related;
  const showRelatedTab = related.length > 0;
  const showRecentTab = recentProducts.length > 0;

  useEffect(() => {
    if (!showRelatedTab && showRecentTab) setTab('recent');
    if (showRelatedTab && tab === 'recent' && !showRecentTab) setTab('related');
  }, [showRelatedTab, showRecentTab, tab]);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return undefined;
    const scroller = root.querySelector('[aria-label="Product carousel"]');
    if (!scroller) {
      setProgress(0);
      return undefined;
    }

    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const offset = Math.abs(scroller.scrollLeft);
      setProgress(max > 0 ? Math.min(1, Math.max(0, offset / max)) : 0);
      setCanScrollPrev(offset > 2);
      setCanScrollNext(max > 2 && offset < max - 2);
    };

    update();
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [tab, activeProducts.length]);

  const scrollRelated = (direction) => {
    const scroller = sectionRef.current?.querySelector('[aria-label="Product carousel"]');
    if (!scroller) return;
    const card = scroller.firstElementChild;
    const styles = window.getComputedStyle(scroller);
    const gap = parseFloat(styles.columnGap || styles.gap || '12') || 12;
    const step = card ? card.getBoundingClientRect().width + gap : scroller.clientWidth * 0.8;
    const sign = isArabic ? -1 : 1;
    scroller.scrollBy({
      left: direction === 'next' ? step * sign : -step * sign,
      behavior: 'smooth',
    });
  };

  if (!showRelatedTab && !showRecentTab) return null;

  return (
    <section
      ref={sectionRef}
      className="hm-pdp-related"
      dir={isArabic ? 'rtl' : 'ltr'}
      aria-label={t('product.youMayAlsoLike')}
    >
      <div className="hm-pdp-related__inner storefront-navbar-inner">
        <div className="hm-pdp-related__tabs" role="tablist" aria-label={t('product.youMayAlsoLike')}>
          {showRelatedTab ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'related'}
              className={`hm-pdp-related__tab${tab === 'related' ? ' is-active' : ''}`}
              onClick={() => setTab('related')}
            >
              {t('product.youMayAlsoLike')}
            </button>
          ) : null}
          {showRecentTab ? (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'recent'}
              className={`hm-pdp-related__tab${tab === 'recent' ? ' is-active' : ''}`}
              onClick={() => setTab('recent')}
            >
              {t('categories.recentlyViewed')}
            </button>
          ) : null}
        </div>

        {activeProducts.length > 0 ? (
          <>
            <ProductCarousel
              products={activeProducts}
              priorityCount={6}
              showArrows={false}
              showMobileArrows={false}
              edgeBleed={false}
              compactBottom
              cardsPerRow={6}
              cardWidthVariant="pdpRelated"
              cardVariant="pdp"
            />
            <div className="hm-pdp-related__slider">
              <button
                type="button"
                className="hm-pdp-related__slider-btn"
                onClick={() => scrollRelated('prev')}
                disabled={!canScrollPrev}
                aria-label={t('product.relatedScrollPrev')}
              >
                {isArabic ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
              <div className="hm-pdp-related__progress" aria-hidden="true">
                <span style={{ width: `${Math.max(18, progress * 100)}%` }} />
              </div>
              <button
                type="button"
                className="hm-pdp-related__slider-btn"
                onClick={() => scrollRelated('next')}
                disabled={!canScrollNext}
                aria-label={t('product.relatedScrollNext')}
              >
                {isArabic ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            </div>
          </>
        ) : (
          <p className="hm-pdp-related__empty">
            {tab === 'recent' ? t('categories.recentlyViewedSubtitle') : t('product.relatedProductsTitle')}
          </p>
        )}
      </div>
    </section>
  );
}
