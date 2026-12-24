export const DEFAULT_HOME_PROMO_CARDS = {
  enabled: true,
  title: 'Explore More',
  titleAr: 'استكشف المزيد',
  cards: [
    {
      id: 'arrivals',
      enabled: true,
      href: '/slider/new-arrivals',
      image: '/banners/home-card-new-arrivals.webp',
      tabletImage: '',
      mobileImage: '',
      imageAr: '',
      tabletImageAr: '',
      mobileImageAr: '',
      label: 'New Arrivals',
      labelAr: 'وصل حديثاً',
    },
    {
      id: 'offers',
      enabled: true,
      href: '/slider/special-offers',
      image: '/banners/home-card-special-offers.webp',
      tabletImage: '',
      mobileImage: '',
      imageAr: '',
      tabletImageAr: '',
      mobileImageAr: '',
      label: 'Special Offers',
      labelAr: 'عروض خاصة',
    },
  ],
};

function cleanText(value, fallback = '', max = 80) {
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

function cleanHref(value, fallback = '/') {
  const href = String(value ?? '').trim();
  if (!href) return fallback;
  if (href.startsWith('/') || /^https?:\/\//i.test(href)) return href.slice(0, 400);
  return fallback;
}

function cleanImage(value, fallback = '') {
  const image = String(value ?? '').trim();
  if (!image) return fallback;
  if (image.startsWith('/') || /^https?:\/\//i.test(image)) return image.slice(0, 800);
  return fallback;
}

function normalizeCard(raw, fallback) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    id: cleanText(source.id, fallback.id, 40) || fallback.id,
    enabled: typeof source.enabled === 'boolean' ? source.enabled : fallback.enabled,
    href: cleanHref(source.href, fallback.href),
    image: cleanImage(source.image, fallback.image),
    tabletImage: cleanImage(source.tabletImage, ''),
    mobileImage: cleanImage(source.mobileImage, ''),
    imageAr: cleanImage(source.imageAr, ''),
    tabletImageAr: cleanImage(source.tabletImageAr, ''),
    mobileImageAr: cleanImage(source.mobileImageAr, ''),
    label: cleanText(source.label, fallback.label, 60),
    labelAr: cleanText(source.labelAr, fallback.labelAr, 60),
  };
}

export function normalizeHomePromoCards(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const savedCards = Array.isArray(source.cards) ? source.cards : [];
  const cards = DEFAULT_HOME_PROMO_CARDS.cards.map((fallback, index) => {
    const match = savedCards.find((card) => String(card?.id || '') === fallback.id) || savedCards[index];
    return normalizeCard(match, fallback);
  });

  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : DEFAULT_HOME_PROMO_CARDS.enabled,
    title: cleanText(source.title, DEFAULT_HOME_PROMO_CARDS.title, 60),
    titleAr: cleanText(source.titleAr, DEFAULT_HOME_PROMO_CARDS.titleAr, 60),
    cards,
  };
}

export function homePromoCardHasImage(card) {
  return Boolean(
    card?.image
    || card?.tabletImage
    || card?.mobileImage
    || card?.imageAr
    || card?.tabletImageAr
    || card?.mobileImageAr,
  );
}

export function pickHomePromoCardImage(card, { isArabic = false, device = 'desktop' } = {}) {
  const desktop = (isArabic && card?.imageAr) || card?.image || card?.imageAr || '';
  const tablet = (isArabic && card?.tabletImageAr) || card?.tabletImage || card?.tabletImageAr || desktop;
  const mobile = (isArabic && card?.mobileImageAr) || card?.mobileImage || card?.mobileImageAr || tablet;
  if (device === 'mobile') return mobile;
  if (device === 'tablet') return tablet;
  return desktop;
}

export function visibleHomePromoCards(raw) {
  const settings = normalizeHomePromoCards(raw);
  if (!settings.enabled) return { ...settings, cards: [] };
  return {
    ...settings,
    cards: settings.cards.filter((card) => card.enabled && homePromoCardHasImage(card)),
  };
}
