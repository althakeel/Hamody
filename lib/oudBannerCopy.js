export const DEFAULT_OUD_BANNER_COPY = {
  introTitle: 'Bhakoor burner collection',
  introTitleAr: 'تشكيلة مبخرة البخور',
  introSub: 'Heritage burners that turn every scent into a centerpiece for the home and majlis.',
  introSubAr: 'مباخر تراثية تحوّل كل رائحة إلى قطعة محورية في البيت والمجلس.',
  introCta: 'Explore the collection',
  introCtaAr: 'تسوق التشكيلة',
  word: 'BHAKOOR BURNER',
  wordAr: 'مبخرة البخور',
  beat1Title: 'Heritage art',
  beat1TitleAr: 'فن تراثي',
  beat1Sub: 'Hand-finished burners for oud and bakhoor.',
  beat1SubAr: 'مباخر مشغولة يدوياً للعود والبخور.',
  beat2Title: 'Festive warmth',
  beat2TitleAr: 'دفء المناسبات',
  beat2Sub: 'Smoke that fills the majlis, slowly.',
  beat2SubAr: 'دخان يملأ المجلس بهدوء.',
  beat3Title: 'A courtyard ritual',
  beat3TitleAr: 'طقس الفناء',
  beat3Sub: 'Light the burner and let the scent settle.',
  beat3SubAr: 'أشعل المبخرة ودع الرائحة تستقر.',
  beat4Title: 'Turn every scent into a centerpiece',
  beat4TitleAr: 'كل رائحة تصبح قطعة محورية',
  beat4Sub: 'Heritage art, festive warmth.',
  beat4SubAr: 'فن تراثي، ودفء احتفالي.',
  ctaTitle: 'Bhakoor burner',
  ctaTitleAr: 'مبخرة البخور',
  ctaSub: 'Explore the collection',
  ctaSubAr: 'تسوق التشكيلة',
  mobileSlide1Title: 'Heritage burners',
  mobileSlide1TitleAr: 'مباخر تراثية',
  mobileSlide1Sub: 'Hand-finished pieces for home and majlis.',
  mobileSlide1SubAr: 'قطع يدوية للبيت والمجلس.',
  mobileSlide2Title: 'Courtyard ritual',
  mobileSlide2TitleAr: 'طقس الفناء',
  mobileSlide2Sub: 'Light the burner. Let the scent settle.',
  mobileSlide2SubAr: 'أشعل المبخرة ودع الرائحة تستقر.',
  mobileCta: 'Shop Now',
  mobileCtaAr: 'تسوق الآن',
};

function cleanText(value, fallback, max = 160) {
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

export function normalizeOudBannerCopy(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const next = {};
  for (const [key, fallback] of Object.entries(DEFAULT_OUD_BANNER_COPY)) {
    next[key] = cleanText(source[key], fallback, key === 'word' || key === 'wordAr' ? 40 : 160);
  }
  return next;
}

export function pickOudBannerText(copy, key, isArabic) {
  const settings = normalizeOudBannerCopy(copy);
  if (isArabic) return settings[`${key}Ar`] || settings[key] || '';
  return settings[key] || '';
}
