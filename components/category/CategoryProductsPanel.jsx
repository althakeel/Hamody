'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Filter, Loader2 } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import ProductFilterSidebar, { ProductFilterSheet } from '@/components/ProductFilterSidebar';
import { cardImageSrc } from '@/lib/cardImage';
import { decodeHtmlEntities } from '@/lib/displayText';
import { getProductThumbnailUrl } from '@/lib/productMedia';
import { PRODUCT_CARD_GRID_CLASS_5 } from '@/lib/storefrontCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { sortTraditionalFirst } from '@/lib/productVisibility';

function listingNeedsClientSort(sortBy = 'newest') {
  return sortBy === 'rating' || sortBy === 'discount' || sortBy === 'popularity';
}

const CATEGORY_PRODUCTS_PAGE_SIZE = 40;
const EAGER_CARD_COUNT = 15;

const warmedCardImages = new Set();

const DEFAULT_FILTERS = {
  categories: [],
  priceRange: { min: 0, max: 100000 },
  rating: 0,
  inStock: false,
  sortBy: 'newest',
};

function warmCardImages(products = [], limit = 24) {
  if (typeof window === 'undefined') return;
  const queue = [];
  for (const product of products.slice(0, limit)) {
    const src = cardImageSrc(getProductThumbnailUrl(product));
    if (!src || src.startsWith('data:') || warmedCardImages.has(src)) continue;
    warmedCardImages.add(src);
    queue.push(src);
  }
  let active = 0;
  const pump = () => {
    while (active < 4 && queue.length) {
      const src = queue.shift();
      active += 1;
      const img = new Image();
      const done = () => {
        active -= 1;
        pump();
      };
      img.onload = done;
      img.onerror = done;
      img.decoding = 'async';
      img.src = src;
    }
  };
  pump();
}

function listingQueryKey(filters) {
  const maxPrice = Number(filters?.priceRange?.max);
  return JSON.stringify({
    categories: [...(filters?.categories || [])].map(String).sort(),
    minPrice: Number(filters?.priceRange?.min) || 0,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : 100000,
    rating: Number(filters?.rating) || 0,
    inStock: Boolean(filters?.inStock),
    sortBy: filters?.sortBy || 'newest',
  });
}

function needsServerListing(filters) {
  const maxPrice = Number(filters?.priceRange?.max);
  return Boolean(
    (filters?.categories || []).length
    || filters?.inStock
    || (Number(filters?.priceRange?.min) || 0) > 0
    || (Number.isFinite(maxPrice) && maxPrice > 0 && maxPrice < 100000)
    || (filters?.sortBy && filters.sortBy !== 'newest'),
  );
}

function applyRatingFilter(products, rating) {
  if (!(Number(rating) > 0)) return products;
  return products.filter((product) => (product.averageRating || 0) >= rating);
}

function sortProducts(products, sortBy) {
  const sorted = [...products];
  if (sortBy === 'rating') {
    return sorted.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
  }
  if (sortBy === 'discount') {
    return sorted.sort((a, b) => {
      const discountA = a.AED > a.price ? ((a.AED - a.price) / a.AED) * 100 : 0;
      const discountB = b.AED > b.price ? ((b.AED - b.price) / b.AED) * 100 : 0;
      return discountB - discountA;
    });
  }
  if (sortBy === 'popularity') {
    return sorted.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0));
  }
  return sorted;
}

