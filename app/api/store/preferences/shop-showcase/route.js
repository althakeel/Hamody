import { NextResponse } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import mongoose from 'mongoose'
import connectDB from '@/lib/mongodb'
import StorePreference from '@/models/StorePreference'
import authSeller from '@/middlewares/authSeller'
import { deleteCacheKey, invalidateCachePattern } from '@/lib/cache'
import { HOMEPAGE_CACHE_KEY } from '@/lib/categorySliderCache'
import { applyLargeBannerSliderDefaults, serializeLargeBannerSliderItems } from '@/lib/shopShowcaseLargeBanners'
import { hasShowcaseBannerImage, serializeShowcaseImageFields } from '@/lib/showcaseBannerImages'
import { normalizeShowcaseLinkType } from '@/lib/showcaseBannerLinks'
import { DEFAULT_FRONT_PROMO_CARDS, normalizeFrontPromoCards } from '@/lib/frontPromoCards'
import { DEFAULT_OUD_BANNER_COPY, normalizeOudBannerCopy } from '@/lib/oudBannerCopy'
import { DEFAULT_OUD_BANNER_IMAGES, normalizeOudBannerImages } from '@/lib/oudBannerImages'
import { BRANDS_BANNER_PRODUCT_MAX, clampFeaturedColumns, clampFeaturedRows } from '@/lib/featuredProductLimit'
import { normalizeSecondaryBannerBackground, SECONDARY_BANNER_BACKGROUND_DEFAULTS } from '@/lib/secondaryBannerBackground'

function resolveStoreObjectId(storeId) {
  const value = String(storeId || '').trim()
  if (!value || !mongoose.Types.ObjectId.isValid(value)) return value
  return new mongoose.Types.ObjectId(value)
}

function invalidateShopShowcaseCaches() {
  invalidateCachePattern('public:shop-showcase')
  invalidateCachePattern('server:homepage')
  deleteCacheKey(HOMEPAGE_CACHE_KEY)
  deleteCacheKey('server:homepage:v3')

  try {
    revalidatePath('/')
    revalidateTag('homepage', 'max')
  } catch {
    // Safe when called outside a Next.js request context.
  }
}

