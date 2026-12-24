'use client';

import BackendFilteredCatalog from '@/components/BackendFilteredCatalog';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const PRESET = { tag: 'clearance' };

export default function ClearanceSalePage() {
  const { t } = useStorefrontI18n();
  return (
    <BackendFilteredCatalog
      title={t('catalog.clearance')}
      subtitle={t('catalog.clearanceSubtitle')}
      emptyText={t('catalog.clearanceEmpty')}
      preset={PRESET}
    />
  );
}
