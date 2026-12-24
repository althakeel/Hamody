import mongoose from 'mongoose'

const TopBarItemSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true },
    title: { type: String, trim: true, default: '' },
    subtitle: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: '' },
    href: { type: String, trim: true, default: '' },
    action: { type: String, trim: true, default: '' }
  },
  { _id: false }
)

const ShowcaseLocaleImageFields = {
  tabletImage: { type: String, trim: true, default: '' },
  mobileImage: { type: String, trim: true, default: '' },
  imageAr: { type: String, trim: true, default: '' },
  tabletImageAr: { type: String, trim: true, default: '' },
  mobileImageAr: { type: String, trim: true, default: '' },
}

const BannerSliderItemSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    ...ShowcaseLocaleImageFields,
    link: { type: String, trim: true, default: '/shop' },
    linkType: { type: String, trim: true, default: '' },
    targetBlank: { type: Boolean, default: false },
    alt: { type: String, trim: true, default: '' }
  },
  { _id: false }
)

const ProductBannerSchema = new mongoose.Schema(
  {
    image: { type: String, trim: true, default: '' },
    ...ShowcaseLocaleImageFields,
    title: { type: String, trim: true, default: 'Product Title' },
    subtitle: { type: String, trim: true, default: 'Order now' },
    buttonText: { type: String, trim: true, default: 'Order now' },
    link: { type: String, trim: true, default: '/shop' },
    linkType: { type: String, trim: true, default: '' },
    targetBlank: { type: Boolean, default: false }
  },
  { _id: false }
)

const defaultBannerSliderItems = [
  { id: 'banner-slider-1', image: '', link: '/category/sofas', alt: 'Banner 1' },
  { id: 'banner-slider-2', image: '', link: '/category/beds', alt: 'Banner 2' }
]

const defaultSecondaryBannerSliderItems = [
  { id: 'secondary-banner-slider-1', image: '', link: '/shop', alt: 'Lower Banner 1' },
  { id: 'secondary-banner-slider-2', image: '', link: '/shop', alt: 'Lower Banner 2' }
]

const FrontPromoCardSchema = new mongoose.Schema(
  {
    image: { type: String, trim: true, default: '' },
    link: { type: String, trim: true, default: '' },
    alt: { type: String, trim: true, default: '' },
  },
  { _id: false }
)

