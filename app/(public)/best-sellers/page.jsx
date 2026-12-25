'use client';

import { useEffect, useState } from 'react';
import ProductCard from '@/components/ProductCard';
import { localizeField } from '@/lib/storefrontLanguage';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { filterStorefrontInStockProducts } from '@/lib/productVisibility';

export default function BestSellersPage() {
  const { language, isArabic, t } = useStorefrontI18n();
  const [products, setProducts] = useState([]);
  const [section, setSection] = useState({
    sectionTitle: '',
    sectionTitleAr: '',
    sectionDescription: '',
    sectionDescriptionAr: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/store/featured-products?includeProducts=true&scope=all', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : {}))
      .then((data) => {
        if (cancelled) return;
        const list = filterStorefrontInStockProducts(
          (Array.isArray(data?.products) ? data.products : []).filter((product) => product?.published !== false),
        );
        setProducts(list);
        setSection({
          sectionTitle: data?.sectionTitle || '',
          sectionTitleAr: data?.sectionTitleAr || '',
          sectionDescription: data?.sectionDescription || '',
          sectionDescriptionAr: data?.sectionDescriptionAr || '',
        });
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const title = localizeField(section, 'sectionTitle', language) || t('catalog.bestSellers');
  const subtitle = localizeField(section, 'sectionDescription', language) || t('catalog.bestSellersSubtitle');

  return (
    <div className="min-h-screen bg-gray-50" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="mb-2 text-3xl font-bold text-gray-900">{title}</h1>
          {subtitle ? <p className="text-gray-600">{subtitle}</p> : null}
        </div>
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className="aspect-[3/4] animate-pulse rounded-lg border border-gray-200 bg-white" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-lg border border-gray-200 bg-white py-16 text-center">
            <p className="text-lg text-gray-500">{t('catalog.bestSellersEmpty')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-3 md:grid-cols-3 lg:grid-cols-5">
            {products.map((product, index) => (
              <ProductCard key={product._id || product.slug || index} product={product} priorityImages={index < 5} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
