import { getAllActiveCategories, getPublishedCategoryProductCounts } from '@/lib/categoryPageData';
import { getCachedData, setCachedData } from '@/lib/cache';
import { omitUnstockedCategories } from '@/lib/categoryProductStats';
import CategoriesDirectoryView from '@/components/categories/CategoriesDirectoryView';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import { STOREFRONT_PUBLISHED_FILTER } from '@/lib/productVisibility';

export const dynamic = 'force-dynamic';
export const revalidate = 300;

export const metadata = {
  title: 'Shop by Category | hamody.com',
  description: 'Browse Hamody collections for traditional sculptures, outdoor camping, kitchen, and home living.',
};

function categoryHasImage(category, childrenByParent) {
  if (String(category?.image || '').trim()) return true;
  const children = childrenByParent[String(category?._id)] || [];
  return children.some((child) => categoryHasImage(child, childrenByParent));
}

const CATEGORY_IMAGE_HINTS = {
  cooling: ['fan', 'cooler', 'air', 'purifier'],
  air: ['fan', 'cooler', 'purifier', 'humidifier'],
  heating: ['heat', 'heater', 'warmer', 'stove'],
};

function categoryImageRelevance(productName, categoryName) {
  const name = String(productName || '').toLowerCase();
  const words = String(categoryName || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2);
  let score = 0;
  for (const word of words) {
    if (name.includes(word)) score += 4;
    for (const hint of CATEGORY_IMAGE_HINTS[word] || []) {
      if (name.includes(hint)) score += 3;
    }
  }
  if (/insect|zapper|\bkiller\b/.test(name) && score < 4) score -= 5;
  return score;
}

function firstProductImage(images) {
  if (!Array.isArray(images)) return '';
  for (const entry of images) {
    if (!entry) continue;
    if (typeof entry === 'string' && entry.trim()) return entry.trim();
    if (typeof entry === 'object') {
      const url = String(entry.url || entry.src || entry.path || '').trim();
      if (url) return url;
    }
  }
  return '';
}

async function productImagesForCategories(categories) {
  const ids = categories.map((category) => String(category?._id || '')).filter(Boolean);
  if (!ids.length) return {};

  const cacheKey = `public:category-fallback-images:v1:${ids.slice().sort().join(',')}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  await connectDB();
  const rows = await Product.aggregate([
    {
      $match: {
        ...STOREFRONT_PUBLISHED_FILTER,
        'images.0': { $exists: true, $nin: ['', null] },
        $or: [{ category: { $in: ids } }, { categories: { $in: ids } }],
      },
    },
    {
      $project: {
        name: 1,
        category: 1,
        categories: 1,
        image: { $arrayElemAt: ['$images', 0] },
      },
    },
  ]);

  const namesById = new Map(categories.map((category) => [String(category._id), category.name || '']));
  const bestById = {};
  for (const product of rows) {
    const image = firstProductImage([product.image, ...(Array.isArray(product.images) ? product.images : [])])
      || (typeof product.image === 'string' ? product.image.trim() : firstProductImage([product.image]));
    if (!image) continue;
    const keys = [product.category, ...(Array.isArray(product.categories) ? product.categories : [])];
    for (const key of keys) {
      const id = String(key || '');
      if (!namesById.has(id)) continue;
      const score = categoryImageRelevance(product.name, namesById.get(id));
      const current = bestById[id];
      if (!current || score > current.score) bestById[id] = { image, score };
    }
  }

  const images = Object.fromEntries(Object.entries(bestById).map(([id, pick]) => [id, pick.image]));
  setCachedData(cacheKey, images, 600);
  return images;
}

function findParentCategoryImage(category, childrenByParent) {
  const own = String(category?.image || '').trim();
  if (own) return own;
  const children = childrenByParent[String(category?._id)] || [];
  for (const child of children) {
    const nested = findParentCategoryImage(child, childrenByParent);
    if (nested) return nested;
  }
  return '';
}

function buildChildrenByParent(allCategories) {
  const childrenByParent = {};

  for (const category of allCategories) {
    const parentId = String(category.parentId || '');
    if (!parentId) continue;
    if (!childrenByParent[parentId]) childrenByParent[parentId] = [];
    childrenByParent[parentId].push(category);
  }

  for (const parentId of Object.keys(childrenByParent)) {
    childrenByParent[parentId] = childrenByParent[parentId].sort(
      (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.name).localeCompare(String(b.name)),
    );
  }

  return childrenByParent;
}

export default async function CategoriesPage() {
  const directoryCacheKey = 'public:categories-directory:v2';
  const cachedDirectory = getCachedData(directoryCacheKey);
  if (cachedDirectory) {
    return (
      <CategoriesDirectoryView
        parentCategories={cachedDirectory}
        childrenByParent={{}}
        productImagesById={{}}
      />
    );
  }

  const [activeCategories, productCounts] = await Promise.all([
    getAllActiveCategories(),
    getPublishedCategoryProductCounts(),
  ]);
  const allCategories = omitUnstockedCategories(activeCategories, productCounts);
  const parentCategories = allCategories
    .filter((cat) => !cat.parentId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.name).localeCompare(String(b.name)));

  const childrenByParent = buildChildrenByParent(allCategories);
  const missingImages = parentCategories.filter((category) => !categoryHasImage(category, childrenByParent));
  const productImagesById = await productImagesForCategories(missingImages);
  const directoryCategories = parentCategories.map((category) => {
    const image = findParentCategoryImage(category, childrenByParent)
      || productImagesById[String(category._id)]
      || '';
    return {
      _id: String(category._id),
      name: category.name || '',
      nameAr: category.nameAr || '',
      slug: category.slug || '',
      url: category.url || '',
      image,
    };
  });
  setCachedData(directoryCacheKey, directoryCategories, 600);

  return (
    <CategoriesDirectoryView
      parentCategories={directoryCategories}
      childrenByParent={{}}
      productImagesById={{}}
    />
  );
}
