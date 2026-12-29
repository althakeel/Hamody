'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Filter } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import ProductFilterSidebar, { ProductFilterSheet } from '@/components/ProductFilterSidebar';
import { HOME_SECTION_INNER_CLASS, PRODUCT_CARD_GRID_CLASS_5 } from '@/lib/storefrontCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { getContentDirection } from '@/lib/storefrontLanguage';
import { getLocalizedCategorySliderSubtitle, getLocalizedCategorySliderTitle } from '@/lib/categorySliderCopy';
import { sortStorefrontListing } from '@/lib/productVisibility';

function defaultFiltersForSlider(slug = '') {
  return {
    categories: [],
    priceRange: { min: 0, max: 100000 },
    rating: 0,
    inStock: false,
    sortBy: slug === 'new-arrivals' ? 'newest' : 'popularity',
  };
}

function productCategories(product) {
  return [
    product?.category,
    ...(Array.isArray(product?.categories) ? product.categories : []),
  ].filter(Boolean).map((value) => String(value));
}

function applyProductFilters(products, activeFilters) {
  return products.filter((product) => {
    if (activeFilters.categories.length > 0) {
      const labels = productCategories(product);
      const hasMatchingCategory = labels.some((cat) => activeFilters.categories.includes(cat));
      if (!hasMatchingCategory) return false;
    }

    const price = Number(product.price || 0);
    const minPrice = Number(activeFilters.priceRange?.min) || 0;
    const maxPrice = Number(activeFilters.priceRange?.max);
    if (price < minPrice) return false;
    if (Number.isFinite(maxPrice) && maxPrice > 0 && price > maxPrice) return false;

    if (activeFilters.rating > 0 && (Number(product.averageRating) || 0) < activeFilters.rating) {
      return false;
    }

    if (activeFilters.inStock && product.inStock === false) return false;

    return true;
  });
}

function sortProducts(products, sortBy) {
  const sorted = [...products];
  const byOriginal = (a, b) => (a.pageOrder || 0) - (b.pageOrder || 0);

  switch (sortBy) {
    case 'price-low-high':
      return sorted.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || byOriginal(a, b));
    case 'price-high-low':
      return sorted.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || byOriginal(a, b));
    case 'rating':
      return sorted.sort((a, b) => (Number(b.averageRating) || 0) - (Number(a.averageRating) || 0) || byOriginal(a, b));
    case 'discount':
      return sorted.sort((a, b) => {
        const discountA = a.AED > a.price ? ((a.AED - a.price) / a.AED) * 100 : 0;
        const discountB = b.AED > b.price ? ((b.AED - b.price) / b.AED) * 100 : 0;
        return discountB - discountA || byOriginal(a, b);
      });
    case 'newest':
      return sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0) || byOriginal(a, b));
    case 'popularity':
    default:
      return sorted.sort(byOriginal);
  }
}

export default function CategorySliderGridPage({ slider, products = [] }) {
  const { t, language, isArabic } = useStorefrontI18n();
  const title = getLocalizedCategorySliderTitle(slider, language);
  const subtitle = getLocalizedCategorySliderSubtitle(slider, language);
  const defaultFilters = useMemo(
    () => defaultFiltersForSlider(slider?.slug),
    [slider?.slug],
  );
  const [activeFilters, setActiveFilters] = useState(defaultFilters);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const clearSheetFiltersRef = useRef(() => {});

  const catalog = useMemo(
    () => products.map((product, index) => ({ ...product, pageOrder: index })),
    [products],
  );

  const filteredProducts = useMemo(
    () => sortStorefrontListing(sortProducts(applyProductFilters(catalog, activeFilters), activeFilters.sortBy)),
    [catalog, activeFilters],
  );

  const handleFilterChange = useCallback((filters) => {
    setActiveFilters((current) => (
      JSON.stringify(current) === JSON.stringify(filters) ? current : filters
    ));
  }, []);

  const clearFilters = useCallback(() => {
    setActiveFilters(defaultFilters);
  }, [defaultFilters]);

  const sidebarProps = {
    products: catalog,
    onFilterChange: handleFilterChange,
    initialFilters: activeFilters,
  };

  return (
    <div className={`${HOME_SECTION_INNER_CLASS} py-8`}>
      <h1 className="text-start text-2xl font-bold text-slate-900 sm:text-3xl">
        <bdi dir={getContentDirection(title)}>{title}</bdi>
      </h1>
      {subtitle ? (
        <p className="mt-2 max-w-3xl text-start text-sm text-slate-500 sm:text-base">
          <bdi dir={getContentDirection(subtitle)}>{subtitle}</bdi>
        </p>
      ) : null}

      {catalog.length ? (
        <>
          <div className={`mb-4 mt-6 flex items-center justify-between lg:hidden ${isArabic ? 'flex-row-reverse' : ''}`}>
            <p className="text-sm text-gray-600">
              {t('shop.showingRange', {
                from: filteredProducts.length ? 1 : 0,
                to: filteredProducts.length,
                total: filteredProducts.length,
                label: filteredProducts.length === 1 ? t('common.product') : t('common.products'),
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

          <div className="mt-6 flex gap-6 lg:mt-6">
            <div className="hidden w-56 shrink-0 lg:block">
              <ProductFilterSidebar {...sidebarProps} />
            </div>

            <div className="min-w-0 flex-1">
              <div className={`mb-4 hidden items-center justify-between lg:flex ${isArabic ? 'flex-row-reverse' : ''}`}>
                <p className="text-sm text-gray-600">
                  {t('shop.showingRange', {
                    from: filteredProducts.length ? 1 : 0,
                    to: filteredProducts.length,
                    total: filteredProducts.length,
                    label: filteredProducts.length === 1 ? t('common.product') : t('common.products'),
                  })}
                </p>
              </div>

              {filteredProducts.length ? (
                <div className={PRODUCT_CARD_GRID_CLASS_5}>
                  {filteredProducts.map((product) => (
                    <ProductCard key={String(product._id)} product={product} />
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-gray-200 bg-white py-16 text-center">
                  <p className="text-lg text-gray-500">{t('category.noMatch')}</p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 rounded-lg bg-orange-500 px-6 py-2 text-white transition hover:bg-orange-600"
                  >
                    {t('category.clearFilters')}
                  </button>
                </div>
              )}
            </div>
          </div>

          <ProductFilterSheet
            open={mobileFiltersOpen}
            onClose={() => setMobileFiltersOpen(false)}
            title={t('category.filtersAndSort')}
            closeLabel={t('category.closeFilters')}
          >
            <ProductFilterSidebar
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
                {t('category.showProducts', { count: filteredProducts.length })}
              </button>
            </div>
          </ProductFilterSheet>
        </>
      ) : (
        <p className="mt-8 text-sm text-slate-500">{language === 'ar' ? 'لا توجد منتجات في هذه القائمة.' : 'No products in this list.'}</p>
      )}
    </div>
  );
}