const DEFAULT_SHOWCASE = {
  enabled: true,
  featuredSectionTitle: 'Craziest sale of the year!',
  featuredSectionDescription: "Grab the best deals before they're gone!",
  mainBannerEnabled: false,
  topBannerEnabled: true,
  bottomBannerEnabled: true,
  fullWidthBannerEnabled: false,
  mainBannerImage: '',
  mainBannerTitle: '',
  mainBannerTitleEnabled: false,
  mainBannerSubtitle: '',
  mainBannerSubtitleEnabled: false,
  mainBannerCtaText: '',
  mainBannerCtaEnabled: false,
  mainBannerLink: '/shop',
  mainBannerLeftColor: '#00112b',
  mainBannerRightColor: '#00112b',
  mainBannerTitleColor: '#ffffff',
  mainBannerSubtitleColor: '#e5e7eb',
  mainBannerCtaBgColor: '#ef2d2d',
  mainBannerCtaTextColor: '#ffffff',
  mainBannerDesktopHeight: 320,
  mainBannerMobileHeight: 100,
  sectionTitle: 'More Reasons to Shop',
  leftBlockBadgeText: '',
  leftBlockSource: 'category',
  dealsTitle: 'MEGA DEALS',
  countdownEnd: null,
  categoryIds: [],
  sectionProductIds: [],
  productIds: [],
  topBannerImage: '',
  topBannerTitle: 'SUPER SAVES FOR SUMMER',
  topBannerTitleEnabled: true,
  topBannerSubtitle: '',
  topBannerSubtitleEnabled: true,
  topBannerCtaText: 'Order now',
  topBannerCtaEnabled: true,
  topBannerCtaBgColor: '#ef2d2d',
  topBannerCtaTextColor: '#ffffff',
  topBannerLink: '/shop',
  bottomBannerImage: '',
  bottomBannerTitle: 'Shop Now. Pay Later. Ready for Summer.',
  bottomBannerTitleEnabled: true,
  bottomBannerSubtitle: '',
  bottomBannerSubtitleEnabled: true,
  bottomBannerCtaText: 'Shop Now',
  bottomBannerCtaEnabled: true,
  bottomBannerCtaBgColor: '#ef2d2d',
  bottomBannerCtaTextColor: '#ffffff',
  bottomBannerLink: '/shop',
  topBannerSliderEnabled: true,
  topBannerSliderInterval: 4000,
  topBannerSliderItems: [],
  bottomBannerSliderEnabled: true,
  bottomBannerSliderInterval: 4000,
  bottomBannerSliderItems: [],
  fullWidthBannerImage: '',
  fullWidthBannerTitle: '',
  fullWidthBannerTitleEnabled: false,
  fullWidthBannerSubtitle: '',
  fullWidthBannerSubtitleEnabled: false,
  fullWidthBannerCtaText: '',
  fullWidthBannerCtaEnabled: false,
  fullWidthBannerCtaBgColor: '#ef2d2d',
  fullWidthBannerCtaTextColor: '#ffffff',
  fullWidthBannerLink: '/shop',
  fullWidthBannerSliderEnabled: true,
  fullWidthBannerSliderInterval: 4000,
  fullWidthBannerDesktopHeight: 400,
  fullWidthBannerSliderItems: [],
  lowerFullWidthBannerEnabled: false,
  lowerFullWidthBannerImage: '',
  lowerFullWidthBannerTitle: '',
  lowerFullWidthBannerTitleEnabled: false,
  lowerFullWidthBannerSubtitle: '',
  lowerFullWidthBannerSubtitleEnabled: false,
  lowerFullWidthBannerCtaText: '',
  lowerFullWidthBannerCtaEnabled: false,
  lowerFullWidthBannerCtaBgColor: '#ef2d2d',
  lowerFullWidthBannerCtaTextColor: '#ffffff',
  lowerFullWidthBannerLink: '/shop',
  lowerFullWidthBannerSliderEnabled: true,
  lowerFullWidthBannerSliderInterval: 4000,
  lowerFullWidthBannerDesktopHeight: 200,
  fullWidthBannerTopSpace: 0,
  fullWidthBannerGap: 12,
  lowerFullWidthBannerSliderItems: [],
  productBanners: [
    { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
    { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
    { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
    { image: '', title: 'Product Title', subtitle: 'Order now', buttonText: 'Order now', link: '/shop' },
  ],
  frontPromoCards: DEFAULT_FRONT_PROMO_CARDS,
  bannerSliderEnabled: true,
  bannerSliderDesktopInterval: 4000,
  bannerSliderMobileInterval: 3000,
  bannerSliderDesktopHeight: 220,
  bannerSliderMobileHeight: 120,
  bannerSliderItems: [
    { id: 'banner-slider-1', image: '', link: '/category/sofas', alt: 'Banner 1' },
    { id: 'banner-slider-2', image: '', link: '/category/beds', alt: 'Banner 2' }
  ],
  secondaryBannerSliderEnabled: true,
  secondaryBannerSliderDesktopInterval: 4000,
  secondaryBannerSliderMobileInterval: 3000,
  secondaryBannerSliderDesktopHeight: 220,
  secondaryBannerSliderMobileHeight: 120,
  secondaryBannerSliderPlacement: 'above_top_deals',
  ...SECONDARY_BANNER_BACKGROUND_DEFAULTS,
  secondaryBannerSliderItems: [
    { id: 'secondary-banner-slider-1', image: '', link: '/shop', alt: 'Lower Banner 1' },
    { id: 'secondary-banner-slider-2', image: '', link: '/shop', alt: 'Lower Banner 2' }
  ],
  brandsBannerEnabled: false,
  brandsBannerHidden: false,
  brandsBannerDesktopInterval: 4000,
  brandsBannerMobileInterval: 3000,
  brandsBannerDesktopHeight: 220,
  brandsBannerMobileHeight: 120,
  brandsBannerItems: [],
  brandsBannerCategoryIds: [],
  brandsBannerProductIds: [],
  brandsBannerProductsTitle: '',
  brandsBannerProductsTitleAr: '',
  oudBannerCopy: DEFAULT_OUD_BANNER_COPY,
  oudBannerImages: DEFAULT_OUD_BANNER_IMAGES,
  brandsBannerColumns: 6,
  brandsBannerRows: 3,
  referralRewardCoins: 25
}

function normalizeIdList(value, limit = 18) {
  return Array.from(new Set(
    (Array.isArray(value) ? value : [])
      .map((id) => String(id || '').trim())
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(id))
  )).slice(0, limit)
}

function normalizeBannerSliderHeight(value, fallback) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.min(600, Math.max(80, Math.round(numeric)))
}

function normalizeMainBannerHeight(value, fallback) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.min(700, Math.max(80, Math.round(numeric)))
}

