'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Check, ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { decodeHtmlEntities } from '@/lib/displayText';
import { getLocalizedCategoryName } from '@/lib/categoryLocalization';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

export function ProductFilterSheet({ open, onClose, title, closeLabel, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] xl:hidden">
      <button
        type="button"
        className="absolute inset-0 bg-black/45"
        aria-label={closeLabel || title}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="absolute inset-x-0 bottom-0 flex h-[92dvh] max-h-[92dvh] flex-col overflow-hidden rounded-t-[22px] bg-white shadow-[0_-12px_40px_rgba(15,23,42,0.18)]"
      >
        <div className="flex shrink-0 justify-center pt-2.5">
          <span className="h-1.5 w-12 rounded-full bg-slate-200" aria-hidden="true" />
        </div>
        <div className="flex shrink-0 items-center justify-between px-4 pb-3 pt-2">
          <h2 className="text-[17px] font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label={closeLabel || title}
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export default function ProductFilterSidebar({
  products = [],
  onFilterChange = () => {},
  initialFilters = {},
  subcategoryLinks = [],
  showCategoryFilter = true,
  className = '',
  categoryOptions = null,
  embedded = false,
  sheet = false,
  onRegisterClear = null,
}) {
  const { t, language } = useStorefrontI18n();
  const isArabic = language === 'ar';

  const [filters, setFilters] = useState({
    categories: [],
    priceRange: { min: 0, max: 100000 },
    rating: 0,
    inStock: false,
    ...initialFilters,
  });

  const [expandedSections, setExpandedSections] = useState({
    category: true,
    price: true,
    availability: true,
  });

  const [sortBy, setSortBy] = useState(initialFilters.sortBy || 'popularity');
  const [sheetSection, setSheetSection] = useState('sort');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const [categorySearch, setCategorySearch] = useState('');
  const lastEmittedFiltersRef = useRef('');

  const [availableFilters, setAvailableFilters] = useState({
    categories: [],
    maxPrice: 10000,
  });
  const [categoryVisibleCount, setCategoryVisibleCount] = useState(6);

  const localizeCategoryLabel = (name) => decodeHtmlEntities(
    getLocalizedCategoryName({ name }, language),
  );

  useEffect(() => {
    if (!sortOpen) return undefined;

    const handlePointerDown = (event) => {
      if (sortRef.current && !sortRef.current.contains(event.target)) {
        setSortOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSortOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sortOpen]);

  useEffect(() => {
    if (Array.isArray(categoryOptions) && categoryOptions.length > 0) {
      setAvailableFilters((prev) => ({
        ...prev,
        categories: categoryOptions,
      }));
      return;
    }
    if (products && products.length > 0) {
      const categories = new Set();
      let maxPrice = 0;

      products.forEach((product) => {
        const isValidCategory = (cat) => cat
          && cat.length < 50
          && !/^[a-f0-9]{24}$/i.test(cat)
          && !/^[0-9a-f]{12,}$/i.test(cat);

        if (product.category && isValidCategory(product.category)) {
          categories.add(product.category);
        }
        if (product.categories && Array.isArray(product.categories)) {
          product.categories.forEach((cat) => {
            if (isValidCategory(cat)) {
              categories.add(cat);
            }
          });
        }
        const priceValue = Number(product.price) || Number(product.AED) || 0;
        if (priceValue > maxPrice) maxPrice = priceValue;
      });

      const nextMax = Math.max(100000, Math.ceil(Number(maxPrice) || 0));

      setAvailableFilters({
        categories: Array.from(categories).sort(),
        maxPrice: Math.max(1, Math.ceil(Number(maxPrice) || 0)) || 100000,
      });

      // Keep a wide default max so auto-sync never blanks the product grid.
      setFilters((prev) => {
        const currentMax = Number(prev.priceRange?.max);
        const safeCurrent = Number.isFinite(currentMax) && currentMax >= 10 ? currentMax : nextMax;
        const nextPriceMax = Math.max(safeCurrent, nextMax);
        if (nextPriceMax === currentMax) return prev;
        return {
          ...prev,
          priceRange: {
            ...prev.priceRange,
            max: nextPriceMax,
          },
        };
      });
    }
  }, [products, categoryOptions]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const minRaw = filters.priceRange?.min;
      const maxRaw = filters.priceRange?.max;
      const min = minRaw === '' || minRaw == null ? 0 : Number(minRaw) || 0;
      const max = maxRaw === '' || maxRaw == null
        ? (availableFilters.maxPrice || 100000)
        : Number(maxRaw) || 0;

      const nextFilters = {
        ...filters,
        priceRange: {
          min: Math.min(min, max),
          max: Math.max(min, max || availableFilters.maxPrice || 100000),
        },
        sortBy,
      };
      const nextKey = JSON.stringify(nextFilters);
      if (nextKey === lastEmittedFiltersRef.current) return;
      lastEmittedFiltersRef.current = nextKey;
      onFilterChange(nextFilters);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters, sortBy, onFilterChange, availableFilters.maxPrice]);

  const toggleSection = (section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleCheckbox = (filterType, value) => {
    setFilters((prev) => ({
      ...prev,
      [filterType]: prev[filterType].includes(value)
        ? prev[filterType].filter((v) => v !== value)
        : [...prev[filterType], value],
    }));
  };

  const handlePriceChange = (type, value) => {
    // Allow clearing the field while typing so a leading "0" can be removed.
    // Empty input is treated as null in state and coerced when applying filters.
    const nextValue = value === '' ? '' : Math.max(0, Number.parseInt(value, 10) || 0);
    setFilters((prev) => ({
      ...prev,
      priceRange: {
        ...prev.priceRange,
        [type]: nextValue,
      },
    }));
  };

  const handlePriceBlur = (type) => {
    setFilters((prev) => {
      const current = prev.priceRange?.[type];
      if (current !== '' && current != null) return prev;

      const fallback = type === 'min' ? 0 : (availableFilters.maxPrice || 100000);
      return {
        ...prev,
        priceRange: {
          ...prev.priceRange,
          [type]: fallback,
        },
      };
    });
  };

  const clearAllFilters = () => {
    setFilters({
      categories: [],
      priceRange: { min: 0, max: availableFilters.maxPrice },
      rating: 0,
      inStock: false,
    });
    setSortBy('popularity');
  };

  useEffect(() => {
    if (!sheet || typeof onRegisterClear !== 'function') return undefined;
    onRegisterClear(clearAllFilters);
    return undefined;
  });

  const hasActiveFilters = () => filters.categories.length > 0
    || filters.inStock
    || sortBy !== 'popularity';

  const filteredCategories = availableFilters.categories.filter((cat) =>
    cat.toLowerCase().includes(categorySearch.toLowerCase())
    || localizeCategoryLabel(cat).toLowerCase().includes(categorySearch.toLowerCase()),
  );

  const visibleCategories = filteredCategories.slice(0, categoryVisibleCount);
  const canShowMore = filteredCategories.length > categoryVisibleCount;

  useEffect(() => {
    setCategoryVisibleCount(6);
  }, [categorySearch]);

  const sortOptions = [
    { value: 'popularity', label: t('category.sort.popularity') },
    { value: 'price-low-high', label: t('category.sort.priceLowHigh') },
    { value: 'price-high-low', label: t('category.sort.priceHighLow') },
    { value: 'newest', label: t('category.sort.newest') },
    { value: 'discount', label: t('category.sort.discount') },
  ];

  const activeSortLabel = sortOptions.find((option) => option.value === sortBy)?.label
    || sortOptions[0].label;

  const priceMaxValue = filters.priceRange.max === '' || filters.priceRange.max == null
    ? availableFilters.maxPrice
    : Number(filters.priceRange.max);
  const priceMinValue = filters.priceRange.min === '' || filters.priceRange.min == null
    ? 0
    : Number(filters.priceRange.min);
  const sheetSections = [
    subcategoryLinks.length > 0
      ? { id: 'type', label: t('category.filterByType'), marked: false }
      : null,
    { id: 'sort', label: t('category.sortBy'), marked: sortBy !== 'popularity' },
    showCategoryFilter && availableFilters.categories.length > 0
      ? { id: 'category', label: t('category.category'), marked: filters.categories.length > 0 }
      : null,
    {
      id: 'price',
      label: t('category.priceRange'),
      marked: priceMinValue > 0 || priceMaxValue < availableFilters.maxPrice,
    },
    { id: 'availability', label: t('category.availability'), marked: Boolean(filters.inStock) },
  ].filter(Boolean);
  const activeSheetSection = sheetSections.some((section) => section.id === sheetSection)
    ? sheetSection
    : sheetSections[0]?.id;

  if (sheet) {
    return (
      <div dir={isArabic ? 'rtl' : 'ltr'} className={`flex min-h-0 flex-1 flex-col bg-white ${className}`.trim()}>
        <div className="flex min-h-0 flex-1 border-t border-slate-200">
          <nav className="w-[32%] shrink-0 overflow-y-auto overscroll-contain bg-[#f4f5f7]" aria-label={t('category.filtersAndSort')}>
            {sheetSections.map((section) => {
              const selected = section.id === activeSheetSection;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setSheetSection(section.id)}
                  className={`relative flex w-full items-center gap-2 px-3 py-3.5 text-[13px] leading-snug ${
                    selected ? 'bg-white font-semibold text-slate-900' : 'text-slate-600'
                  } ${isArabic ? 'text-right' : 'text-left'}`}
                >
                  {selected ? <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-orange-500" /> : null}
                  <span className="min-w-0 flex-1">{section.label}</span>
                  {section.marked ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" /> : null}
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white p-4">
            {activeSheetSection === 'type' ? (
              <nav className="space-y-1">
                {subcategoryLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`block rounded-lg px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-orange-50 hover:text-orange-700 ${isArabic ? 'text-right' : ''}`}
                  >
                    {decodeHtmlEntities(link.name)}
                  </Link>
                ))}
              </nav>
            ) : null}

            {activeSheetSection === 'sort' ? (
              <div className="relative z-30" ref={sortRef}>
                <button
                  type="button"
                  onClick={() => setSortOpen((open) => !open)}
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-sm font-medium shadow-sm transition ${
                    sortOpen
                      ? 'border-orange-400 text-gray-900 ring-2 ring-orange-100'
                      : 'border-gray-200 text-gray-800 hover:border-orange-300'
                  } ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
                >
                  <span className="min-w-0 truncate">{activeSortLabel}</span>
                  <ChevronDown size={16} className={`shrink-0 text-gray-500 transition-transform ${sortOpen ? 'rotate-180 text-orange-600' : ''}`} />
                </button>
                {sortOpen ? (
                  <ul className="mt-2 overflow-hidden rounded-xl border border-orange-100 bg-white shadow-sm" role="listbox" aria-label={t('category.sortBy')}>
                    {sortOptions.map((option) => {
                      const active = sortBy === option.value;
                      return (
                        <li key={option.value}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setSortBy(option.value);
                              setSortOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-sm ${
                              active ? 'bg-orange-50 font-semibold text-orange-700' : 'text-gray-700 hover:bg-slate-50'
                            } ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
                          >
                            <span className="min-w-0 truncate">{option.label}</span>
                            {active ? <Check size={15} className="shrink-0 text-orange-600" strokeWidth={2.5} /> : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {activeSheetSection === 'category' ? (
              <div>
                <div className="relative mb-3">
                  <Search className={`absolute top-1/2 -translate-y-1/2 text-gray-400 ${isArabic ? 'right-3' : 'left-3'}`} size={16} />
                  <input
                    type="text"
                    placeholder={t('category.searchCategories')}
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className={`w-full rounded-lg border border-gray-300 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'pr-9 pl-8 text-right' : 'pl-9 pr-8'}`}
                  />
                  {categorySearch ? (
                    <button
                      type="button"
                      onClick={() => setCategorySearch('')}
                      className={`absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 ${isArabic ? 'left-3' : 'right-3'}`}
                    >
                      <X size={16} />
                    </button>
                  ) : null}
                </div>
                <div className="space-y-2">
                  {visibleCategories.map((category) => (
                    <label
                      key={category}
                      className={`flex cursor-pointer items-center rounded p-1.5 hover:bg-orange-50 ${isArabic ? 'flex-row-reverse gap-2' : 'space-x-2'}`}
                    >
                      <input
                        type="checkbox"
                        checked={filters.categories.includes(category)}
                        onChange={() => handleCheckbox('categories', category)}
                        className="h-4 w-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                      />
                      <span className={`text-sm text-gray-700 ${isArabic ? 'text-right' : ''}`}>{localizeCategoryLabel(category)}</span>
                    </label>
                  ))}
                </div>
                {filteredCategories.length > 0 ? (
                  <div className={`mt-2 ${isArabic ? 'text-right' : ''}`}>
                    {canShowMore ? (
                      <button
                        type="button"
                        onClick={() => setCategoryVisibleCount((prev) => prev + 10)}
                        className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                      >
                        {t('category.showMore', { count: filteredCategories.length - visibleCategories.length })}
                      </button>
                    ) : (
                      filteredCategories.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setCategoryVisibleCount(6)}
                          className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                        >
                          {t('category.showLess')}
                        </button>
                      )
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {activeSheetSection === 'price' ? (
              <div className="space-y-3">
                <div className={`flex items-center gap-3 ${isArabic ? 'flex-row-reverse' : ''}`}>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder={t('category.min')}
                    value={filters.priceRange.min === '' || filters.priceRange.min == null ? '' : filters.priceRange.min}
                    onChange={(e) => handlePriceChange('min', e.target.value)}
                    onBlur={() => handlePriceBlur('min')}
                    className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'text-right' : ''}`}
                  />
                  <span className="text-sm text-gray-500">{t('category.to')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder={t('category.max')}
                    value={filters.priceRange.max === '' || filters.priceRange.max == null ? '' : filters.priceRange.max}
                    onChange={(e) => handlePriceChange('max', e.target.value)}
                    onBlur={() => handlePriceBlur('max')}
                    className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'text-right' : ''}`}
                  />
                </div>
                <div className="px-1">
                  <input
                    type="range"
                    min="0"
                    max={availableFilters.maxPrice}
                    value={filters.priceRange.max}
                    onChange={(e) => handlePriceChange('max', e.target.value)}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-orange-600"
                  />
                  <div className={`mt-1 flex justify-between text-xs text-gray-500 ${isArabic ? 'flex-row-reverse' : ''}`}>
                    <span>AED 0</span>
                    <span>AED {availableFilters.maxPrice}</span>
                  </div>
                </div>
              </div>
            ) : null}

            {activeSheetSection === 'availability' ? (
              <label className={`flex cursor-pointer items-center rounded p-1.5 hover:bg-orange-50 ${isArabic ? 'flex-row-reverse gap-2' : 'space-x-2'}`}>
                <input
                  type="checkbox"
                  checked={filters.inStock}
                  onChange={(e) => setFilters((prev) => ({ ...prev, inStock: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                />
                <span className={`text-sm text-gray-700 ${isArabic ? 'text-right' : ''}`}>{t('category.inStockOnly')}</span>
              </label>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className={
        embedded
          ? `flex w-full min-w-0 flex-col overflow-hidden bg-white ${className}`.trim()
          : `sticky top-40 flex h-fit w-full max-h-[calc(100vh-12rem)] flex-col overflow-visible rounded-xl border border-gray-200 bg-white lg:w-56 ${className}`.trim()
      }
    >
      <div className={`shrink-0 border-b border-gray-100 pb-3 ${embedded ? 'px-0 pt-0' : 'p-4'}`}>
        {subcategoryLinks.length > 0 ? (
          <div className="mb-4 border-b border-gray-200 pb-4">
            <h3 className={`mb-3 text-lg font-bold text-gray-900 ${isArabic ? 'text-right' : ''}`}>
              {t('category.filterByType')}
            </h3>
            <nav className="space-y-1">
              {subcategoryLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`block rounded-lg px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-orange-50 hover:text-orange-700 ${isArabic ? 'text-right' : ''}`}
                >
                  {decodeHtmlEntities(link.name)}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}

        <div className="relative z-30" ref={sortRef}>
          <label className={`mb-2.5 block text-sm font-semibold tracking-normal text-gray-800 ${isArabic ? 'text-right' : ''}`}>
            {t('category.sortBy')}
          </label>
          <button
            type="button"
            onClick={() => setSortOpen((open) => !open)}
            aria-haspopup="listbox"
            aria-expanded={sortOpen}
            className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-sm font-medium shadow-sm transition ${
              sortOpen
                ? 'border-orange-400 text-gray-900 ring-2 ring-orange-100'
                : 'border-gray-200 text-gray-800 hover:border-orange-300 hover:bg-orange-50/40'
            } ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
          >
            <span className="min-w-0 truncate">{activeSortLabel}</span>
            <ChevronDown
              size={16}
              className={`shrink-0 text-gray-500 transition-transform duration-200 ${sortOpen ? 'rotate-180 text-orange-600' : ''}`}
            />
          </button>

          <div
            className={`absolute inset-x-0 top-[calc(100%+6px)] origin-top overflow-hidden rounded-xl border border-orange-100 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.12)] transition-[opacity,transform,visibility] duration-200 ease-out ${
              sortOpen
                ? 'visible translate-y-0 scale-100 opacity-100'
                : 'pointer-events-none invisible -translate-y-1 scale-[0.98] opacity-0'
            }`}
            role="listbox"
            aria-label={t('category.sortBy')}
          >
            <ul className="max-h-64 overflow-y-auto py-1.5">
              {sortOptions.map((option) => {
                const active = sortBy === option.value;
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setSortBy(option.value);
                        setSortOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition ${
                        active
                          ? 'bg-orange-50 font-semibold text-orange-700'
                          : 'text-gray-700 hover:bg-slate-50 hover:text-gray-900'
                      } ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
                    >
                      <span className="min-w-0 truncate">{option.label}</span>
                      {active ? <Check size={15} className="shrink-0 text-orange-600" strokeWidth={2.5} /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto pt-3 ${embedded ? 'px-0' : 'p-4'}`}>
      {hasActiveFilters() ? (
        <div className={`mb-4 flex justify-end ${isArabic ? 'flex-row-reverse' : ''}`}>
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-orange-600 hover:text-orange-700"
          >
            {t('category.clearAll')}
          </button>
        </div>
      ) : null}

      <div className="space-y-5">
        {showCategoryFilter && availableFilters.categories.length > 0 ? (
          <div className="border-b border-gray-200 pb-4">
            <button
              type="button"
              onClick={() => toggleSection('category')}
              className={`flex items-center justify-between w-full font-semibold text-gray-900 mb-3 ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
            >
              {t('category.category')}
              {expandedSections.category ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {expandedSections.category ? (
              <div>
                <div className="relative mb-3">
                  <Search className={`absolute top-1/2 -translate-y-1/2 text-gray-400 ${isArabic ? 'right-3' : 'left-3'}`} size={16} />
                  <input
                    type="text"
                    placeholder={t('category.searchCategories')}
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className={`w-full py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'pr-9 pl-8 text-right' : 'pl-9 pr-8'}`}
                  />
                  {categorySearch ? (
                    <button
                      type="button"
                      onClick={() => setCategorySearch('')}
                      className={`absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 ${isArabic ? 'left-3' : 'right-3'}`}
                    >
                      <X size={16} />
                    </button>
                  ) : null}
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {visibleCategories.map((category) => (
                    <label
                      key={category}
                      className={`flex items-center cursor-pointer hover:bg-orange-50 p-1.5 rounded ${isArabic ? 'flex-row-reverse gap-2' : 'space-x-2'}`}
                    >
                      <input
                        type="checkbox"
                        checked={filters.categories.includes(category)}
                        onChange={() => handleCheckbox('categories', category)}
                        className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                      />
                      <span className={`text-sm text-gray-700 ${isArabic ? 'text-right' : ''}`}>
                        {localizeCategoryLabel(category)}
                      </span>
                    </label>
                  ))}
                </div>

                {filteredCategories.length > 0 ? (
                  <div className={`mt-2 ${isArabic ? 'text-right' : ''}`}>
                    {canShowMore ? (
                      <button
                        type="button"
                        onClick={() => setCategoryVisibleCount((prev) => prev + 10)}
                        className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                      >
                        {t('category.showMore', { count: filteredCategories.length - visibleCategories.length })}
                      </button>
                    ) : (
                      filteredCategories.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setCategoryVisibleCount(6)}
                          className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                        >
                          {t('category.showLess')}
                        </button>
                      )
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="border-b border-gray-200 pb-4">
          <button
            type="button"
            onClick={() => toggleSection('price')}
            className={`mb-3 flex w-full items-center justify-between font-semibold tracking-normal text-gray-900 ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
          >
            {t('category.priceRange')}
            {expandedSections.price ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {expandedSections.price ? (
            <div className="space-y-3">
              <div className={`flex items-center gap-3 ${isArabic ? 'flex-row-reverse' : ''}`}>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder={t('category.min')}
                  value={filters.priceRange.min === '' || filters.priceRange.min == null ? '' : filters.priceRange.min}
                  onChange={(e) => handlePriceChange('min', e.target.value)}
                  onBlur={() => handlePriceBlur('min')}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'text-right' : ''}`}
                />
                <span className="text-gray-500 text-sm">{t('category.to')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder={t('category.max')}
                  value={filters.priceRange.max === '' || filters.priceRange.max == null ? '' : filters.priceRange.max}
                  onChange={(e) => handlePriceChange('max', e.target.value)}
                  onBlur={() => handlePriceBlur('max')}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 ${isArabic ? 'text-right' : ''}`}
                />
              </div>
              <div className="px-1">
                <input
                  type="range"
                  min="0"
                  max={availableFilters.maxPrice}
                  value={filters.priceRange.max}
                  onChange={(e) => handlePriceChange('max', e.target.value)}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-600"
                />
                <div className={`flex justify-between text-xs text-gray-500 mt-1 ${isArabic ? 'flex-row-reverse' : ''}`}>
                  <span>AED 0</span>
                  <span>AED {availableFilters.maxPrice}</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="pb-2">
          <button
            type="button"
            onClick={() => toggleSection('availability')}
            className={`flex items-center justify-between w-full font-semibold text-gray-900 mb-3 ${isArabic ? 'flex-row-reverse text-right' : 'text-left'}`}
          >
            {t('category.availability')}
            {expandedSections.availability ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {expandedSections.availability ? (
            <label className={`flex items-center cursor-pointer hover:bg-orange-50 p-1.5 rounded ${isArabic ? 'flex-row-reverse gap-2' : 'space-x-2'}`}>
              <input
                type="checkbox"
                checked={filters.inStock}
                onChange={(e) => setFilters((prev) => ({ ...prev, inStock: e.target.checked }))}
                className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
              />
              <span className={`text-sm text-gray-700 ${isArabic ? 'text-right' : ''}`}>
                {t('category.inStockOnly')}
              </span>
            </label>
          ) : null}
        </div>
      </div>
      </div>
    </div>
  );
}
