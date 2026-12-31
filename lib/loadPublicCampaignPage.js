import connectDB from '@/lib/mongodb';
import EmailCampaignPage from '@/models/EmailCampaignPage';
import Product from '@/models/Product';
import Category from '@/models/Category';
import {
  campaignPageAbsoluteUrl,
  getCampaignPageSectionProductIds,
  normalizeCampaignPageProductIds,
  slugifyCampaignPageTitle,
  toStoreCampaignPage,
} from '@/lib/emailCampaignPageHelpers';
import { attachProductRatings } from '@/lib/attachProductRatings';
import {
  buildCategoryLookupForProductRefs,
  getProductCategoryLabels,
} from '@/lib/categoryLookup';
import { getProductThumbnailUrl } from '@/lib/productMedia';
import { getProductPath } from '@/lib/productUrl';
import { PLACEHOLDER_IMAGE } from '@/lib/mediaUrls';
import { STOREFRONT_PUBLISHED_FILTER, sortTraditionalFirst } from '@/lib/productVisibility';

const CAMPAIGN_PAGE_SIZE = 20;

function mapPublicProduct(product, categoryLabels = []) {
  const id = String(product._id || '');
  const image = getProductThumbnailUrl(product, { fallback: PLACEHOLDER_IMAGE, allowVideo: false });
  const labels = categoryLabels.filter(Boolean);
  const images = Array.isArray(product.images) && product.images.length
    ? product.images
    : (image && image !== PLACEHOLDER_IMAGE ? [image] : []);
  return {
    id,
    _id: id,
    name: product.name || '',
    nameAr: product.nameAr || '',
    slug: product.slug || '',
    price: product.salePrice ?? product.price ?? product.AED ?? 0,
    AED: product.AED ?? product.originalPrice ?? product.mrp ?? null,
    originalPrice: product.originalPrice || product.mrp || product.AED || null,
    image: image && image !== PLACEHOLDER_IMAGE ? image : (Array.isArray(product.images) ? (typeof product.images[0] === 'string' ? product.images[0] : product.images[0]?.url) : '') || '',
    images,
    href: getProductPath(product),
    inStock: product.inStock !== false,
    stockQuantity: product.stockQuantity,
    traditionalProduct: product.traditionalProduct === true,
    brand: product.brand || '',
    category: labels[0] || '',
    categories: labels,
    averageRating: Number(product.averageRating) || 0,
    ratingCount: Number(product.ratingCount) || 0,
    createdAt: product.createdAt || null,
  };
}

export async function loadPublicCampaignPage({
  slug: rawSlug,
  prefix = 'c',
  page: pageNumberRaw = 1,
  limit: limitRaw = CAMPAIGN_PAGE_SIZE,
} = {}) {
  const slug = slugifyCampaignPageTitle(rawSlug);
  const urlPrefix = prefix === 'pages' ? 'pages' : 'c';
  if (!slug) {
    return { ok: false, status: 404, error: 'Not found' };
  }

  await connectDB();
  const page = await EmailCampaignPage.findOne({
    slug,
    status: 'published',
    ...(urlPrefix === 'pages'
      ? { urlPrefix: 'pages' }
      : { $or: [{ urlPrefix: 'c' }, { urlPrefix: { $exists: false } }] }),
  }).lean();

  if (!page) {
    return { ok: false, status: 404, error: 'Page not found' };
  }

  const configuredIds = normalizeCampaignPageProductIds(page.productIds);
  const traditionalDocs = configuredIds.length
    ? await Product.find({
      _id: { $in: configuredIds.filter((id) => /^[a-fA-F0-9]{24}$/.test(id)) },
      traditionalProduct: true,
      ...STOREFRONT_PUBLISHED_FILTER,
    }).select('_id').lean()
    : [];
  const traditionalIds = new Set(traditionalDocs.map((doc) => String(doc._id)));
  const productIds = [
    ...configuredIds.filter((id) => traditionalIds.has(id)),
    ...configuredIds.filter((id) => !traditionalIds.has(id)),
  ];
  const sections = Array.isArray(page.sections) ? page.sections : [];
  const firstGrid = sections.find((section) => section?.type === 'productGrid');
  const sectionProductIds = getCampaignPageSectionProductIds(sections);
  const pageNumber = Math.max(1, Number.parseInt(pageNumberRaw || '1', 10) || 1);
  const limit = Math.min(40, Math.max(1, Number.parseInt(limitRaw || String(CAMPAIGN_PAGE_SIZE), 10) || CAMPAIGN_PAGE_SIZE));
  const start = (pageNumber - 1) * limit;
  const pageIds = productIds.slice(start, start + limit);
  const legacySectionIds = firstGrid && !Array.isArray(firstGrid.productIds) ? productIds : [];
  const requestedIds = [...new Set([
    ...pageIds,
    ...(pageNumber === 1 ? [...sectionProductIds, ...legacySectionIds] : []),
  ])];
  let products = [];
  let productsBySection = {};
  if (requestedIds.length) {
    const docs = await Product.find({
      _id: { $in: requestedIds },
      ...STOREFRONT_PUBLISHED_FILTER,
    })
      .select('_id name nameAr slug price salePrice originalPrice mrp AED images brand inStock stockQuantity traditionalProduct category categories createdAt legacySourceId')
      .lean();
    const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
    const ratedDocs = await attachProductRatings(requestedIds.map((id) => byId.get(id)).filter(Boolean));
    const sectionCategoryLookup = await buildCategoryLookupForProductRefs(Category, ratedDocs);
    const mappedById = new Map(
      ratedDocs.map((doc) => [
        String(doc._id),
        mapPublicProduct(doc, getProductCategoryLabels(doc, sectionCategoryLookup)),
      ]),
    );
    products = pageIds.map((id) => mappedById.get(String(id))).filter(Boolean);
    if (pageNumber === 1) {
      productsBySection = Object.fromEntries(
        sections
          .filter((section) => section?.type === 'productGrid')
          .map((section) => [
            String(section.id || ''),
            sortTraditionalFirst((Array.isArray(section.productIds)
              ? section.productIds
              : (section === firstGrid ? productIds : []))
              .map((id) => mappedById.get(String(id)))
              .filter(Boolean)),
          ]),
      );
    }
  }

  const payload = toStoreCampaignPage(page);
  return {
    ok: true,
    status: 200,
    success: true,
    page: {
      ...payload,
      publicUrl: campaignPageAbsoluteUrl(page.slug, page.urlPrefix),
    },
    products,
    productsBySection,
    total: productIds.length,
    pageNumber,
    limit,
    hasMore: start + limit < productIds.length,
  };
}
