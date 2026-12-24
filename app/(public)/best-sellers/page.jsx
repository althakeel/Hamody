'use client';

import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { badge: 'Best Seller' };

export default function BestSellersPage() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.bestSellers')}
      subtitle={t('catalog.bestSellersSubtitle')}
      emptyText={t('catalog.bestSellersEmpty')}
      preset={PRESET}
    />
  );
}
