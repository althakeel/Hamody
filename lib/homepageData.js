import { unstable_cache } from 'next/cache';
import connectDB from '@/lib/mongodb';
import { getCachedData, setCachedData } from '@/lib/cache';
import { HOMEPAGE_CACHE_KEY } from '@/lib/categorySliderCache';
import StorePreference from '@/models/StorePreference';
import HomeSection from '@/models/HomeSection';
import Product from '@/models/Product';
import Category from '@/models/Category';
import Store from '@/models/Store';
import { findSharedNavbarSettings, resolveStorefrontOwnerId } from '@/lib/storefrontSettingsOwner';
import mongoose from 'mongoose';
import { resolveStoreNavMenuItems } from '@/lib/categoryNavigation';
import { buildFeaturedProductsListQuery, FEATURED_RAIL_MAX, isManualFeaturedSelection, manualFeaturedWindow, normalizeManualRotateHours, resolvePublicFeaturedStore } from '@/lib/featuredProducts';
import { BRANDS_BANNER_PRODUCT_MAX, HOME_BRANDS_BANNER_INITIAL, clampFeaturedColumns, clampFeaturedRows, featuredVisibleCount } from '@/lib/featuredProductLimit';
import { resolvePublicStorePreference } from '@/lib/storePreferencePublic';
import { dedupeProductsBySku } from '@/lib/productSkuDedupe';
import { STOREFRONT_IN_STOCK_FILTER, STOREFRONT_PUBLISHED_FILTER, filterStorefrontInStockProducts, isProductPublished, sortTraditionalFirst } from '@/lib/productVisibility';
import {
  brandsBannerNameSearchRegex,
  isBrandsBannerStorefrontProduct,
  resolveBrandsBannerSelection,
} from '@/lib/brandsBannerCatalog';
import { attachProductRatings } from '@/lib/attachProductRatings';
import { findTopDealsSection, isTopDealsVisibleOnWebsite, TOP_DEALS_SECTION_KEYS } from '@/lib/homeTopDeals';
import { getPublicFeaturedSections } from '@/lib/publicFeaturedSections';
import { applyLargeBannerSliderDefaults } from '@/lib/shopShowcaseLargeBanners';
import { listPublicSavedBrands, serializeHomepageBrand } from '@/lib/brandPage';

const HOMEPAGE_CACHE_KEY_LOCAL = HOMEPAGE_CACHE_KEY;
const HOMEPAGE_TTL = 60;
const HOMEPAGE_COLLECTIONS_CACHE_KEY = 'public:homepage-collections:v1';

function isStockMainBanner(data = {}) {
  const title = String(data.mainBannerTitle || '').trim().toLowerCase();
  return title.startsWith('power up instantly');
}

function serializeClientPayload(payload) {
  return JSON.parse(JSON.stringify(payload));
}

// Listing cards only — never ship descriptions / spec tables in the homepage RSC payload.
const PRODUCT_SELECT =
  'name nameAr slug sku price mrp AED images category categories tags brand brandAr inStock stockQuantity traditionalProduct fastDelivery freeShippingEligible useProductsPath imageAspectRatio imageBadgeIds legacySourceId published createdAt updatedAt';

function trimListingProduct(product) {
  if (!product || typeof product !== 'object') return product;
  const {
    shortDescription,
    shortDescriptionAr,
    shortDescription2,
    specTableRows,
    specTableColumns,
    description,
    descriptionAr,
    ...rest
  } = product;
  const images = Array.isArray(rest.images) ? rest.images.filter(Boolean).slice(0, 1) : [];
  return {
    ...rest,
    images,
  };
}