export default function CategoryProductsPanel({
  categoryId = '',
  moreProductsHref = '',
  products = [],
  subcategoryLinks = [],
  showSubcategoryLinks = false,
  totalCount = 0,
}) {
  const { t, language } = useStorefrontI18n();
  const isArabic = language === 'ar';
  const [pageProducts, setPageProducts] = useState(products);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(Number(totalCount) || products.length);
  const [loadingPage, setLoadingPage] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requestIdRef = useRef(0);
  const incomingKeyRef = useRef('');
  const pageCacheRef = useRef(new Map());
  const pageInflightRef = useRef(new Map());
  const gridRef = useRef(null);
  const [activeFilters, setActiveFilters] = useState(DEFAULT_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const clearSheetFiltersRef = useRef(() => {});

  const incomingKey = `${categoryId}|${moreProductsHref}|${products.map((product) => String(product?._id || product?.slug || '')).join(',')}|${totalCount}`;
  const filterKey = listingQueryKey(activeFilters);
  const serverListing = needsServerListing(activeFilters);

  const buildPageUrl = useCallback((pageNumber, filters) => {
    const params = new URLSearchParams({
      page: String(pageNumber),
      limit: String(CATEGORY_PRODUCTS_PAGE_SIZE),
    });
    if (categoryId) params.set('categoryId', categoryId);
    if (filters?.sortBy) params.set('sort', filters.sortBy);
    if ((Number(filters?.priceRange?.min) || 0) > 0) params.set('minPrice', String(filters.priceRange.min));
    const maxPrice = Number(filters?.priceRange?.max);
    if (Number.isFinite(maxPrice) && maxPrice > 0 && maxPrice < 100000) params.set('maxPrice', String(maxPrice));
    if (filters?.inStock) params.set('inStock', '1');
    if ((filters?.categories || []).length) params.set('categories', filters.categories.join(','));
    return moreProductsHref
      ? `${moreProductsHref}${moreProductsHref.includes('?') ? '&' : '?'}${params.toString()}`
      : `/api/public/category-products?${params.toString()}`;
  }, [categoryId, moreProductsHref]);

  const requestPage = useCallback((pageNumber, filters) => {
    const cacheKey = `${listingQueryKey(filters)}:${pageNumber}`;
    const cache = pageCacheRef.current;
    const inflight = pageInflightRef.current;
    const cached = cache.get(cacheKey);
    if (cached) return Promise.resolve(cached);
    const pending = inflight.get(cacheKey);
    if (pending) return pending;
    const job = fetch(buildPageUrl(pageNumber, filters))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load products');
        cache.set(cacheKey, data);
        return data;
      })
      .finally(() => {
        inflight.delete(cacheKey);
      });
    inflight.set(cacheKey, job);
    return job;
  }, [buildPageUrl]);

  useEffect(() => {
    if (incomingKeyRef.current === incomingKey) return undefined;
    incomingKeyRef.current = incomingKey;
    requestIdRef.current += 1;
    pageCacheRef.current = new Map();
    pageInflightRef.current = new Map();
    setPageProducts(products);
    setPage(1);
    setTotal(Number(totalCount) || products.length);
    setLoadError('');
    setLoadingPage(false);
    setActiveFilters(DEFAULT_FILTERS);
  }, [incomingKey, products, totalCount]);

  const loadPage = useCallback(async (pageNumber, filters) => {
    if (!categoryId && !moreProductsHref) return;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoadingPage(true);
    setLoadError('');
    try {
      const data = await requestPage(pageNumber, filters);
      if (requestIdRef.current !== requestId) return;
      setPageProducts(Array.isArray(data.products) ? data.products : []);
      setPage(Number(data.page) || pageNumber);
      if (Number.isFinite(Number(data.total))) setTotal(Number(data.total));
    } catch (error) {
      if (requestIdRef.current !== requestId) return;
      setLoadError(error?.message || 'Failed to load products');
    } finally {
      if (requestIdRef.current === requestId) setLoadingPage(false);
    }
  }, [categoryId, moreProductsHref, requestPage]);

  useEffect(() => {
    if (incomingKeyRef.current !== incomingKey) return undefined;
    if (page === 1 && !serverListing) {
      setPageProducts(products);
      setTotal(Number(totalCount) || products.length);
      setLoadError('');
      setLoadingPage(false);
      return undefined;
    }
    void loadPage(page, activeFilters);
    return undefined;
  }, [activeFilters, incomingKey, loadPage, page, products, serverListing, totalCount]);

  const totalPages = Math.max(1, Math.ceil((Number(total) || 0) / CATEGORY_PRODUCTS_PAGE_SIZE) || 1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      warmCardImages(pageProducts.slice(EAGER_CARD_COUNT), 24);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [pageProducts]);

  const filtersRef = useRef(activeFilters);
  filtersRef.current = activeFilters;

  const handleFilterChange = useCallback((filters) => {
    if (listingQueryKey(filtersRef.current) === listingQueryKey(filters)) return;
    setActiveFilters(filters);
    setPage(1);
  }, []);

  const filteredAndSortedProducts = useMemo(() => {
    const filtered = applyRatingFilter(pageProducts, activeFilters.rating);
    if (!listingNeedsClientSort(activeFilters.sortBy)) return sortTraditionalFirst(filtered);
    return sortTraditionalFirst(sortProducts(filtered, activeFilters.sortBy));
  }, [pageProducts, activeFilters]);

  const hasActiveFilters =
    activeFilters.categories.length > 0 ||
    activeFilters.rating > 0 ||
    activeFilters.inStock ||
    activeFilters.sortBy !== 'newest' ||
    activeFilters.priceRange.min > 0 ||
    activeFilters.priceRange.max < 100000;

  const clearFilters = () => {
    setActiveFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const goToPage = (nextPage) => {
    const safePage = Math.min(totalPages, Math.max(1, nextPage));
    if (safePage === page || loadingPage) return;
    setPage(safePage);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showingFrom = pageProducts.length > 0 ? ((page - 1) * CATEGORY_PRODUCTS_PAGE_SIZE) + 1 : 0;
  const showingTo = pageProducts.length > 0
    ? Math.min(total || showingFrom + pageProducts.length - 1, showingFrom + pageProducts.length - 1)
    : 0;

  const sidebarProps = {
    products: pageProducts,
    onFilterChange: handleFilterChange,
    initialFilters: activeFilters,
    subcategoryLinks: showSubcategoryLinks ? subcategoryLinks : [],
    showCategoryFilter: !showSubcategoryLinks,
  };

  const productsGrid = loadingPage ? (
    <div className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white py-16 text-sm text-gray-500">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      {t('shop.loadingProducts')}
    </div>
  ) : filteredAndSortedProducts.length > 0 ? (
    <div className={PRODUCT_CARD_GRID_CLASS_5}>
      {filteredAndSortedProducts.map((product, index) => (
        <ProductCard
          key={String(product._id || product.slug)}
          product={product}
          priorityImages={index < EAGER_CARD_COUNT}
          deferImages={index >= EAGER_CARD_COUNT}
        />
      ))}
    </div>
  ) : (
    <div className="rounded-lg border border-gray-200 bg-white py-16 text-center">
      <p className="text-lg text-gray-500">{t('category.noMatch')}</p>
      {hasActiveFilters ? (
        <button
          type="button"
          onClick={clearFilters}
          className="mt-4 rounded-lg bg-orange-500 px-6 py-2 text-white transition hover:bg-orange-600"
        >
          {t('category.clearFilters')}
        </button>
      ) : null}
    </div>
  );

  return (
    <>
      {showSubcategoryLinks && subcategoryLinks.length > 0 ? (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
          {subcategoryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="shrink-0 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-orange-300 hover:text-orange-700"
            >
              {decodeHtmlEntities(link.name)}
            </Link>
          ))}
        </div>
      ) : null}

      <div className={`mb-4 flex items-center justify-between lg:hidden ${isArabic ? 'flex-row-reverse' : ''}`}>
        <p className="text-sm text-gray-600">
          {t('category.ofProducts', {
            shown: `${showingFrom.toLocaleString(isArabic ? 'ar-AE' : 'en')}-${showingTo.toLocaleString(isArabic ? 'ar-AE' : 'en')}`,
            total: (total || pageProducts.length).toLocaleString(isArabic ? 'ar-AE' : 'en'),
          })}
        </p>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className={`flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 ${isArabic ? 'flex-row-reverse' : ''}`}
        >
          <Filter size={16} />
          {t('category.filtersAndSort')}
        </button>
      </div>

      <div className="flex gap-6" ref={gridRef}>
        <div className="hidden w-56 shrink-0 lg:block">
          <ProductFilterSidebar key={categoryId || moreProductsHref || 'catalog'} {...sidebarProps} />
        </div>

        <div className="min-w-0 flex-1">
          <div className={`mb-4 hidden items-center justify-between lg:flex ${isArabic ? 'flex-row-reverse' : ''}`}>
            <p className="text-sm text-gray-600">
              {t('category.ofProducts', {
                shown: `${showingFrom.toLocaleString(isArabic ? 'ar-AE' : 'en')}-${showingTo.toLocaleString(isArabic ? 'ar-AE' : 'en')}`,
                total: (total || pageProducts.length).toLocaleString(isArabic ? 'ar-AE' : 'en'),
              })}
            </p>
            {totalPages > 1 ? (
              <p className="text-sm text-gray-500">
                {t('shop.pageOf', { page, total: totalPages })}
              </p>
            ) : null}
          </div>
          {productsGrid}
          {loadError ? (
            <div className="mt-4 text-center">
              <p className="text-sm text-red-600">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadPage(page, activeFilters)}
                className="mt-2 text-sm font-medium text-orange-600 hover:text-orange-700"
              >
                {t('shop.loadingProducts')}
              </button>
            </div>
          ) : null}
          {totalPages > 1 ? (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1 || loadingPage}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('shop.previous')}
              </button>
              <span className="px-3 text-sm text-gray-600">
                {t('shop.pageOf', { page, total: totalPages })}
              </span>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages || loadingPage}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('shop.next')}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <ProductFilterSheet
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title={t('category.filtersAndSort')}
        closeLabel={t('category.closeFilters')}
      >
        <ProductFilterSidebar
          key={`sheet-${categoryId || moreProductsHref || 'catalog'}`}
          {...sidebarProps}
          sheet
          onRegisterClear={(clear) => { clearSheetFiltersRef.current = clear; }}
        />
        <div className="grid shrink-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.45fr)] gap-3 border-t border-slate-200 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => clearSheetFiltersRef.current()}
            className="rounded-xl border border-slate-300 py-3 text-sm font-semibold text-slate-800"
          >
            {t('category.clearAll')}
          </button>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(false)}
            className="rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white hover:bg-orange-600"
          >
            {t('category.showProducts', { count: total || filteredAndSortedProducts.length })}
          </button>
        </div>
      </ProductFilterSheet>
    </>
  );
}
