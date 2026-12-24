'use client';

import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { maxPrice: 499 };
const INITIAL_FILTERS = {
  categories: [],
  priceRange: { min: 0, max: 499 },
  rating: 0,
  inStock: false,
  sortBy: 'newest',
};

export default function Under499Page() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.under499')}
      subtitle={t('catalog.under499Subtitle')}
      emptyText={t('catalog.under499Empty')}
      preset={PRESET}
      initialFilters={INITIAL_FILTERS}
    />
  );
}