const defaultProductBanners = [
  { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
  { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
  { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
  { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' }
]

const StorePreferenceSchema = new mongoose.Schema(
  {
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, unique: true },
    topBar: {
      enabled: { type: Boolean, default: true },
      countdownLabel: { type: String, trim: true, default: 'HURRY UP !' },
      countdownEnd: { type: Date, default: null },
      items: {
        type: [TopBarItemSchema],
        default: [
          { id: 'shipping', title: 'Fast Delivery', subtitle: 'Across the UAE', icon: 'truck' },
          { id: 'policy', title: 'Up to 90 days*', subtitle: 'Price adjustment', icon: 'bell' },
          { id: 'rewards', title: 'Signup Rewards', subtitle: '100 Coins + Free Coupons', icon: 'gift', action: 'signup' }
        ]
      }
    },
    shopShowcase: {
      enabled: { type: Boolean, default: true },
      featuredSectionTitle: { type: String, trim: true, default: 'Craziest sale of the year!' },
      featuredSectionDescription: { type: String, trim: true, default: "Grab the best deals before they're gone!" },
      mainBannerEnabled: { type: Boolean, default: false },
      topBannerEnabled: { type: Boolean, default: true },
      bottomBannerEnabled: { type: Boolean, default: true },
      fullWidthBannerEnabled: { type: Boolean, default: false },
      mainBannerImage: { type: String, trim: true, default: '' },
      mainBannerTitle: { type: String, trim: true, default: '' },
      mainBannerTitleEnabled: { type: Boolean, default: true },
      mainBannerSubtitle: { type: String, trim: true, default: '' },
      mainBannerSubtitleEnabled: { type: Boolean, default: true },
      mainBannerCtaText: { type: String, trim: true, default: '' },
      mainBannerCtaEnabled: { type: Boolean, default: true },
      mainBannerLink: { type: String, trim: true, default: '/shop' },
      mainBannerLeftColor: { type: String, trim: true, default: '#00112b' },
      mainBannerRightColor: { type: String, trim: true, default: '#00112b' },
      mainBannerTitleColor: { type: String, trim: true, default: '#ffffff' },
      mainBannerSubtitleColor: { type: String, trim: true, default: '#e5e7eb' },
      mainBannerCtaBgColor: { type: String, trim: true, default: '#ef2d2d' },
      mainBannerCtaTextColor: { type: String, trim: true, default: '#ffffff' },
      mainBannerDesktopHeight: { type: Number, default: 320 },
      mainBannerMobileHeight: { type: Number, default: 100 },
      sectionTitle: { type: String, trim: true, default: 'More Reasons to Shop' },
      leftBlockBadgeText: { type: String, trim: true, default: '' },
      leftBlockSource: { type: String, enum: ['category', 'product'], default: 'category' },
      dealsTitle: { type: String, trim: true, default: 'MEGA DEALS' },
      countdownEnd: { type: Date, default: null },
      categoryIds: { type: [String], default: [] },
      sectionProductIds: { type: [String], default: [] },
      productIds: { type: [String], default: [] },
      topBannerImage: { type: String, trim: true, default: '' },
      topBannerTitle: { type: String, trim: true, default: 'SUPER SAVES FOR SUMMER' },
      topBannerTitleEnabled: { type: Boolean, default: true },
      topBannerSubtitle: { type: String, trim: true, default: '' },
      topBannerSubtitleEnabled: { type: Boolean, default: true },
      topBannerCtaText: { type: String, trim: true, default: 'Order now' },
      topBannerCtaEnabled: { type: Boolean, default: true },
      topBannerCtaBgColor: { type: String, trim: true, default: '#ef2d2d' },
      topBannerCtaTextColor: { type: String, trim: true, default: '#ffffff' },
      topBannerLink: { type: String, trim: true, default: '/shop' },
      topBannerSliderEnabled: { type: Boolean, default: true },
      topBannerSliderInterval: { type: Number, default: 4000 },
      topBannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: [],
      },
      bottomBannerImage: { type: String, trim: true, default: '' },
      bottomBannerTitle: { type: String, trim: true, default: 'Shop Now. Pay Later. Ready for Summer.' },
      bottomBannerTitleEnabled: { type: Boolean, default: true },
      bottomBannerSubtitle: { type: String, trim: true, default: '' },
      bottomBannerSubtitleEnabled: { type: Boolean, default: true },
      bottomBannerCtaText: { type: String, trim: true, default: 'Shop Now' },
      bottomBannerCtaEnabled: { type: Boolean, default: true },
      bottomBannerCtaBgColor: { type: String, trim: true, default: '#ef2d2d' },
      bottomBannerCtaTextColor: { type: String, trim: true, default: '#ffffff' },
      bottomBannerLink: { type: String, trim: true, default: '/shop' },
      bottomBannerSliderEnabled: { type: Boolean, default: true },
      bottomBannerSliderInterval: { type: Number, default: 4000 },
      bottomBannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: [],
      },
      fullWidthBannerImage: { type: String, trim: true, default: '' },
      fullWidthBannerTitle: { type: String, trim: true, default: '' },
      fullWidthBannerTitleEnabled: { type: Boolean, default: false },
      fullWidthBannerSubtitle: { type: String, trim: true, default: '' },
      fullWidthBannerSubtitleEnabled: { type: Boolean, default: false },
      fullWidthBannerCtaText: { type: String, trim: true, default: '' },
      fullWidthBannerCtaEnabled: { type: Boolean, default: false },
      fullWidthBannerCtaBgColor: { type: String, trim: true, default: '#ef2d2d' },
      fullWidthBannerCtaTextColor: { type: String, trim: true, default: '#ffffff' },
      fullWidthBannerLink: { type: String, trim: true, default: '/shop' },
      fullWidthBannerSliderEnabled: { type: Boolean, default: true },
      fullWidthBannerSliderInterval: { type: Number, default: 4000 },
      fullWidthBannerDesktopHeight: { type: Number, default: 400 },
      fullWidthBannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: [],
      },
      lowerFullWidthBannerEnabled: { type: Boolean, default: false },
      lowerFullWidthBannerImage: { type: String, trim: true, default: '' },
      lowerFullWidthBannerTitle: { type: String, trim: true, default: '' },
      lowerFullWidthBannerTitleEnabled: { type: Boolean, default: false },
      lowerFullWidthBannerSubtitle: { type: String, trim: true, default: '' },
      lowerFullWidthBannerSubtitleEnabled: { type: Boolean, default: false },
      lowerFullWidthBannerCtaText: { type: String, trim: true, default: '' },
      lowerFullWidthBannerCtaEnabled: { type: Boolean, default: false },
      lowerFullWidthBannerCtaBgColor: { type: String, trim: true, default: '#ef2d2d' },
      lowerFullWidthBannerCtaTextColor: { type: String, trim: true, default: '#ffffff' },
      lowerFullWidthBannerLink: { type: String, trim: true, default: '/shop' },
      lowerFullWidthBannerSliderEnabled: { type: Boolean, default: true },
      lowerFullWidthBannerSliderInterval: { type: Number, default: 4000 },
      lowerFullWidthBannerDesktopHeight: { type: Number, default: 200 },
      lowerFullWidthBannerRadius: { type: Number, default: 0 },
      lowerFullWidthBannerBorderWidth: { type: Number, default: 0 },
      lowerFullWidthBannerBorderColor: { type: String, trim: true, default: '#e5e7eb' },
      fullWidthBannerTopSpace: { type: Number, default: 0 },
      fullWidthBannerGap: { type: Number, default: 12 },
      bannerArrowStyle: { type: String, trim: true, default: 'circle' },
      bannerArrowColor: { type: String, trim: true, default: '#0f172a' },
      bannerArrowBgColor: { type: String, trim: true, default: '#ffffff' },
      bannerArrowSize: { type: String, trim: true, default: 'md' },
      bannerArrowHover: { type: String, trim: true, default: 'grow' },
      bannerArrowHoverColor: { type: String, trim: true, default: '#ffffff' },
      bannerArrowHoverBgColor: { type: String, trim: true, default: '#0f172a' },
      lowerFullWidthBannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: [],
      },
      productBanners: {
        type: [ProductBannerSchema],
        default: defaultProductBanners
      },
      frontPromoCards: {
        type: [FrontPromoCardSchema],
        default: [],
      },
      bannerSliderEnabled: { type: Boolean, default: true },
      bannerSliderDesktopInterval: { type: Number, default: 4000 },
      bannerSliderMobileInterval: { type: Number, default: 3000 },
      bannerSliderDesktopHeight: { type: Number, default: 220 },
      bannerSliderMobileHeight: { type: Number, default: 120 },
      bannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: defaultBannerSliderItems
      },
      secondaryBannerSliderEnabled: { type: Boolean, default: true },
      secondaryBannerSliderDesktopInterval: { type: Number, default: 4000 },
      secondaryBannerSliderMobileInterval: { type: Number, default: 3000 },
      secondaryBannerSliderDesktopHeight: { type: Number, default: 220 },
      secondaryBannerSliderMobileHeight: { type: Number, default: 120 },
      secondaryBannerSliderPlacement: { type: String, enum: ['above_top_deals', 'below_top_deals', 'below_small_banners'], default: 'above_top_deals' },
      secondaryBannerBackgroundColor: { type: String, trim: true, default: '' },
      secondaryBannerBackgroundWidth: { type: Number, default: 0 },
      secondaryBannerBackgroundHeight: { type: Number, default: 0 },
      secondaryBannerSliderItems: {
        type: [BannerSliderItemSchema],
        default: defaultSecondaryBannerSliderItems
      },
      brandsBannerEnabled: { type: Boolean, default: false },
      brandsBannerHidden: { type: Boolean, default: false },
      brandsBannerDesktopInterval: { type: Number, default: 4000 },
      brandsBannerMobileInterval: { type: Number, default: 3000 },
      brandsBannerDesktopHeight: { type: Number, default: 220 },
      brandsBannerMobileHeight: { type: Number, default: 120 },
      brandsBannerItems: {
        type: [BannerSliderItemSchema],
        default: [],
      },
      brandsBannerCategoryIds: { type: [String], default: [] },
      brandsBannerProductIds: { type: [String], default: [] },
      brandsBannerProductsTitle: { type: String, trim: true, default: '' },
      brandsBannerProductsTitleAr: { type: String, trim: true, default: '' },
      oudBannerCopy: { type: mongoose.Schema.Types.Mixed, default: {} },
      oudBannerImages: { type: mongoose.Schema.Types.Mixed, default: {} },
      brandsBannerColumns: { type: Number, default: 6 },
      brandsBannerRows: { type: Number, default: 3 },
      referralRewardCoins: { type: Number, default: 25 }
    },
    signinModal: {
      sideImage: { type: String, trim: true, default: '' },
      sideImageLink: { type: String, trim: true, default: '' },
      sideImageClickable: { type: Boolean, default: false },
      showCtaButton: { type: Boolean, default: false },
      ctaButtonText: { type: String, trim: true, default: 'Shop Now' },
      ctaButtonLink: { type: String, trim: true, default: '/shop' },
    },
    /** Mobile app design only (four home banner sections) — not shown on the website */
    mobileFeatures: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    appearanceSections: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    checkoutAlert: {
      enabled: { type: Boolean, default: false },
      title: { type: String, trim: true, default: 'Delivery notice' },
      titleAr: { type: String, trim: true, default: 'تنبيه التوصيل' },
      message: { type: String, trim: true, default: '' },
      messageAr: { type: String, trim: true, default: '' },
      showOnCheckout: { type: Boolean, default: true },
    },
    partnerImport: {
      baseUrl: { type: String, trim: true, default: 'https://www.store1920.com' },
      apiKey: { type: String, default: '' },
      lastCategorySyncAt: { type: Date, default: null },
      lastProductSyncAt: { type: Date, default: null },
      lastSummary: { type: String, trim: true, default: '' },
    },
  },
  { timestamps: true }
)

