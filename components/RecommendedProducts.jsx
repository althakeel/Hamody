'use client';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useAuth } from '@/lib/useAuth';
import axios from 'axios';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { HomeProductGridSkeleton } from '@/components/home/HomeSectionSkeletons';
import {
  HOME_SECTION_CAROUSEL_INNER_CLASS,
  HOME_SECTION_CLASS,
  HOME_SECTION_EYEBROW_CLASS,
  HOME_SECTION_HEADING_CLASS,
  HOME_SECTION_HEADER_CLASS,
  HOME_SECTION_SUBTITLE_CLASS,
  PRODUCT_CARD_GRID_CLASS,
} from '@/lib/storefrontCarousel';
import { useMemo } from 'react';
import { filterStorefrontInStockProducts, sortTraditionalFirst } from '@/lib/productVisibility';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { pickHomeSectionCopy } from '@/lib/homeSectionCopy';
import { useHomeSectionCopy } from '@/lib/useHomeSectionCopy';

const RECOMMENDED_COLUMNS = 6;
const RECOMMENDED_ROWS = 3;
const RECOMMENDED_COUNT = RECOMMENDED_COLUMNS * RECOMMENDED_ROWS;

function recommendedCardClass(index) {
  if (index >= RECOMMENDED_COUNT) return 'hidden';
  if (index >= 12) return 'hidden lg:block';
  if (index >= 9) return 'hidden md:block';
  if (index >= 6) return 'hidden sm:block';
  return '';
}

