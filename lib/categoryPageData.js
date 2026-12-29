import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Category from '@/models/Category';
import Product from '@/models/Product';
import Rating from '@/models/Rating';
import { attachProductRatings } from '@/lib/attachProductRatings';
import { isTraditionalProduct, STOREFRONT_PUBLISHED_FILTER } from '@/lib/productVisibility';
import { parseCategoryPathSegments } from '@/lib/categorySlug';
import { deleteCacheKey, getCachedData, invalidateCachePattern, setCachedData } from '@/lib/cache';
import {
  buildCategoryIdAliases,
  findCategoryByPathSegments,
  normalizeCategoryParentIds,
} from '@/lib/categoryTreeUtils';
import {
  buildSkuDedupeKeyAddFieldsStage,
  countProductsDedupedBySku,
  fetchProductsDedupedBySku,
} from '@/lib/productSkuDedupe';
import {
  STOREFRONT_LISTING_CARD_FIELDS,
  STOREFRONT_LISTING_IMAGE_LIMIT,
  applyListingFilters,
  listingQueryKey,
  listingSort,
} from '@/lib/storefrontListing';
import { buildCategoryIdMatch, buildCategoryIdsMatch } from '@/lib/productCategoryRefs';
import { buildInclusiveDistinctSkuCounts } from '@/lib/categoryProductStats';

const CATEGORY_CACHE_KEY = 'public:categories:tree:v16';
const CATEGORY_PRODUCT_COUNTS_KEY = 'public:category-product-counts:v3';
const CATEGORY_ASSIGNMENTS_KEY = 'public:category-assignments:v1';
const CATEGORY_STOREFRONT_PRODUCTS_KEY = 'public:category-storefront-products:v1';
const CATEGORY_PRODUCTS_FETCH_ALL_CAP = 500;
export const CATEGORY_PRODUCTS_PAGE_SIZE = 40;
const MERCHANDISE_CAP = 500;
const inflightLoads = new Map();

function loadOnce(key, loader) {
  const pending = inflightLoads.get(key);
  if (pending) return pending;
  const job = Promise.resolve()
    .then(loader)
    .finally(() => {
      inflightLoads.delete(key);
    });
  inflightLoads.set(key, job);
  return job;
}

export function normalizeMerchandisedProductIds(ids = []) {
  const seen = new Set();
  const next = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    const value = String(id || '').trim();
    if (!/^[a-fA-F0-9]{24}$/.test(value) || seen.has(value)) continue;
    seen.add(value);
    next.push(value);
    if (next.length >= MERCHANDISE_CAP) break;
  }
  return next;
}