function normalizeBannerSliderItems(items) {
  if (!Array.isArray(items)) return DEFAULT_SHOWCASE.bannerSliderItems

  const normalized = items
    .slice(0, 6)
    .map((item, index) => ({
      id: (item?.id || `banner-slider-${index + 1}`).toString().trim(),
      image: (item?.image || '').toString().trim(),
      link: (item?.link || '/shop').toString().trim(),
      alt: (item?.alt || `Banner ${index + 1}`).toString().trim()
    }))

  return normalized.length ? normalized : DEFAULT_SHOWCASE.bannerSliderItems
}

function normalizeSecondaryBannerSliderItems(items) {
  if (!Array.isArray(items)) return DEFAULT_SHOWCASE.secondaryBannerSliderItems

  const normalized = items
    .slice(0, 6)
    .map((item, index) => ({
      id: (item?.id || `secondary-banner-slider-${index + 1}`).toString().trim(),
      ...serializeShowcaseImageFields(item),
      link: normalizeShowcaseLinkType(item?.linkType) === 'none' ? '' : (item?.link || '/shop').toString().trim(),
      linkType: normalizeShowcaseLinkType(item?.linkType),
      targetBlank: Boolean(item?.targetBlank),
      alt: (item?.alt || `Lower Banner ${index + 1}`).toString().trim(),
    }))

  return normalized.length ? normalized : DEFAULT_SHOWCASE.secondaryBannerSliderItems
}

function normalizeBrandsBannerItems(items) {
  if (!Array.isArray(items)) return []

  return items
    .slice(0, 6)
    .map((item, index) => ({
      id: (item?.id || `brands-banner-${index + 1}`).toString().trim(),
      ...serializeShowcaseImageFields(item),
      link: normalizeShowcaseLinkType(item?.linkType) === 'none' ? '' : (item?.link || '').toString().trim(),
      linkType: normalizeShowcaseLinkType(item?.linkType),
      targetBlank: Boolean(item?.targetBlank),
      alt: (item?.alt || `Banner ${index + 1}`).toString().trim(),
    }))
}

function normalizeProductBanners(items) {
  if (!Array.isArray(items)) return DEFAULT_SHOWCASE.productBanners

  return items
    .slice(0, 4)
    .map((item) => ({
      ...serializeShowcaseImageFields(item),
      title: (item?.title || '').toString().trim(),
      subtitle: (item?.subtitle || '').toString().trim(),
      buttonText: (item?.buttonText || '').toString().trim(),
      link: normalizeShowcaseLinkType(item?.linkType) === 'none' ? '' : (item?.link || '').toString().trim(),
      linkType: normalizeShowcaseLinkType(item?.linkType),
      targetBlank: Boolean(item?.targetBlank),
    }))
    .filter((item) => hasShowcaseBannerImage(item))
}

function normalizeString(value, fallback = '') {
  if (value === undefined || value === null) {
    return String(fallback).trim()
  }

  return String(value).trim()
}

function normalizeSecondaryBannerSliderPlacement(value) {
  if (value === 'below_top_deals') return 'below_top_deals'
  if (value === 'below_small_banners') return 'below_small_banners'
  return 'above_top_deals'
}