export default function RecommendedProducts({ initialProducts = [] }) {
  const products = useSelector(state => state.product.list);
  const { user, getToken } = useAuth();
  const { t, isArabic } = useStorefrontI18n();
  const sectionCopy = useHomeSectionCopy();
  const [viewedProducts, setViewedProducts] = useState([]);
  const [recommendedProducts, setRecommendedProducts] = useState([]);
  const [isNewCustomer, setIsNewCustomer] = useState(true);
  const [sectionEnabled, setSectionEnabled] = useState(true);
  const [manualRecommendedIds, setManualRecommendedIds] = useState([]);
  const seededProducts = filterStorefrontInStockProducts(initialProducts).slice(0, RECOMMENDED_COUNT);
  const [manualRecommendedProducts, setManualRecommendedProducts] = useState(seededProducts);
  const [settingsReady, setSettingsReady] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);

  const fallbackManualProducts = useMemo(() => {
    if (!Array.isArray(manualRecommendedIds) || manualRecommendedIds.length === 0) {
      return [];
    }

    const productMap = new Map(products.map((product) => [String(product?._id || product?.id || ''), product]));
    return filterStorefrontInStockProducts(
      manualRecommendedIds
        .map((id) => productMap.get(String(id || '').trim()))
        .filter(Boolean)
    ).slice(0, RECOMMENDED_COUNT);
  }, [manualRecommendedIds, products]);

  useEffect(() => {
    let isMounted = true;

    const fetchManualRecommendations = async () => {
      try {
        const publicResponse = await axios.get('/api/store/explore-interests/public', {
          params: { t: Date.now() },
          timeout: 7000,
          headers: { 'Cache-Control': 'no-cache' },
        });

        if (!isMounted) return;

        const ids = Array.isArray(publicResponse?.data?.productIds)
          ? publicResponse.data.productIds.map((id) => String(id || '').trim()).filter(Boolean).slice(0, RECOMMENDED_COUNT)
          : [];
        setSectionEnabled(publicResponse?.data?.enabled !== false);
        setManualRecommendedIds(ids);
      } catch {
        if (isMounted) {
          setManualRecommendedIds([]);
        }
      } finally {
        if (isMounted) {
          setSettingsReady(true);
        }
      }
    };

    fetchManualRecommendations();

    return () => {
      isMounted = false;
    };
  }, [user?.uid, getToken]);

  useEffect(() => {
    let isMounted = true;

    const fetchManualProducts = async () => {
      if (!settingsReady) return;

      if (!Array.isArray(manualRecommendedIds) || manualRecommendedIds.length === 0) {
        setManualRecommendedProducts([]);
        setBatchLoading(false);
        return;
      }

      setBatchLoading(true);
      try {
        const response = await axios.post('/api/products/batch', {
          productIds: manualRecommendedIds.slice(0, RECOMMENDED_COUNT),
        }, {
          timeout: 7000,
        });

        if (!isMounted) return;
        const order = new Map(manualRecommendedIds.map((id, index) => [String(id), index]));
        const loaded = filterStorefrontInStockProducts(Array.isArray(response?.data?.products) ? response.data.products : [])
          .slice()
          .sort((a, b) => (order.get(String(a?._id || a?.id || '')) ?? 99) - (order.get(String(b?._id || b?.id || '')) ?? 99))
          .slice(0, RECOMMENDED_COUNT);
        setManualRecommendedProducts((current) => (loaded.length > 0 ? loaded : current));
      } catch {
        if (isMounted) {
          setManualRecommendedProducts([]);
        }
      } finally {
        if (isMounted) {
          setBatchLoading(false);
        }
      }
    };

    fetchManualProducts();

    return () => {
      isMounted = false;
    };
  }, [manualRecommendedIds, settingsReady]);

  useEffect(() => {
    const fetchRecentlyViewed = async () => {
      let viewed = [];

      // If logged in, fetch from database
      if (user && user.uid) {
        try {
          const token = await getToken();
          if (token) {
            const response = await axios.get('/api/browse-history', {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 5000, // 5 second timeout
            });
            // API returns history with products already populated
            if (response.data?.history && response.data.history.length > 0) {
              viewed = response.data.history
                .map(h => h.product)
                .filter(Boolean);
            }
          } else {
            // No token available, use localStorage
            const localViewed = localStorage.getItem('recentlyViewed');
            if (localViewed) {
              try {
                const viewedIds = JSON.parse(localViewed);
                viewed = viewedIds
                  .map(id => products.find(p => (p._id || p.id) === id))
                  .filter(Boolean);
              } catch (e) {
                // Silent - localStorage parse errors are not critical
              }
            }
          }
        } catch (error) {
          // Silently fall back to localStorage - this is expected behavior for new users
          
          // Fallback to localStorage if API fails
          const localViewed = localStorage.getItem('recentlyViewed');
          if (localViewed) {
            try {
              const viewedIds = JSON.parse(localViewed);
              viewed = viewedIds
                .map(id => products.find(p => (p._id || p.id) === id))
                .filter(Boolean);
            } catch (e) {
              // Silent - localStorage parse errors are not critical
            }
          }
        }
      } else {
        // Not logged in - use localStorage
        const localViewed = localStorage.getItem('recentlyViewed');
        if (localViewed) {
          try {
            const viewedIds = JSON.parse(localViewed);
            viewed = viewedIds
              .map(id => products.find(p => (p._id || p.id) === id))
              .filter(Boolean);
          } catch (error) {
            // Silent - localStorage parse errors are not critical
          }
        }
      }

      if (viewed.length > 0) {
        setIsNewCustomer(false);
        setViewedProducts(viewed);

        // Get categories from viewed products
        const viewedCategories = new Set();
        viewed.forEach(product => {
          if (product.category) viewedCategories.add(product.category.toLowerCase());
        });

        // Get recommended products from similar categories
        const viewedIds = new Set(viewed.map(p => p._id || p.id));
        const recommended = filterStorefrontInStockProducts(products)
          .filter(product => {
            const categoryMatch = product.category && 
              [...viewedCategories].some(cat => 
                product.category.toLowerCase().includes(cat) ||
                cat.includes(product.category.toLowerCase())
              );
            // Don't include products already viewed
            const notViewed = !viewedIds.has(product._id || product.id);
            return categoryMatch && notViewed;
          })
          .slice(0, RECOMMENDED_COUNT);

        setRecommendedProducts(recommended);
      }
    };

    fetchRecentlyViewed();
  }, [products, user, getToken]);

  const productsToRender = sortTraditionalFirst(manualRecommendedProducts.length > 0 ? manualRecommendedProducts : fallbackManualProducts);
  const hasManualRecommendations = productsToRender.length > 0;

  if (batchLoading && productsToRender.length === 0) {
    return <HomeProductGridSkeleton count={RECOMMENDED_COUNT} />;
  }

  if (!sectionEnabled || !hasManualRecommendations || productsToRender.length === 0) {
    return null;
  }

  return (
    <section className={`${HOME_SECTION_CLASS} max-lg:pb-0`}>
      <div className={HOME_SECTION_CAROUSEL_INNER_CLASS}>
        <div className={`${HOME_SECTION_HEADER_CLASS} max-lg:mb-3`}>
          <div>
            <span className={`${HOME_SECTION_EYEBROW_CLASS} text-blue-600`}>{pickHomeSectionCopy(sectionCopy, 'recommendedEyebrow', isArabic)}</span>
            <h2 className={HOME_SECTION_HEADING_CLASS}>{pickHomeSectionCopy(sectionCopy, 'recommendedTitle', isArabic)}</h2>
            <p className={`${HOME_SECTION_SUBTITLE_CLASS} max-lg:hidden`}>{pickHomeSectionCopy(sectionCopy, 'recommendedSubtitle', isArabic)}</p>
          </div>
          <Link
            href="/recommended"
            className="flex shrink-0 items-center gap-2 text-sm font-semibold text-gray-700 transition hover:text-blue-600"
          >
            {t('navbar.viewAll')}
            {isArabic ? <ChevronRight size={18} className="rotate-180" /> : <ChevronRight size={18} />}
          </Link>
        </div>

        <div className={PRODUCT_CARD_GRID_CLASS}>
          {productsToRender.slice(0, RECOMMENDED_COUNT).map((product, index) => (
            <div key={product._id || product.id || index} className={recommendedCardClass(index)}>
              <ProductCard product={product} priorityImages={false} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
