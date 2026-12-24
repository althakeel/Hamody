export const DEFAULT_HOME_SECTION_COPY = {
  collectionsKicker: 'Collections',
  collectionsKickerAr: 'المجموعات',
  collectionsTitle: 'Choose Your Adventure',
  collectionsTitleAr: 'اختر مغامرتك',
  collectionsDiscover: 'Discover',
  collectionsDiscoverAr: 'اكتشف',
  recommendedEyebrow: 'Curated for you',
  recommendedEyebrowAr: 'مختارة لك',
  recommendedTitle: 'Recommended for You',
  recommendedTitleAr: 'موصى به لك',
  recommendedSubtitle: 'Hand-picked products from our store collection',
  recommendedSubtitleAr: 'منتجات مختارة من مجموعتنا',
  recentEyebrow: 'Your History',
  recentEyebrowAr: 'سجلك',
  recentTitle: 'Recently Viewed',
  recentTitleAr: 'شوهد مؤخرًا',
  recentSubtitle: 'Products you looked at recently',
  recentSubtitleAr: 'المنتجات التي شاهدتها مؤخرًا',
};

function cleanText(value, fallback, max = 120) {
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

export function normalizeHomeSectionCopy(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const next = {};
  for (const [key, fallback] of Object.entries(DEFAULT_HOME_SECTION_COPY)) {
    next[key] = cleanText(source[key], fallback, key.toLowerCase().includes('subtitle') ? 180 : 80);
  }
  return next;
}

export function pickHomeSectionCopy(copy, key, isArabic) {
  const settings = normalizeHomeSectionCopy(copy);
  if (isArabic) return settings[`${key}Ar`] || settings[key] || '';
  return settings[key] || '';
}