async function loadBrandsBannerProducts(productIds = []) {
  const selected = await Product.find({
    _id: { $in: productIds },
  }).select(PRODUCT_SELECT).lean();
  const selectedById = new Map(selected.map((product) => [String(product._id), product]));
  const unresolved = productIds
    .map((id) => selectedById.get(String(id)))
    .filter((product) => product && !isBrandsBannerStorefrontProduct(product));

  let replacements = [];
  if (unresolved.length) {
    const skuList = [...new Set(unresolved.map((product) => String(product.sku || '').trim()).filter(Boolean))];
    const nameClauses = unresolved
      .map((product) => brandsBannerNameSearchRegex(product.name))
      .filter(Boolean)
      .map((regex) => ({ name: regex }));
    const or = [];
    if (skuList.length) or.push({ sku: { $in: skuList } });
    or.push(...nameClauses);
    if (or.length) {
      replacements = await Product.find({
        $or: or,
        ...STOREFRONT_PUBLISHED_FILTER,
        ...STOREFRONT_IN_STOCK_FILTER,
      }).select(PRODUCT_SELECT).lean();
    }
  }

  return resolveBrandsBannerSelection(productIds, selected, replacements);
}

function orderByIds(items, ids) {
  const orderMap = new Map(ids.map((id, index) => [String(id), index]));
  return [...items].sort((a, b) => {
    const aOrder = orderMap.get(String(a._id));
    const bOrder = orderMap.get(String(b._id));
    return (aOrder ?? Number.MAX_SAFE_INTEGER) - (bOrder ?? Number.MAX_SAFE_INTEGER);
  });
}

async function fetchShopShowcase() {
  const cacheKey = 'public:shop-showcase:v45-best-picks';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  const preference = await resolvePublicStorePreference(Store, Product);

  const raw = preference?.shopShowcase || {};
  const sliderDefaults = applyLargeBannerSliderDefaults(raw);
  const fullWidthActive = raw.fullWidthBannerEnabled === true;
  const config = {
    ...raw,
    ...sliderDefaults,
    fullWidthBannerEnabled: fullWidthActive,
    mainBannerEnabled: fullWidthActive || raw.fullWidthBannerEnabled === true || isStockMainBanner(raw)
      ? false
      : raw.mainBannerEnabled === true,
    mainBannerTitle: isStockMainBanner(raw) ? '' : (raw.mainBannerTitle || ''),
    mainBannerSubtitle: isStockMainBanner(raw) ? '' : (raw.mainBannerSubtitle || ''),
    mainBannerCtaText: isStockMainBanner(raw) ? '' : (raw.mainBannerCtaText || ''),
    topBannerEnabled: raw.topBannerEnabled === true,
    bottomBannerEnabled: raw.bottomBannerEnabled === true,
    lowerFullWidthBannerEnabled: raw.lowerFullWidthBannerEnabled === true,
  };
  const validSectionProductIds = (raw.sectionProductIds || []).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const validProductIds = (raw.productIds || []).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const validCategoryIds = (raw.categoryIds || []).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const shouldFallbackToCategories = validCategoryIds.length === 0;

  const [sectionProducts, products, categories] = await Promise.all([
    validSectionProductIds.length
        ? Product.find({
          _id: { $in: validSectionProductIds },
          ...STOREFRONT_PUBLISHED_FILTER,
          ...STOREFRONT_IN_STOCK_FILTER,
        }).select('_id name nameAr slug images price AED inStock stockQuantity traditionalProduct').lean()
      : [],
    validProductIds.length
      ? Product.find({
          _id: { $in: validProductIds },
          ...STOREFRONT_PUBLISHED_FILTER,
          ...STOREFRONT_IN_STOCK_FILTER,
        }).select('_id name nameAr slug images price AED inStock stockQuantity traditionalProduct').lean()
      : [],
    validCategoryIds.length
      ? Category.find({ _id: { $in: validCategoryIds } }).select('_id name nameAr slug image').lean()
      : shouldFallbackToCategories
        ? Category.find({ $or: [{ parentId: null }, { parentId: '' }] })
            .sort({ createdAt: 1, name: 1 })
            .select('_id name nameAr slug image')
            .limit(9)
            .lean()
        : [],
  ]);

  const brandsProductIds = (Array.isArray(raw.brandsBannerProductIds) ? raw.brandsBannerProductIds : [])
    .map((id) => String(id || '').trim())
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .slice(0, BRANDS_BANNER_PRODUCT_MAX);
  const brandsCategoryIds = (Array.isArray(raw.brandsBannerCategoryIds) ? raw.brandsBannerCategoryIds : [])
    .map((id) => String(id || '').trim())
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .slice(0, 40);
  let brandsBannerProducts = [];
  if (raw.brandsBannerHidden !== true) {
    if (brandsProductIds.length) {
      brandsBannerProducts = (await loadBrandsBannerProducts(brandsProductIds)).map(trimListingProduct);
    }
    // Manual picks can disappear after a catalog reimport. Keep the row filled from the saved categories.
    if (!brandsBannerProducts.length && brandsCategoryIds.length) {
      const fromCategories = await Product.find({
        $or: [
          { category: { $in: brandsCategoryIds } },
          { categories: { $in: brandsCategoryIds } },
        ],
        ...STOREFRONT_PUBLISHED_FILTER,
        ...STOREFRONT_IN_STOCK_FILTER,
      })
        .sort({ traditionalProduct: -1, createdAt: -1 })
        .limit(BRANDS_BANNER_PRODUCT_MAX)
        .select(PRODUCT_SELECT)
        .lean();
      brandsBannerProducts = fromCategories.map(trimListingProduct);
    }
  }

  const payload = {
    config,
    sectionProducts: sortTraditionalFirst(orderByIds(sectionProducts, validSectionProductIds)).map(trimListingProduct),
    products: sortTraditionalFirst(orderByIds(products, validProductIds)).map(trimListingProduct),
    categories: orderByIds(categories, validCategoryIds),
    brandsBannerProducts: sortTraditionalFirst(brandsBannerProducts),
  };

  setCachedData(cacheKey, payload, 60);
  return payload;
}