StorePreferenceSchema.index({ updatedAt: -1 })

const StorePreferenceModel = mongoose.models.StorePreference || mongoose.model('StorePreference', StorePreferenceSchema)

const missingShopShowcasePaths = {}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerEnabled')) {
  missingShopShowcasePaths.topBannerEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerEnabled')) {
  missingShopShowcasePaths.bottomBannerEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerEnabled')) {
  missingShopShowcasePaths.fullWidthBannerEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.mainBannerTitleEnabled')) {
  missingShopShowcasePaths.mainBannerTitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.mainBannerSubtitleEnabled')) {
  missingShopShowcasePaths.mainBannerSubtitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.mainBannerCtaEnabled')) {
  missingShopShowcasePaths.mainBannerCtaEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.mainBannerDesktopHeight')) {
  missingShopShowcasePaths.mainBannerDesktopHeight = { type: Number, default: 320 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.mainBannerMobileHeight')) {
  missingShopShowcasePaths.mainBannerMobileHeight = { type: Number, default: 100 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderEnabled')) {
  missingShopShowcasePaths.bannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderDesktopInterval')) {
  missingShopShowcasePaths.bannerSliderDesktopInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderMobileInterval')) {
  missingShopShowcasePaths.bannerSliderMobileInterval = { type: Number, default: 3000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderDesktopHeight')) {
  missingShopShowcasePaths.bannerSliderDesktopHeight = { type: Number, default: 220 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderMobileHeight')) {
  missingShopShowcasePaths.bannerSliderMobileHeight = { type: Number, default: 120 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.leftBlockBadgeText')) {
  missingShopShowcasePaths.leftBlockBadgeText = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerSliderItems')) {
  missingShopShowcasePaths.bannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: defaultBannerSliderItems
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.productBanners')) {
  missingShopShowcasePaths.productBanners = {
    type: [ProductBannerSchema],
    default: defaultProductBanners
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.frontPromoCards')) {
  missingShopShowcasePaths.frontPromoCards = {
    type: [FrontPromoCardSchema],
    default: [],
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderEnabled')) {
  missingShopShowcasePaths.secondaryBannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderDesktopInterval')) {
  missingShopShowcasePaths.secondaryBannerSliderDesktopInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderMobileInterval')) {
  missingShopShowcasePaths.secondaryBannerSliderMobileInterval = { type: Number, default: 3000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderDesktopHeight')) {
  missingShopShowcasePaths.secondaryBannerSliderDesktopHeight = { type: Number, default: 220 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderMobileHeight')) {
  missingShopShowcasePaths.secondaryBannerSliderMobileHeight = { type: Number, default: 120 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderPlacement')) {
  missingShopShowcasePaths.secondaryBannerSliderPlacement = { type: String, enum: ['above_top_deals', 'below_top_deals', 'below_small_banners'], default: 'above_top_deals' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerBackgroundColor')) {
  missingShopShowcasePaths.secondaryBannerBackgroundColor = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerBackgroundWidth')) {
  missingShopShowcasePaths.secondaryBannerBackgroundWidth = { type: Number, default: 0 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerBackgroundHeight')) {
  missingShopShowcasePaths.secondaryBannerBackgroundHeight = { type: Number, default: 0 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.secondaryBannerSliderItems')) {
  missingShopShowcasePaths.secondaryBannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: defaultSecondaryBannerSliderItems
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerEnabled')) {
  missingShopShowcasePaths.brandsBannerEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerHidden')) {
  missingShopShowcasePaths.brandsBannerHidden = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerDesktopInterval')) {
  missingShopShowcasePaths.brandsBannerDesktopInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerMobileInterval')) {
  missingShopShowcasePaths.brandsBannerMobileInterval = { type: Number, default: 3000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerDesktopHeight')) {
  missingShopShowcasePaths.brandsBannerDesktopHeight = { type: Number, default: 220 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerMobileHeight')) {
  missingShopShowcasePaths.brandsBannerMobileHeight = { type: Number, default: 120 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerItems')) {
  missingShopShowcasePaths.brandsBannerItems = {
    type: [BannerSliderItemSchema],
    default: [],
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerCategoryIds')) {
  missingShopShowcasePaths.brandsBannerCategoryIds = { type: [String], default: [] }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerProductIds')) {
  missingShopShowcasePaths.brandsBannerProductIds = { type: [String], default: [] }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerProductsTitle')) {
  missingShopShowcasePaths.brandsBannerProductsTitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerProductsTitleAr')) {
  missingShopShowcasePaths.brandsBannerProductsTitleAr = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.oudBannerCopy')) {
  missingShopShowcasePaths.oudBannerCopy = { type: mongoose.Schema.Types.Mixed, default: {} }
}

if (!StorePreferenceModel.schema.path('shopShowcase.oudBannerImages')) {
  missingShopShowcasePaths.oudBannerImages = { type: mongoose.Schema.Types.Mixed, default: {} }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerColumns')) {
  missingShopShowcasePaths.brandsBannerColumns = { type: Number, default: 6 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.brandsBannerRows')) {
  missingShopShowcasePaths.brandsBannerRows = { type: Number, default: 3 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.leftBlockSource')) {
  missingShopShowcasePaths.leftBlockSource = { type: String, enum: ['category', 'product'], default: 'category' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.sectionProductIds')) {
  missingShopShowcasePaths.sectionProductIds = { type: [String], default: [] }
}

if (!StorePreferenceModel.schema.path('shopShowcase.referralRewardCoins')) {
  missingShopShowcasePaths.referralRewardCoins = { type: Number, default: 25 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerSubtitle')) {
  missingShopShowcasePaths.topBannerSubtitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerCtaText')) {
  missingShopShowcasePaths.topBannerCtaText = { type: String, trim: true, default: 'Order now' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerSubtitle')) {
  missingShopShowcasePaths.bottomBannerSubtitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerTitleEnabled')) {
  missingShopShowcasePaths.topBannerTitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerSubtitleEnabled')) {
  missingShopShowcasePaths.topBannerSubtitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerCtaEnabled')) {
  missingShopShowcasePaths.topBannerCtaEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerCtaBgColor')) {
  missingShopShowcasePaths.topBannerCtaBgColor = { type: String, trim: true, default: '#ef2d2d' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerCtaTextColor')) {
  missingShopShowcasePaths.topBannerCtaTextColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerTitleEnabled')) {
  missingShopShowcasePaths.bottomBannerTitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerSubtitleEnabled')) {
  missingShopShowcasePaths.bottomBannerSubtitleEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerCtaEnabled')) {
  missingShopShowcasePaths.bottomBannerCtaEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerCtaBgColor')) {
  missingShopShowcasePaths.bottomBannerCtaBgColor = { type: String, trim: true, default: '#ef2d2d' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerCtaTextColor')) {
  missingShopShowcasePaths.bottomBannerCtaTextColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerSliderEnabled')) {
  missingShopShowcasePaths.topBannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerSliderInterval')) {
  missingShopShowcasePaths.topBannerSliderInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.topBannerSliderItems')) {
  missingShopShowcasePaths.topBannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: [],
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerSliderEnabled')) {
  missingShopShowcasePaths.bottomBannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerSliderInterval')) {
  missingShopShowcasePaths.bottomBannerSliderInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bottomBannerSliderItems')) {
  missingShopShowcasePaths.bottomBannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: [],
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerImage')) {
  missingShopShowcasePaths.fullWidthBannerImage = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerTitle')) {
  missingShopShowcasePaths.fullWidthBannerTitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerTitleEnabled')) {
  missingShopShowcasePaths.fullWidthBannerTitleEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerSubtitle')) {
  missingShopShowcasePaths.fullWidthBannerSubtitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerSubtitleEnabled')) {
  missingShopShowcasePaths.fullWidthBannerSubtitleEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerCtaText')) {
  missingShopShowcasePaths.fullWidthBannerCtaText = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerCtaEnabled')) {
  missingShopShowcasePaths.fullWidthBannerCtaEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerCtaBgColor')) {
  missingShopShowcasePaths.fullWidthBannerCtaBgColor = { type: String, trim: true, default: '#ef2d2d' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerCtaTextColor')) {
  missingShopShowcasePaths.fullWidthBannerCtaTextColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerLink')) {
  missingShopShowcasePaths.fullWidthBannerLink = { type: String, trim: true, default: '/shop' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerSliderEnabled')) {
  missingShopShowcasePaths.fullWidthBannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerSliderInterval')) {
  missingShopShowcasePaths.fullWidthBannerSliderInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerDesktopHeight')) {
  missingShopShowcasePaths.fullWidthBannerDesktopHeight = { type: Number, default: 400 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerEnabled')) {
  missingShopShowcasePaths.lowerFullWidthBannerEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerImage')) {
  missingShopShowcasePaths.lowerFullWidthBannerImage = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerTitle')) {
  missingShopShowcasePaths.lowerFullWidthBannerTitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerTitleEnabled')) {
  missingShopShowcasePaths.lowerFullWidthBannerTitleEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerSubtitle')) {
  missingShopShowcasePaths.lowerFullWidthBannerSubtitle = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerSubtitleEnabled')) {
  missingShopShowcasePaths.lowerFullWidthBannerSubtitleEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerCtaText')) {
  missingShopShowcasePaths.lowerFullWidthBannerCtaText = { type: String, trim: true, default: '' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerCtaEnabled')) {
  missingShopShowcasePaths.lowerFullWidthBannerCtaEnabled = { type: Boolean, default: false }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerCtaBgColor')) {
  missingShopShowcasePaths.lowerFullWidthBannerCtaBgColor = { type: String, trim: true, default: '#ef2d2d' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerCtaTextColor')) {
  missingShopShowcasePaths.lowerFullWidthBannerCtaTextColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerLink')) {
  missingShopShowcasePaths.lowerFullWidthBannerLink = { type: String, trim: true, default: '/shop' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerSliderEnabled')) {
  missingShopShowcasePaths.lowerFullWidthBannerSliderEnabled = { type: Boolean, default: true }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerSliderInterval')) {
  missingShopShowcasePaths.lowerFullWidthBannerSliderInterval = { type: Number, default: 4000 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerDesktopHeight')) {
  missingShopShowcasePaths.lowerFullWidthBannerDesktopHeight = { type: Number, default: 200 }
}
if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerRadius')) {
  missingShopShowcasePaths.lowerFullWidthBannerRadius = { type: Number, default: 0 }
}
if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerBorderWidth')) {
  missingShopShowcasePaths.lowerFullWidthBannerBorderWidth = { type: Number, default: 0 }
}
if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerBorderColor')) {
  missingShopShowcasePaths.lowerFullWidthBannerBorderColor = { type: String, trim: true, default: '#e5e7eb' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerTopSpace')) {
  missingShopShowcasePaths.fullWidthBannerTopSpace = { type: Number, default: 0 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerGap')) {
  missingShopShowcasePaths.fullWidthBannerGap = { type: Number, default: 12 }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowStyle')) {
  missingShopShowcasePaths.bannerArrowStyle = { type: String, trim: true, default: 'circle' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowColor')) {
  missingShopShowcasePaths.bannerArrowColor = { type: String, trim: true, default: '#0f172a' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowBgColor')) {
  missingShopShowcasePaths.bannerArrowBgColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowSize')) {
  missingShopShowcasePaths.bannerArrowSize = { type: String, trim: true, default: 'md' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowHover')) {
  missingShopShowcasePaths.bannerArrowHover = { type: String, trim: true, default: 'grow' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowHoverColor')) {
  missingShopShowcasePaths.bannerArrowHoverColor = { type: String, trim: true, default: '#ffffff' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.bannerArrowHoverBgColor')) {
  missingShopShowcasePaths.bannerArrowHoverBgColor = { type: String, trim: true, default: '#0f172a' }
}

if (!StorePreferenceModel.schema.path('shopShowcase.lowerFullWidthBannerSliderItems')) {
  missingShopShowcasePaths.lowerFullWidthBannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: [],
  }
}

if (!StorePreferenceModel.schema.path('shopShowcase.fullWidthBannerSliderItems')) {
  missingShopShowcasePaths.fullWidthBannerSliderItems = {
    type: [BannerSliderItemSchema],
    default: [],
  }
}

if (Object.keys(missingShopShowcasePaths).length) {
  StorePreferenceModel.schema.add({
    shopShowcase: missingShopShowcasePaths
  })
}

if (!StorePreferenceModel.schema.path('mobileFeatures')) {
  StorePreferenceModel.schema.add({
    mobileFeatures: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  })
}

function addMissingShowcaseImageFields(nestedSchema) {
  if (!nestedSchema) return
  if (!nestedSchema.path('tabletImage')) {
    nestedSchema.add({ tabletImage: { type: String, trim: true, default: '' } })
  }
  if (!nestedSchema.path('mobileImage')) {
    nestedSchema.add({ mobileImage: { type: String, trim: true, default: '' } })
  }
  if (!nestedSchema.path('imageAr')) {
    nestedSchema.add({ imageAr: { type: String, trim: true, default: '' } })
  }
  if (!nestedSchema.path('tabletImageAr')) {
    nestedSchema.add({ tabletImageAr: { type: String, trim: true, default: '' } })
  }
  if (!nestedSchema.path('mobileImageAr')) {
    nestedSchema.add({ mobileImageAr: { type: String, trim: true, default: '' } })
  }
  if (!nestedSchema.path('targetBlank')) {
    nestedSchema.add({ targetBlank: { type: Boolean, default: false } })
  }
  if (!nestedSchema.path('linkType')) {
    nestedSchema.add({ linkType: { type: String, trim: true, default: '' } })
  }
}

;[
  'shopShowcase.topBannerSliderItems',
  'shopShowcase.bottomBannerSliderItems',
  'shopShowcase.fullWidthBannerSliderItems',
  'shopShowcase.lowerFullWidthBannerSliderItems',
  'shopShowcase.bannerSliderItems',
  'shopShowcase.secondaryBannerSliderItems',
  'shopShowcase.brandsBannerItems',
  'shopShowcase.productBanners',
].forEach((pathName) => {
  addMissingShowcaseImageFields(StorePreferenceModel.schema.path(pathName)?.schema)
})

if (!StorePreferenceModel.schema.path('partnerImport')) {
  StorePreferenceModel.schema.add({
    partnerImport: {
      baseUrl: { type: String, trim: true, default: 'https://www.store1920.com' },
      apiKey: { type: String, default: '' },
      lastCategorySyncAt: { type: Date, default: null },
      lastProductSyncAt: { type: Date, default: null },
      lastSummary: { type: String, trim: true, default: '' },
    },
  })
}

if (!StorePreferenceModel.schema.path('checkoutAlert')) {
  StorePreferenceModel.schema.add({
    checkoutAlert: {
      enabled: { type: Boolean, default: false },
      title: { type: String, trim: true, default: 'Delivery notice' },
      titleAr: { type: String, trim: true, default: 'تنبيه التوصيل' },
      message: { type: String, trim: true, default: '' },
      messageAr: { type: String, trim: true, default: '' },
      showOnCheckout: { type: Boolean, default: true },
    },
  })
}

export default StorePreferenceModel
