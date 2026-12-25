export const DEFAULT_OUD_BANNER_IMAGES = {
  slide1: {
    image: '/banners/hamody-oud-studio.webp',
    tabletImage: '',
    mobileImage: '',
    imageAr: '',
    tabletImageAr: '',
    mobileImageAr: '',
  },
  slide2: {
    image: '/banners/hamody-oud-courtyard.webp',
    tabletImage: '',
    mobileImage: '',
    imageAr: '',
    tabletImageAr: '',
    mobileImageAr: '',
  },
};

function cleanImage(value, fallback = '') {
  const image = String(value ?? '').trim()
    .replace('/banners/hamody-oud-studio.jpg', '/banners/hamody-oud-studio.webp')
    .replace('/banners/hamody-oud-courtyard.jpg', '/banners/hamody-oud-courtyard.webp');
  if (!image) return fallback;
  if (image.startsWith('/') || /^https?:\/\//i.test(image)) return image.slice(0, 800);
  return fallback;
}

function normalizeSlide(raw, fallback) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    image: cleanImage(source.image, fallback.image),
    tabletImage: cleanImage(source.tabletImage, ''),
    mobileImage: cleanImage(source.mobileImage, ''),
    imageAr: cleanImage(source.imageAr, ''),
    tabletImageAr: cleanImage(source.tabletImageAr, ''),
    mobileImageAr: cleanImage(source.mobileImageAr, ''),
  };
}

export function normalizeOudBannerImages(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    slide1: normalizeSlide(source.slide1, DEFAULT_OUD_BANNER_IMAGES.slide1),
    slide2: normalizeSlide(source.slide2, DEFAULT_OUD_BANNER_IMAGES.slide2),
  };
}

export function pickOudBannerImage(slide, { isArabic = false, device = 'desktop' } = {}) {
  const desktop = (isArabic && slide?.imageAr) || slide?.image || slide?.imageAr || '';
  const tablet = (isArabic && slide?.tabletImageAr) || slide?.tabletImage || slide?.tabletImageAr || desktop;
  const mobile = (isArabic && slide?.mobileImageAr) || slide?.mobileImage || slide?.mobileImageAr || tablet;
  if (device === 'mobile') return mobile;
  if (device === 'tablet') return tablet;
  return desktop;
}