async function fetchHomeSections() {
  const sections = await HomeSection.find(
    {
      $or: [
        { isActive: { $ne: false } },
        { section: { $in: TOP_DEALS_SECTION_KEYS } },
      ],
    },
    {
      section: 1,
      sectionType: 1,
      category: 1,
      tag: 1,
      productIds: 1,
      title: 1,
      titleAr: 1,
      subtitle: 1,
      subtitleAr: 1,
      slides: 1,
      slidesData: 1,
      bannerCtaText: 1,
      bannerCtaTextAr: 1,
      bannerCtaLink: 1,
      layout: 1,
      isActive: 1,
      sortOrder: 1,
    }
  )
    .sort({ sortOrder: 1 })
    .lean();

  return sections;
}

async function fetchTopDealsProducts(homeSections = []) {
  const section = findTopDealsSection(homeSections);
  if (!isTopDealsVisibleOnWebsite(section)) return [];

  const ids = Array.isArray(section.productIds)
    ? section.productIds.map((id) => String(id || '').trim()).filter((id) => mongoose.Types.ObjectId.isValid(id)).slice(0, 12)
    : [];

  if (section.sectionType === 'manual' && ids.length > 0) {
    const products = await Product.find({
      _id: { $in: ids },
      ...STOREFRONT_PUBLISHED_FILTER,
      ...STOREFRONT_IN_STOCK_FILTER,
    }).select(PRODUCT_SELECT).lean();
    return sortTraditionalFirst(orderByIds(products, ids)).map(trimListingProduct);
  }

  const categoryId = String(section.category || '').trim();
  if (!mongoose.Types.ObjectId.isValid(categoryId)) return [];

  const products = await Product.find({
    $or: [{ category: categoryId }, { categories: categoryId }],
    ...STOREFRONT_PUBLISHED_FILTER,
    ...STOREFRONT_IN_STOCK_FILTER,
  }).select(PRODUCT_SELECT).sort({ traditionalProduct: -1, createdAt: -1 }).limit(12).lean();

  return products.map(trimListingProduct);
}

