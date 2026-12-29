import {
  TRADITIONAL_CAMPAIGN_PAGE_COLORS,
  TRADITIONAL_CAMPAIGN_PAGE_DESIGN,
} from '@/lib/emailCampaignPageHelpers';

export const TRADITIONAL_SECTION_STYLE = {
  backgroundColor: '',
  textColor: '',
  alignment: 'center',
  padding: 0,
  contentWidth: 'full',
};

const grid = { gridColumns: 4, tabletGridColumns: 3, mobileGridColumns: 2, gridGap: 24, productIds: [] };
const image = { type: 'image', imageUrl: '', imageUrlAr: '', linkUrl: '', alt: '', imageFit: 'cover' };

export const TRADITIONAL_LANDING_TEMPLATE = {
  id: 'traditional',
  label: 'Traditional heritage',
  description: 'Sadu patterns, arched banners, and warm desert colors',
  page: {
    title: 'Heritage Collection',
    titleAr: 'مجموعة التراث',
    subtitle: 'Timeless pieces inspired by the warmth of Arabian hospitality.',
    subtitleAr: 'قطع خالدة مستوحاة من دفء الضيافة العربية.',
    design: TRADITIONAL_CAMPAIGN_PAGE_DESIGN,
    ...TRADITIONAL_CAMPAIGN_PAGE_COLORS,
  },
  sections: [
    { type: 'bannerSlider', slides: [] },
    {
      type: 'textBlock',
      heading: 'Rooted in tradition',
      headingAr: 'أصالة متجذرة',
      content: 'A collection chosen to bring the spirit of the majlis and the desert into every gathering.',
      contentAr: 'مجموعة مختارة لتنقل روح المجلس والصحراء إلى كل لقاء.',
      textSize: 'large',
      style: { ...TRADITIONAL_SECTION_STYLE, contentWidth: 'narrow' },
    },
    { type: 'productGrid', title: 'Signature pieces', titleAr: 'قطع مختارة', ...grid },
    image,
    image,
    {
      type: 'textBlock',
      heading: 'The spirit of hospitality',
      headingAr: 'روح الضيافة',
      content: 'From the first cup of coffee to long evenings together, find everything that makes a gathering memorable.',
      contentAr: 'من أول فنجان قهوة إلى أمسيات طويلة معًا، اكتشف كل ما يجعل اللقاء ذكرى لا تُنسى.',
      textSize: 'medium',
      style: { ...TRADITIONAL_SECTION_STYLE, backgroundColor: '#3b2416', textColor: '#f7efe1', padding: 48 },
    },
    { type: 'productGrid', title: 'Explore the collection', titleAr: 'اكتشف المجموعة', ...grid },
    { type: 'button', label: 'Shop all products', labelAr: 'تسوق جميع المنتجات', url: '/shop', variant: 'solid', size: 'large' },
  ].map((section) => ({ style: TRADITIONAL_SECTION_STYLE, ...section })),
};