async function loadMerchandisedCategoryPage(match, pinnedIds, { page, limit, fetchAll, sort = { createdAt: -1 } }) {
  const objectIds = pinnedIds.map((id) => new mongoose.Types.ObjectId(id));
  const listingOptions = {
    sort,
    fields: STOREFRONT_LISTING_CARD_FIELDS,
    imageLimit: STOREFRONT_LISTING_IMAGE_LIMIT,
  };
  const pinnedRaw = await fetchProductsDedupedBySku(Product, {
    $and: [match, { _id: { $in: objectIds } }],
  }, {
    ...listingOptions,
    limit: pinnedIds.length,
  });
  const byId = new Map(pinnedRaw.map((product) => [String(product._id), product]));
  const pinnedOrdered = pinnedIds
    .map((id, index) => {
      const product = byId.get(id);
      if (!product) return null;
      return { ...product, merchandiseRank: index };
    })
    .filter(Boolean);

  if (!pinnedOrdered.length) return null;

  const pinnedObjectIds = pinnedOrdered.map((product) => product._id);
  const promoted = await fetchProductsDedupedBySku(Product, {
    $and: [match, { traditionalProduct: true }, { _id: { $nin: pinnedObjectIds } }],
  }, listingOptions);
  // Traditional products lead, then the remaining pinned picks, then the rest.
  const leading = [
    ...pinnedOrdered.filter(isTraditionalProduct),
    ...promoted,
    ...pinnedOrdered.filter((product) => !isTraditionalProduct(product)),
  ];
  const restMatch = {
    $and: [
      match,
      { _id: { $nin: leading.map((product) => product._id) } },
    ],
  };
  const leadingCount = leading.length;
  const effectiveLimit = fetchAll ? CATEGORY_PRODUCTS_FETCH_ALL_CAP : limit;
  const skip = fetchAll ? 0 : Math.max(0, (page - 1) * limit);

  if (fetchAll) {
    const rest = await fetchProductsDedupedBySku(Product, restMatch, {
      ...listingOptions,
      limit: Math.max(0, effectiveLimit - leadingCount),
    });
    return [...leading, ...rest].slice(0, effectiveLimit);
  }

  if (skip < leadingCount) {
    const pageProducts = leading.slice(skip, skip + effectiveLimit);
    const need = effectiveLimit - pageProducts.length;
    if (need <= 0) return pageProducts;
    const rest = await fetchProductsDedupedBySku(Product, restMatch, {
      ...listingOptions,
      skip: 0,
      limit: need,
    });
    return [...pageProducts, ...rest];
  }

  return fetchProductsDedupedBySku(Product, restMatch, {
    ...listingOptions,
    skip: skip - leadingCount,
    limit: effectiveLimit,
  });
}

function serializeClientPayload(payload) {
  return JSON.parse(JSON.stringify(payload));
}

function brandSafeCategoryText(value = '') {
  return String(value || '')
    .replace(/\bStore\s*1920\b/gi, 'Hamody')
    .replace(/store1920\.com/gi, 'hamody.com');
}

export async function getAllActiveCategories() {
  const cached = getCachedData(CATEGORY_CACHE_KEY);
  if (cached) return cached;

  return loadOnce(CATEGORY_CACHE_KEY, async () => {
    const again = getCachedData(CATEGORY_CACHE_KEY);
    if (again) return again;

    await connectDB();
    const raw = await Category.find({ isActive: { $ne: false } })
      .select('name nameAr slug image bannerEn bannerAr bannerTabletEn bannerTabletAr bannerMobileEn bannerMobileAr parentId description descriptionAr level metaTitle metaDescription sortOrder url legacySourceId')
      .sort({ level: 1, sortOrder: 1, name: 1 })
      .lean();

  const aliases = buildCategoryIdAliases(raw);
  const categories = serializeClientPayload(normalizeCategoryParentIds(raw, aliases)).map((category) => ({
    ...category,
    description: brandSafeCategoryText(category.description),
    descriptionAr: brandSafeCategoryText(category.descriptionAr),
    metaTitle: brandSafeCategoryText(category.metaTitle),
    metaDescription: brandSafeCategoryText(category.metaDescription),
  }));
  setCachedData(CATEGORY_CACHE_KEY, categories, 600);
  return categories;
  });
}

export async function resolveCategoryByPathSegments(pathSegments = []) {
  const segments = parseCategoryPathSegments(pathSegments.join('/'));
  if (!segments.length) return null;

  await connectDB();
  const all = await getAllActiveCategories();
  const resolved = findCategoryByPathSegments(all, segments);
  if (!resolved) return null;

  return { ...resolved, all };
}

function collectCategoryAndDescendantIds(allCategories = [], rootId) {
  const root = String(rootId || '').trim();
  if (!root) return [];

  const childrenByParent = new Map();
  for (const category of allCategories) {
    const parentId = String(category?.parentId || '').trim();
    if (!parentId) continue;
    if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
    childrenByParent.get(parentId).push(String(category._id));
  }

  const ids = [root];
  const queue = [root];
  while (queue.length) {
    const current = queue.shift();
    const children = childrenByParent.get(current) || [];
    for (const childId of children) {
      if (ids.includes(childId)) continue;
      ids.push(childId);
      queue.push(childId);
    }
  }

  return ids;
}