async function getUserIdFromRequest(request) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null

  const idToken = authHeader.split(' ')[1]
  const { getAuth } = await import('firebase-admin/auth')
  const { initializeApp, getApps } = await import('firebase-admin/app')
  if (getApps().length === 0) initializeApp()

  try {
    const decoded = await getAuth().verifyIdToken(idToken)
    return decoded.uid
  } catch {
    return null
  }
}

function normalizeShopShowcase(data = {}) {
  const parsedReferralRewardCoins = Number(data.referralRewardCoins)
  const referralRewardCoins = Number.isFinite(parsedReferralRewardCoins)
    ? Math.min(10000, Math.max(0, Math.round(parsedReferralRewardCoins)))
    : DEFAULT_SHOWCASE.referralRewardCoins

  return {
    enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_SHOWCASE.enabled,
    featuredSectionTitle: normalizeString(data.featuredSectionTitle, DEFAULT_SHOWCASE.featuredSectionTitle),
    featuredSectionDescription: normalizeString(data.featuredSectionDescription, DEFAULT_SHOWCASE.featuredSectionDescription),
    mainBannerEnabled: typeof data.mainBannerEnabled === 'boolean' ? data.mainBannerEnabled : DEFAULT_SHOWCASE.mainBannerEnabled,
    topBannerEnabled: typeof data.topBannerEnabled === 'boolean' ? data.topBannerEnabled : DEFAULT_SHOWCASE.topBannerEnabled,
    bottomBannerEnabled: typeof data.bottomBannerEnabled === 'boolean' ? data.bottomBannerEnabled : DEFAULT_SHOWCASE.bottomBannerEnabled,
    fullWidthBannerEnabled: data.fullWidthBannerEnabled === true,
    lowerFullWidthBannerEnabled: data.lowerFullWidthBannerEnabled === true,
    lowerFullWidthBannerImage: normalizeString(data.lowerFullWidthBannerImage, ''),
    lowerFullWidthBannerTitle: normalizeString(data.lowerFullWidthBannerTitle, DEFAULT_SHOWCASE.lowerFullWidthBannerTitle),
    lowerFullWidthBannerTitleEnabled: data.lowerFullWidthBannerTitleEnabled === true,
    lowerFullWidthBannerSubtitle: normalizeString(data.lowerFullWidthBannerSubtitle, DEFAULT_SHOWCASE.lowerFullWidthBannerSubtitle),
    lowerFullWidthBannerSubtitleEnabled: data.lowerFullWidthBannerSubtitleEnabled === true,
    lowerFullWidthBannerCtaText: normalizeString(data.lowerFullWidthBannerCtaText, DEFAULT_SHOWCASE.lowerFullWidthBannerCtaText),
    lowerFullWidthBannerCtaEnabled: data.lowerFullWidthBannerCtaEnabled === true,
    lowerFullWidthBannerCtaBgColor: normalizeString(data.lowerFullWidthBannerCtaBgColor, DEFAULT_SHOWCASE.lowerFullWidthBannerCtaBgColor),
    lowerFullWidthBannerCtaTextColor: normalizeString(data.lowerFullWidthBannerCtaTextColor, DEFAULT_SHOWCASE.lowerFullWidthBannerCtaTextColor),
    lowerFullWidthBannerLink: normalizeString(data.lowerFullWidthBannerLink, DEFAULT_SHOWCASE.lowerFullWidthBannerLink),
    mainBannerImage: normalizeString(data.mainBannerImage, DEFAULT_SHOWCASE.mainBannerImage),
    mainBannerTitle: normalizeString(data.mainBannerTitle, DEFAULT_SHOWCASE.mainBannerTitle),
    mainBannerTitleEnabled: typeof data.mainBannerTitleEnabled === 'boolean' ? data.mainBannerTitleEnabled : DEFAULT_SHOWCASE.mainBannerTitleEnabled,
    mainBannerSubtitle: normalizeString(data.mainBannerSubtitle, DEFAULT_SHOWCASE.mainBannerSubtitle),
    mainBannerSubtitleEnabled: typeof data.mainBannerSubtitleEnabled === 'boolean' ? data.mainBannerSubtitleEnabled : DEFAULT_SHOWCASE.mainBannerSubtitleEnabled,
    mainBannerCtaText: normalizeString(data.mainBannerCtaText, DEFAULT_SHOWCASE.mainBannerCtaText),
    mainBannerCtaEnabled: typeof data.mainBannerCtaEnabled === 'boolean' ? data.mainBannerCtaEnabled : DEFAULT_SHOWCASE.mainBannerCtaEnabled,
    mainBannerLink: normalizeString(data.mainBannerLink, DEFAULT_SHOWCASE.mainBannerLink),
    mainBannerLeftColor: normalizeString(data.mainBannerLeftColor, DEFAULT_SHOWCASE.mainBannerLeftColor),
    mainBannerRightColor: normalizeString(data.mainBannerRightColor, DEFAULT_SHOWCASE.mainBannerRightColor),
    mainBannerTitleColor: normalizeString(data.mainBannerTitleColor, DEFAULT_SHOWCASE.mainBannerTitleColor),
    mainBannerSubtitleColor: normalizeString(data.mainBannerSubtitleColor, DEFAULT_SHOWCASE.mainBannerSubtitleColor),
    mainBannerCtaBgColor: normalizeString(data.mainBannerCtaBgColor, DEFAULT_SHOWCASE.mainBannerCtaBgColor),
    mainBannerCtaTextColor: normalizeString(data.mainBannerCtaTextColor, DEFAULT_SHOWCASE.mainBannerCtaTextColor),
    mainBannerDesktopHeight: normalizeMainBannerHeight(data.mainBannerDesktopHeight, DEFAULT_SHOWCASE.mainBannerDesktopHeight),
    mainBannerMobileHeight: normalizeMainBannerHeight(data.mainBannerMobileHeight, DEFAULT_SHOWCASE.mainBannerMobileHeight),
    sectionTitle: normalizeString(data.sectionTitle, DEFAULT_SHOWCASE.sectionTitle),
    leftBlockBadgeText: normalizeString(data.leftBlockBadgeText, DEFAULT_SHOWCASE.leftBlockBadgeText).slice(0, 12),
    leftBlockSource: data.leftBlockSource === 'product' ? 'product' : 'category',
    dealsTitle: normalizeString(data.dealsTitle, DEFAULT_SHOWCASE.dealsTitle),
    countdownEnd: data.countdownEnd ? new Date(data.countdownEnd) : null,
    categoryIds: Array.isArray(data.categoryIds) ? data.categoryIds.slice(0, 4).map(String) : [],
    sectionProductIds: Array.isArray(data.sectionProductIds) ? data.sectionProductIds.slice(0, 4).map(String) : [],
    productIds: Array.isArray(data.productIds) ? data.productIds.slice(0, 20).map(String) : [],
    topBannerImage: normalizeString(data.topBannerImage, ''),
    topBannerTitle: normalizeString(data.topBannerTitle, DEFAULT_SHOWCASE.topBannerTitle),
    topBannerSubtitle: normalizeString(data.topBannerSubtitle, DEFAULT_SHOWCASE.topBannerSubtitle),
    topBannerCtaText: normalizeString(data.topBannerCtaText, DEFAULT_SHOWCASE.topBannerCtaText),
    topBannerLink: normalizeString(data.topBannerLink, DEFAULT_SHOWCASE.topBannerLink),
    topBannerTitleEnabled: typeof data.topBannerTitleEnabled === 'boolean' ? data.topBannerTitleEnabled : DEFAULT_SHOWCASE.topBannerTitleEnabled,
    topBannerSubtitleEnabled: typeof data.topBannerSubtitleEnabled === 'boolean' ? data.topBannerSubtitleEnabled : DEFAULT_SHOWCASE.topBannerSubtitleEnabled,
    topBannerCtaEnabled: typeof data.topBannerCtaEnabled === 'boolean' ? data.topBannerCtaEnabled : DEFAULT_SHOWCASE.topBannerCtaEnabled,
    topBannerCtaBgColor: normalizeString(data.topBannerCtaBgColor, DEFAULT_SHOWCASE.topBannerCtaBgColor),
    topBannerCtaTextColor: normalizeString(data.topBannerCtaTextColor, DEFAULT_SHOWCASE.topBannerCtaTextColor),
    bottomBannerImage: normalizeString(data.bottomBannerImage, ''),
    bottomBannerTitle: normalizeString(data.bottomBannerTitle, DEFAULT_SHOWCASE.bottomBannerTitle),
    bottomBannerSubtitle: normalizeString(data.bottomBannerSubtitle, DEFAULT_SHOWCASE.bottomBannerSubtitle),
    bottomBannerCtaText: normalizeString(data.bottomBannerCtaText, DEFAULT_SHOWCASE.bottomBannerCtaText),
    bottomBannerLink: normalizeString(data.bottomBannerLink, DEFAULT_SHOWCASE.bottomBannerLink),
    bottomBannerTitleEnabled: typeof data.bottomBannerTitleEnabled === 'boolean' ? data.bottomBannerTitleEnabled : DEFAULT_SHOWCASE.bottomBannerTitleEnabled,
    bottomBannerSubtitleEnabled: typeof data.bottomBannerSubtitleEnabled === 'boolean' ? data.bottomBannerSubtitleEnabled : DEFAULT_SHOWCASE.bottomBannerSubtitleEnabled,
    bottomBannerCtaEnabled: typeof data.bottomBannerCtaEnabled === 'boolean' ? data.bottomBannerCtaEnabled : DEFAULT_SHOWCASE.bottomBannerCtaEnabled,
    bottomBannerCtaBgColor: normalizeString(data.bottomBannerCtaBgColor, DEFAULT_SHOWCASE.bottomBannerCtaBgColor),
    bottomBannerCtaTextColor: normalizeString(data.bottomBannerCtaTextColor, DEFAULT_SHOWCASE.bottomBannerCtaTextColor),
    fullWidthBannerImage: normalizeString(data.fullWidthBannerImage, ''),
    fullWidthBannerTitle: normalizeString(data.fullWidthBannerTitle, DEFAULT_SHOWCASE.fullWidthBannerTitle),
    fullWidthBannerSubtitle: normalizeString(data.fullWidthBannerSubtitle, DEFAULT_SHOWCASE.fullWidthBannerSubtitle),
    fullWidthBannerCtaText: normalizeString(data.fullWidthBannerCtaText, DEFAULT_SHOWCASE.fullWidthBannerCtaText),
    fullWidthBannerLink: normalizeString(data.fullWidthBannerLink, DEFAULT_SHOWCASE.fullWidthBannerLink),
    fullWidthBannerTitleEnabled: typeof data.fullWidthBannerTitleEnabled === 'boolean' ? data.fullWidthBannerTitleEnabled : DEFAULT_SHOWCASE.fullWidthBannerTitleEnabled,
    fullWidthBannerSubtitleEnabled: typeof data.fullWidthBannerSubtitleEnabled === 'boolean' ? data.fullWidthBannerSubtitleEnabled : DEFAULT_SHOWCASE.fullWidthBannerSubtitleEnabled,
    fullWidthBannerCtaEnabled: typeof data.fullWidthBannerCtaEnabled === 'boolean' ? data.fullWidthBannerCtaEnabled : DEFAULT_SHOWCASE.fullWidthBannerCtaEnabled,
    fullWidthBannerCtaBgColor: normalizeString(data.fullWidthBannerCtaBgColor, DEFAULT_SHOWCASE.fullWidthBannerCtaBgColor),
    fullWidthBannerCtaTextColor: normalizeString(data.fullWidthBannerCtaTextColor, DEFAULT_SHOWCASE.fullWidthBannerCtaTextColor),
    ...applyLargeBannerSliderDefaults(data),
    productBanners: normalizeProductBanners(data.productBanners),
    frontPromoCards: normalizeFrontPromoCards(data.frontPromoCards),
    bannerSliderEnabled: typeof data.bannerSliderEnabled === 'boolean' ? data.bannerSliderEnabled : DEFAULT_SHOWCASE.bannerSliderEnabled,
    bannerSliderDesktopInterval: Math.max(1500, Number(data.bannerSliderDesktopInterval) || DEFAULT_SHOWCASE.bannerSliderDesktopInterval),
    bannerSliderMobileInterval: Math.max(1500, Number(data.bannerSliderMobileInterval) || DEFAULT_SHOWCASE.bannerSliderMobileInterval),
    bannerSliderDesktopHeight: normalizeBannerSliderHeight(data.bannerSliderDesktopHeight, DEFAULT_SHOWCASE.bannerSliderDesktopHeight),
    bannerSliderMobileHeight: normalizeBannerSliderHeight(data.bannerSliderMobileHeight, DEFAULT_SHOWCASE.bannerSliderMobileHeight),
    bannerSliderItems: normalizeBannerSliderItems(data.bannerSliderItems),
    secondaryBannerSliderEnabled: typeof data.secondaryBannerSliderEnabled === 'boolean' ? data.secondaryBannerSliderEnabled : DEFAULT_SHOWCASE.secondaryBannerSliderEnabled,
    secondaryBannerSliderDesktopInterval: Math.max(1500, Number(data.secondaryBannerSliderDesktopInterval) || DEFAULT_SHOWCASE.secondaryBannerSliderDesktopInterval),
    secondaryBannerSliderMobileInterval: Math.max(1500, Number(data.secondaryBannerSliderMobileInterval) || DEFAULT_SHOWCASE.secondaryBannerSliderMobileInterval),
    secondaryBannerSliderDesktopHeight: normalizeBannerSliderHeight(data.secondaryBannerSliderDesktopHeight, DEFAULT_SHOWCASE.secondaryBannerSliderDesktopHeight),
    secondaryBannerSliderMobileHeight: normalizeBannerSliderHeight(data.secondaryBannerSliderMobileHeight, DEFAULT_SHOWCASE.secondaryBannerSliderMobileHeight),
    secondaryBannerSliderPlacement: normalizeSecondaryBannerSliderPlacement(data.secondaryBannerSliderPlacement),
    ...normalizeSecondaryBannerBackground(data),
    secondaryBannerSliderItems: normalizeSecondaryBannerSliderItems(data.secondaryBannerSliderItems),
    brandsBannerEnabled: data.brandsBannerEnabled === true,
    brandsBannerHidden: data.brandsBannerHidden === true,
    brandsBannerDesktopInterval: Math.max(1500, Number(data.brandsBannerDesktopInterval) || DEFAULT_SHOWCASE.brandsBannerDesktopInterval),
    brandsBannerMobileInterval: Math.max(1500, Number(data.brandsBannerMobileInterval) || DEFAULT_SHOWCASE.brandsBannerMobileInterval),
    brandsBannerDesktopHeight: normalizeBannerSliderHeight(data.brandsBannerDesktopHeight, DEFAULT_SHOWCASE.brandsBannerDesktopHeight),
    brandsBannerMobileHeight: normalizeBannerSliderHeight(data.brandsBannerMobileHeight, DEFAULT_SHOWCASE.brandsBannerMobileHeight),
    brandsBannerItems: normalizeBrandsBannerItems(data.brandsBannerItems),
    brandsBannerCategoryIds: normalizeIdList(data.brandsBannerCategoryIds, 40),
    brandsBannerProductIds: normalizeIdList(data.brandsBannerProductIds, BRANDS_BANNER_PRODUCT_MAX),
    brandsBannerProductsTitle: normalizeString(data.brandsBannerProductsTitle, '').slice(0, 80),
    brandsBannerProductsTitleAr: normalizeString(data.brandsBannerProductsTitleAr, '').slice(0, 80),
    oudBannerCopy: normalizeOudBannerCopy(data.oudBannerCopy || DEFAULT_SHOWCASE.oudBannerCopy),
    oudBannerImages: normalizeOudBannerImages(data.oudBannerImages || DEFAULT_SHOWCASE.oudBannerImages),
    brandsBannerColumns: clampFeaturedColumns(data.brandsBannerColumns, 6),
    brandsBannerRows: clampFeaturedRows(data.brandsBannerRows, 3),
    referralRewardCoins
  }
}

