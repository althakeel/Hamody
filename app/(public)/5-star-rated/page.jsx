'use client';

import { StarIcon } from 'lucide-react';
import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { minRating: 4 };
const INITIAL_FILTERS = {
  categories: [],
  priceRange: { min: 0, max: 100000 },
  rating: 4,
  inStock: false,
  sortBy: 'rating',
};

export default function FiveStarRated() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.fiveStar')}
      subtitle={t('catalog.fiveStarSubtitle')}
      emptyText={t('catalog.fiveStarEmpty')}
      preset={PRESET}
      initialFilters={INITIAL_FILTERS}
      headerExtra={(
        <div className="mb-3 flex">
          {[...Array(5)].map((_, index) => (
            <StarIcon key={index} size={32} fill="#FFA500" className="text-orange-500" />
          ))}
        </div>
      )}
    />
  );
}
