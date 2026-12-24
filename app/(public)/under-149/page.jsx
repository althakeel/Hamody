'use client';

import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { maxPrice: 149 };
const INITIAL_FILTERS = {
  categories: [],
  priceRange: { min: 0, max: 149 },
  rating: 0,
  inStock: false,
  sortBy: 'newest',
};

export default function Under149Page() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.under149')}
      subtitle={t('catalog.under149Subtitle')}
      emptyText={t('catalog.under149Empty')}
      preset={PRESET}
      initialFilters={INITIAL_FILTERS}
    />
  );
}