export async function GET(request) {
  try {
    const userId = await getUserIdFromRequest(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const storeId = await authSeller(userId)
    if (!storeId) return NextResponse.json({ error: 'Not authorized' }, { status: 401 })

    await connectDB()

    const storeObjectId = resolveStoreObjectId(storeId)

    let preference = await StorePreference.findOne({ storeId: storeObjectId }).lean()
    if (!preference) {
      const created = await StorePreference.create({ storeId: storeObjectId, shopShowcase: DEFAULT_SHOWCASE })
      preference = created.toObject()
    }

    return NextResponse.json({
      shopShowcase: normalizeShopShowcase(preference.shopShowcase)
    })
  } catch (error) {
    console.error('[shop-showcase GET] error:', error)
    return NextResponse.json({ error: 'Failed to fetch preference' }, { status: 500 })
  }
}

export async function PUT(request) {
  try {
    const userId = await getUserIdFromRequest(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const storeId = await authSeller(userId)
    if (!storeId) return NextResponse.json({ error: 'Not authorized' }, { status: 401 })

    const body = await request.json()

    await connectDB()

    const storeObjectId = resolveStoreObjectId(storeId)
    const existing = await StorePreference.findOne({ storeId: storeObjectId }).lean()
    const merged = {
      ...(existing?.shopShowcase || DEFAULT_SHOWCASE),
      ...(body && typeof body === 'object' ? body : {}),
    }
    const shopShowcase = normalizeShopShowcase(merged)

    if (Array.isArray(body?.topBannerSliderItems)) {
      shopShowcase.topBannerSliderItems = serializeLargeBannerSliderItems(
        body.topBannerSliderItems,
        body.topBannerLink || merged.topBannerLink || '/shop',
        'top-large-banner',
      )
      shopShowcase.topBannerImage = shopShowcase.topBannerSliderItems[0]?.image
        || shopShowcase.topBannerImage
        || ''
    }

    if (Array.isArray(body?.bottomBannerSliderItems)) {
      shopShowcase.bottomBannerSliderItems = serializeLargeBannerSliderItems(
        body.bottomBannerSliderItems,
        body.bottomBannerLink || merged.bottomBannerLink || '/shop',
        'bottom-large-banner',
      )
      shopShowcase.bottomBannerImage = shopShowcase.bottomBannerSliderItems[0]?.image
        || shopShowcase.bottomBannerImage
        || ''
    }

    if (Array.isArray(body?.fullWidthBannerSliderItems)) {
      shopShowcase.fullWidthBannerSliderItems = serializeLargeBannerSliderItems(
        body.fullWidthBannerSliderItems,
        body.fullWidthBannerLink || merged.fullWidthBannerLink || '/shop',
        'full-width-large-banner',
      )
      shopShowcase.fullWidthBannerImage = shopShowcase.fullWidthBannerSliderItems[0]?.image
        || shopShowcase.fullWidthBannerImage
        || ''
    }

    if (Array.isArray(body?.lowerFullWidthBannerSliderItems)) {
      shopShowcase.lowerFullWidthBannerSliderItems = serializeLargeBannerSliderItems(
        body.lowerFullWidthBannerSliderItems,
        body.lowerFullWidthBannerLink || merged.lowerFullWidthBannerLink || '/shop',
        'lower-full-width-large-banner',
      )
      shopShowcase.lowerFullWidthBannerImage = shopShowcase.lowerFullWidthBannerSliderItems[0]?.image
        || shopShowcase.lowerFullWidthBannerImage
        || ''
    }

    if (shopShowcase.fullWidthBannerEnabled === true) {
      shopShowcase.mainBannerEnabled = false
    }

    let preference = await StorePreference.findOne({ storeId: storeObjectId })
    if (!preference) {
      preference = new StorePreference({ storeId: storeObjectId })
    }

    preference.set('shopShowcase', shopShowcase)
    preference.markModified('shopShowcase')
    await preference.save()

    const updated = preference.toObject()

    invalidateShopShowcaseCaches()

    return NextResponse.json({
      message: 'Preference saved',
      shopShowcase: normalizeShopShowcase(updated.shopShowcase)
    })
  } catch (error) {
    console.error('[shop-showcase PUT] error:', error)
    return NextResponse.json({ error: 'Failed to save preference' }, { status: 500 })
  }
}