function buildCategoryScopeMatch(categoryId, allCategories = []) {
  const descendantIds = collectCategoryAndDescendantIds(allCategories, categoryId);
  if (descendantIds.length > 1) {
    return buildCategoryIdsMatch(descendantIds);
  }
  return buildCategoryIdMatch(categoryId);
}

export async function getCategoryProducts(categoryId, { limit = 48, page = 1, fetchAll = false, allCategories = [], ...listingQuery } = {}) {
  const pageCacheKey = fetchAll
    ? ''
    : `public:category-products:page:v7:${categoryId}:${page}:${limit}:${listingQueryKey(listingQuery)}`;
  if (pageCacheKey) {
    const cached = getCachedData(pageCacheKey);
    if (cached) return cached;
    return loadOnce(pageCacheKey, () => loadCategoryProducts(categoryId, { limit, page, fetchAll, allCategories, pageCacheKey, ...listingQuery }));
  }

  return loadCategoryProducts(categoryId, { limit, page, fetchAll, allCategories, pageCacheKey, ...listingQuery });
}

async function loadCategoryProducts(categoryId, { limit, page, fetchAll, allCategories, pageCacheKey, ...listingQuery }) {
  if (pageCacheKey) {
    const cached = getCachedData(pageCacheKey);
    if (cached) return cached;
  }

  await connectDB();
  const category = await Category.findById(categoryId).select('_id slug name merchandisedProductIds').lean();
  if (!category) return { products: [], total: 0 };

  const categoryMatch = buildCategoryScopeMatch(category._id, allCategories);
  if (!categoryMatch) return { products: [], total: 0 };

  const match = applyListingFilters({
    $and: [
      STOREFRONT_PUBLISHED_FILTER,
      categoryMatch,
    ],
  }, listingQuery);

  const effectiveLimit = fetchAll ? CATEGORY_PRODUCTS_FETCH_ALL_CAP : limit;
  const skip = fetchAll ? 0 : Math.max(0, (page - 1) * limit);
  const sort = listingSort(listingQuery.sortBy);
  const useMerchandise = (!listingQuery.sortBy || listingQuery.sortBy === 'newest');
  const pinnedIds = useMerchandise ? normalizeMerchandisedProductIds(category.merchandisedProductIds) : [];
  const [merchandisedPage, total] = await Promise.all([
    pinnedIds.length
      ? loadMerchandisedCategoryPage(match, pinnedIds, { page, limit, fetchAll, sort })
      : Promise.resolve(null),
    countProductsDedupedBySku(Product, match),
  ]);
  const rawProducts = merchandisedPage || await fetchProductsDedupedBySku(Product, match, {
    sort,
    skip,
    limit: effectiveLimit,
    fields: STOREFRONT_LISTING_CARD_FIELDS,
    imageLimit: STOREFRONT_LISTING_IMAGE_LIMIT,
  });

  const productsWithRatings = await attachProductRatings(rawProducts);

  const payload = {
    products: serializeClientPayload(productsWithRatings),
    total,
    page: fetchAll ? 1 : page,
    limit: effectiveLimit,
    fetchAll,
  };
  if (pageCacheKey) setCachedData(pageCacheKey, payload, 600);
  return payload;
}

export function invalidateCategoryPageCaches() {
  deleteCacheKey(CATEGORY_CACHE_KEY);
  deleteCacheKey(CATEGORY_PRODUCT_COUNTS_KEY);
  deleteCacheKey(CATEGORY_ASSIGNMENTS_KEY);
  deleteCacheKey(CATEGORY_STOREFRONT_PRODUCTS_KEY);
  invalidateCachePattern('public:category-products:page:');
}

