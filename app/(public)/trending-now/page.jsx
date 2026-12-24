'use client';

import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { badge: 'Hot Deal' };

export default function TrendingNowPage() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.trending')}
      subtitle={t('catalog.trendingSubtitle')}
      emptyText={t('catalog.trendingEmpty')}
      preset={PRESET}
    />
  );
}