async function fetchFeaturedProducts() {
  let store = await resolvePublicFeaturedStore(Store, Product);

  const sourceMode = store?.featuredProductsSource === 'category' || store?.featuredProductsSource === 'tag' || store?.featuredProductsSource === 'brand' || store?.featuredProductsSource === 'latest'
    ? store.featuredProductsSource
    : 'manual';
  const productIds = Array.isArray(store?.featuredProductIds)
    ? [...new Set(store.featuredProductIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  const excludedProductIds = Array.isArray(store?.featuredExcludedProductIds)
    ? [...new Set(store.featuredExcludedProductIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  const columns = clampFeaturedColumns(store?.featuredColumns);
  const rows = clampFeaturedRows(store?.featuredRows);
  const visibleCount = featuredVisibleCount(columns, rows);
  const rotateHours = normalizeManualRotateHours(store?.featuredManualRotateHours);
  const rotateWindow = rotateHours > 0
    ? Math.floor(Date.now() / (rotateHours * 60 * 60 * 1000))
    : 0;
  const categoryKey = (Array.isArray(store?.featuredProductsCategoryIds) ? store.featuredProductsCategoryIds : []).join(',');
  const tagKey = (Array.isArray(store?.featuredProductsTags) ? store.featuredProductsTags : []).join(',');
  const brandKey = (Array.isArray(store?.featuredProductsBrands) ? store.featuredProductsBrands : []).join(',');
  const cacheKey = `public:featured-products:v18-rail:${sourceMode}:${visibleCount}:${columns}:${rows}:${categoryKey}:${tagKey}:${brandKey}:${excludedProductIds.join(',')}:${rotateHours}:${rotateWindow}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  let products = [];

  if (isManualFeaturedSelection(sourceMode, productIds)) {
    const slotCount = visibleCount;
    const light = await Product.find({
      _id: { $in: productIds },
      ...STOREFRONT_PUBLISHED_FILTER,
      ...STOREFRONT_IN_STOCK_FILTER,
    }).select('_id traditionalProduct').lean();
    const inStockIds = new Set(light.map((product) => String(product._id)));
    const traditionalIds = new Set(light.filter((product) => product.traditionalProduct === true).map((product) => String(product._id)));
    const availableIds = productIds.filter((id) => inStockIds.has(String(id)));
    const orderedIds = [
      ...availableIds.filter((id) => traditionalIds.has(id)),
      ...availableIds.filter((id) => !traditionalIds.has(id)),
    ];
    const windowIds = manualFeaturedWindow(
      orderedIds.map((id) => ({ _id: id })),
      { rotateHours, slotCount: rotateHours > 0 ? slotCount : FEATURED_RAIL_MAX },
    ).products.map((product) => String(product._id));
    const raw = windowIds.length
      ? await Product.find({
        _id: { $in: windowIds },
        ...STOREFRONT_PUBLISHED_FILTER,
        ...STOREFRONT_IN_STOCK_FILTER,
      }).select(PRODUCT_SELECT).lean()
      : [];
    const map = new Map(raw.map((product) => [String(product._id), product]));
    products = windowIds
      .map((id) => map.get(String(id)))
      .filter((product) => product && isProductPublished(product));
  } else {
    const { query, sort } = buildFeaturedProductsListQuery({
      sourceMode,
      productIds,
      categoryIds: store?.featuredProductsCategoryIds,
      tags: store?.featuredProductsTags,
      brands: store?.featuredProductsBrands,
      storeId: store?._id,
      excludedProductIds,
    });
    products = dedupeProductsBySku(
      await Product.find(query).sort(sort).select(PRODUCT_SELECT).limit(FEATURED_RAIL_MAX).lean(),
    );
  }

  products = sortTraditionalFirst(filterStorefrontInStockProducts(products)).slice(0, FEATURED_RAIL_MAX);
  products = (await attachProductRatings(products)).map(trimListingProduct);

  const sectionTitleEn = store?.featuredSectionTitle || 'Craziest sale of the year!';
  const sectionDescriptionEn = store?.featuredSectionDescription || "Grab the best deals before they're gone!";
  const sectionTitleAr = String(store?.featuredSectionTitleAr || '').trim();
  const sectionDescriptionAr = String(store?.featuredSectionDescriptionAr || '').trim();

  const payload = {
    products,
    // Keep English in sectionTitle/sectionDescription; client picks AR when language is Arabic.
    sectionTitle: sectionTitleEn,
    sectionDescription: sectionDescriptionEn,
    sectionTitleEn,
    sectionDescriptionEn,
    sectionTitleAr,
    sectionDescriptionAr,
    productIds: products.map((p) => String(p._id)),
    columns,
    rows,
  };

  setCachedData(cacheKey, payload, 120);
  return payload;
}

async function fetchAppearance() {
  const cacheKey = 'public:appearance-sections:v1';
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  const preference = await StorePreference.findOne({}).sort({ updatedAt: -1 }).select('appearanceSections').lean();
  const homeMenuCategories = preference?.appearanceSections?.homeMenuCategories || {
    enabled: true,
    style: 'grid',
    itemsPerRow: 5,
    rows: 2,
  };

  const payload = { homeMenuCategories };
  setCachedData(cacheKey, payload, 120);
  return payload;
}

function isHiddenHomepageCollection(slug, name) {
  return /christmas|chrismas|xmas/i.test(String(slug || ''))
    || /christmas|chrismas|xmas/i.test(String(name || ''));
}

async function fetchHomepageCollectionCategories() {
  const cached = getCachedData(HOMEPAGE_COLLECTIONS_CACHE_KEY);
  if (cached) return cached;

  const rows = await Category.find({ isActive: { $ne: false } })
    .select('_id name nameAr slug image parentId sortOrder')
    .lean();

  const collections = rows
    .filter((category) => {
      const slug = String(category?.slug || '').trim();
      const image = String(category?.image || '').trim();
      if (!slug || !image || category?.parentId) return false;
      return !isHiddenHomepageCollection(slug, category?.name);
    })
    .sort(
      (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)
        || String(a.name || '').localeCompare(String(b.name || '')),
    )
    .map((category) => ({
      _id: String(category._id),
      name: category.name || '',
      nameAr: category.nameAr || '',
      slug: category.slug || '',
      image: category.image || '',
      parentId: null,
      sortOrder: category.sortOrder || 0,
    }));

  setCachedData(HOMEPAGE_COLLECTIONS_CACHE_KEY, collections, 180);
  return collections;
}

async function fetchStoreMenuSettings() {
  const ownerId = await resolveStorefrontOwnerId('');
  const doc = await findSharedNavbarSettings(ownerId);
  const navMenuUseParentCategories = Boolean(doc?.navMenuUseParentCategories);
  const navMenuItems = Array.isArray(doc?.navMenuItems) ? doc.navMenuItems : [];
  const navMenuStyle = doc?.navMenuStyle && typeof doc.navMenuStyle === 'object' ? doc.navMenuStyle : {};

  const catalogCategories = await Category.find({ isActive: { $ne: false } })
    .select('name nameAr slug image parentId legacySourceId')
    .sort({ name: 1 })
    .lean();
  const resolvedNavMenuItems = resolveStoreNavMenuItems(
    { navMenuUseParentCategories, navMenuItems },
    catalogCategories,
  );

  return {
    navMenuItems,
    navMenuUseParentCategories,
    navMenuStyle,
    resolvedNavMenuItems,
  };
}

async function fetchRecommendedGridProducts() {
  const store = await Store.findOne({ status: 'approved' })
    .sort({ updatedAt: -1 })
    .select('exploreInterestsEnabled exploreInterestsProductIds')
    .lean();

  if (store?.exploreInterestsEnabled === false) return [];

  const ids = (Array.isArray(store?.exploreInterestsProductIds) ? store.exploreInterestsProductIds : [])
    .map((id) => String(id || '').trim())
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .slice(0, 18);

  if (!ids.length) return [];

  const products = await Product.find({
    _id: { $in: ids },
    ...STOREFRONT_PUBLISHED_FILTER,
    ...STOREFRONT_IN_STOCK_FILTER,
  })
    .select('name nameAr slug sku price mrp AED images category brand brandAr inStock stockQuantity traditionalProduct fastDelivery freeShippingEligible useProductsPath imageAspectRatio imageBadgeIds createdAt')
    .lean();

  const order = new Map(ids.map((id, index) => [id, index]));
  return sortTraditionalFirst(products
    .sort((a, b) => (order.get(String(a._id)) ?? 99) - (order.get(String(b._id)) ?? 99)))
    .map(trimListingProduct);
}

async function buildHomepageData() {
  await connectDB();

  const homeSectionsPromise = fetchHomeSections();

  const [shopShowcase, homeSections, featuredSections, featuredProducts, appearance, storeSettings, recommendedProducts, brands, collections] = await Promise.all([
    fetchShopShowcase(),
    homeSectionsPromise,
    getPublicFeaturedSections({ includeProducts: false }).catch(() => ({ sections: [] })),
    fetchFeaturedProducts(),
    fetchAppearance(),
    fetchStoreMenuSettings(),
    fetchRecommendedGridProducts().catch(() => []),
    listPublicSavedBrands().catch(() => []),
    fetchHomepageCollectionCategories().catch(() => []),
  ]);
  const topDealsProducts = await fetchTopDealsProducts(homeSections);

  // Keep section metadata + productIds only. Products load when Section4 mounts near viewport.
  const slimFeaturedSections = (Array.isArray(featuredSections?.sections) ? featuredSections.sections : [])
    .map((section) => {
      const products = Array.isArray(section?.products) ? section.products : [];
      const productIds = (Array.isArray(section?.productIds) && section.productIds.length
        ? section.productIds.map((id) => String(id || '').trim()).filter(Boolean)
        : products.map((product) => String(product?._id || product?.id || '').trim()).filter(Boolean)
      ).slice(0, 12);
      const {
        products: _omitProducts,
        ...rest
      } = section || {};
      return {
        ...rest,
        productIds,
      };
    });

  // Nav style + items only — avoid serializing a second full category catalog into the page.
  const slimStoreSettings = {
    navMenuUseParentCategories: Boolean(storeSettings?.navMenuUseParentCategories),
    navMenuStyle: storeSettings?.navMenuStyle && typeof storeSettings.navMenuStyle === 'object'
      ? storeSettings.navMenuStyle
      : {},
    navMenuItems: Array.isArray(storeSettings?.navMenuItems) ? storeSettings.navMenuItems : [],
    resolvedNavMenuItems: Array.isArray(storeSettings?.resolvedNavMenuItems)
      ? storeSettings.resolvedNavMenuItems
      : [],
  };

  const brandsBannerProducts = Array.isArray(shopShowcase?.brandsBannerProducts)
    ? shopShowcase.brandsBannerProducts
    : [];

  return serializeClientPayload({
    shopShowcase: {
      ...shopShowcase,
      brandsBannerProductIds: brandsBannerProducts
        .map((product) => String(product?._id || '').trim())
        .filter(Boolean),
      brandsBannerProducts: brandsBannerProducts.slice(0, HOME_BRANDS_BANNER_INITIAL),
    },
    homeSections,
    featuredSections: slimFeaturedSections,
    featuredSectionsCount: slimFeaturedSections.length,
    featuredProducts: {
      ...featuredProducts,
      products: Array.isArray(featuredProducts?.products)
        ? featuredProducts.products.map(trimListingProduct)
        : [],
    },
    topDealsProducts: Array.isArray(topDealsProducts)
      ? topDealsProducts.map(trimListingProduct)
      : [],
    recommendedProducts: Array.isArray(recommendedProducts)
      ? recommendedProducts
      : [],
    appearance,
    storeSettings: slimStoreSettings,
    brands: (Array.isArray(brands) ? brands : []).map(serializeHomepageBrand).filter(Boolean),
    collections: Array.isArray(collections) ? collections : [],
  });
}

const getHomepageDataCached = unstable_cache(
  buildHomepageData,
  ['homepage-data-i18n-v47-traditional'],
  { revalidate: HOMEPAGE_TTL, tags: ['homepage'] },
);

export async function getHomepageData() {
  const cacheKey = `${HOMEPAGE_CACHE_KEY_LOCAL}:i18n:v44-traditional`;
  const mem = getCachedData(cacheKey);
  if (mem) return mem;

  const payload = await getHomepageDataCached();
  setCachedData(cacheKey, payload, HOMEPAGE_TTL);
  return payload;
}