async function loadStorefrontCategoryProducts() {
  const cached = getCachedData(CATEGORY_STOREFRONT_PRODUCTS_KEY);
  if (cached) return cached;

  return loadOnce(CATEGORY_STOREFRONT_PRODUCTS_KEY, async () => {
    const again = getCachedData(CATEGORY_STOREFRONT_PRODUCTS_KEY);
    if (again) return again;

    await connectDB();
    const products = await Product.aggregate([
      { $match: STOREFRONT_PUBLISHED_FILTER },
      buildSkuDedupeKeyAddFieldsStage(),
      { $project: { category: 1, categories: 1, __skuDedupeKey: 1 } },
    ]);
    setCachedData(CATEGORY_STOREFRONT_PRODUCTS_KEY, products, 600);
    return products;
  });
}

/** Inclusive published product counts for every active category. Cached until products change. */
export async function getPublishedCategoryProductCounts() {
  const cached = getCachedData(CATEGORY_PRODUCT_COUNTS_KEY);
  if (cached) return cached;

  return loadOnce(CATEGORY_PRODUCT_COUNTS_KEY, async () => {
    const again = getCachedData(CATEGORY_PRODUCT_COUNTS_KEY);
    if (again) return again;

    const [categories, products] = await Promise.all([
      getAllActiveCategories(),
      loadStorefrontCategoryProducts(),
    ]);

    const counts = buildInclusiveDistinctSkuCounts(products, categories);
    setCachedData(CATEGORY_PRODUCT_COUNTS_KEY, counts, 600);
    return counts;
  });
}

/** Published product category tags, used to build menus for childless categories. */
export async function getPublishedCategoryAssignments() {
  const cached = getCachedData(CATEGORY_ASSIGNMENTS_KEY);
  if (cached) return cached;

  const products = await loadStorefrontCategoryProducts();

  const assignments = products.map((product) => {
    const ids = [];
    if (product?.category) ids.push(String(product.category));
    if (Array.isArray(product?.categories)) {
      product.categories.forEach((categoryId) => {
        if (categoryId) ids.push(String(categoryId));
      });
    }
    return [...new Set(ids.filter(Boolean))];
  });

  setCachedData(CATEGORY_ASSIGNMENTS_KEY, assignments, 600);
  return assignments;
}

export async function getCategoryHeaderStats(categoryId, { allCategories = [] } = {}) {
  await connectDB();

  const categoryMatch = buildCategoryScopeMatch(categoryId, allCategories);
  if (!categoryMatch) {
    return { productCount: 0, fastDeliveryCount: 0, fastDeliveryPercent: 0, averageRating: 0, reviewCount: 0 };
  }

  const match = {
    $and: [STOREFRONT_PUBLISHED_FILTER, categoryMatch],
  };

  const [summary, productCount] = await Promise.all([
    Product.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          fastDeliveryCount: {
            $sum: { $cond: [{ $eq: ['$fastDelivery', true] }, 1, 0] },
          },
          productIds: { $push: { $toString: '$_id' } },
        },
      },
    ]),
    countProductsDedupedBySku(Product, match),
  ]);
  const productIds = summary?.[0]?.productIds || [];
  const fastDeliveryCount = Number(summary?.[0]?.fastDeliveryCount) || 0;
  const fastDeliveryPercent = productCount > 0
    ? Math.round((fastDeliveryCount / productCount) * 100)
    : 0;

  let reviewCount = 0;
  let averageRating = 0;

  if (productIds.length) {
    try {
      const [ratingAgg] = await Rating.aggregate([
        {
          $match: {
            productId: { $in: productIds },
            approved: true,
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            sum: { $sum: '$rating' },
          },
        },
      ]);

      reviewCount = Number(ratingAgg?.count) || 0;
      averageRating = reviewCount > 0
        ? Math.round((Number(ratingAgg.sum) / reviewCount) * 10) / 10
        : 0;
    } catch (error) {
      console.error('Category header ratings error:', error);
    }
  }

  return {
    productCount,
    fastDeliveryCount,
    fastDeliveryPercent,
    averageRating,
    reviewCount,
  };
}
