import { buildCategoryIdsMatch } from '@/lib/productCategoryRefs';

export const STOREFRONT_LISTING_CARD_FIELDS =
  'name nameAr slug price mrp AED images category categories inStock stockQuantity traditionalProduct createdAt imageBadgeIds legacySourceId';

export const STOREFRONT_LISTING_IMAGE_LIMIT = 1;

export function listingSort(sortBy = 'newest') {
  if (sortBy === 'price-low-high') return { traditionalProduct: -1, price: 1 };
  if (sortBy === 'price-high-low') return { traditionalProduct: -1, price: -1 };
  return { traditionalProduct: -1, createdAt: -1 };
}

export function normalizeListingQuery(input = {}) {
  const sortBy = String(input.sortBy || 'newest').trim() || 'newest';
  const minPrice = Number(input.minPrice);
  const maxPrice = Number(input.maxPrice);
  const rating = Number(input.rating);
  const categoryIds = String(input.categories || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  return {
    sortBy,
    minPrice: Number.isFinite(minPrice) ? minPrice : 0,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : 100000,
    inStock: input.inStock === true || input.inStock === '1' || input.inStock === 'true',
    rating: Number.isFinite(rating) && rating > 0 ? rating : 0,
    categoryIds,
  };
}

export function listingQueryKey(query = {}) {
  const normalized = normalizeListingQuery(query);
  return [
    normalized.sortBy,
    normalized.minPrice,
    normalized.maxPrice,
    normalized.inStock ? 1 : 0,
    normalized.rating,
    normalized.categoryIds.slice().sort().join('.'),
  ].join(':');
}

export function applyListingFilters(match, query = {}) {
  const filters = normalizeListingQuery(query);
  const extra = [];

  if (filters.minPrice > 0) extra.push({ price: { $gte: filters.minPrice } });
  if (filters.maxPrice > 0 && filters.maxPrice < 100000) extra.push({ price: { $lte: filters.maxPrice } });
  if (filters.inStock) extra.push({ inStock: { $ne: false } });

  const categoryMatch = buildCategoryIdsMatch(filters.categoryIds);
  if (categoryMatch) extra.push(categoryMatch);

  if (!extra.length) return match;
  return { $and: [match, ...extra] };
}