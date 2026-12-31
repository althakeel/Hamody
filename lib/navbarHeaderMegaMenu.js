import {
  buildCategoryShopLink,
  flattenCategoryCatalog,
  getCategoryDisplayName,
  getCategoryRecordId,
  getDirectChildCategories,
} from '@/lib/categoryNavigation';
import { parseCategoryPathSegments, toPublicCategoryPath } from '@/lib/categorySlug';
import { readableUploadUrl } from '@/lib/readableUploadUrl';

const categoryImageUrl = (category) => {
  const raw = String(category?.image || category?.bannerEn || category?.banner || '').trim();
  return raw ? readableUploadUrl(raw) : '';
};

const toLink = (category, categories, language) => ({
  id: getCategoryRecordId(category) || String(category?.slug || category?.name || ''),
  label: getCategoryDisplayName(category, language),
  href: buildCategoryShopLink(category, categories),
});

export function headerTabHasMegaMenu(tab, categories = []) {
  return Boolean(buildNavbarHeaderMegaMenu(tab, categories, 'en'));
}

function categorySlugFromHref(href = '') {
  const path = toPublicCategoryPath(href);
  if (!path.startsWith('/category/')) return '';
  const segments = parseCategoryPathSegments(path);
  return segments[segments.length - 1] || '';
}

export function resolveNavbarHeaderTabCategory(tab, categories = []) {
  const list = flattenCategoryCatalog(Array.isArray(categories) ? categories : []);
  const slug = categorySlugFromHref(tab?.href);
  if (slug) {
    const bySlug = list.find((item) => String(item?.slug || '').trim().toLowerCase() === slug);
    if (bySlug) return bySlug;
  }

  const categoryId = String(tab?.categoryId || '').trim();
  if (!categoryId) return null;
  return list.find((item) => getCategoryRecordId(item) === categoryId) || null;
}

export function buildNavbarHeaderMegaMenu(tab, categories = [], language = 'en') {
  const list = flattenCategoryCatalog(Array.isArray(categories) ? categories : []);
  const parent = resolveNavbarHeaderTabCategory(tab, list);
  if (!parent) return null;

  const categoryId = getCategoryRecordId(parent);
  const children = getDirectChildCategories(list, parent);
  const parentHref = buildCategoryShopLink(parent, list) || String(tab?.href || '').trim() || '/shop';
  const parentLabel = getCategoryDisplayName(parent, language) || String(tab?.label || '').trim();

  if (!children.length) {
    const image = categoryImageUrl(parent);
    return {
      id: categoryId,
      parentHref,
      parentLabel,
      columns: [
        {
          id: categoryId,
          title: parentLabel,
          href: parentHref,
          links: [toLink(parent, list, language)],
          shopAllHref: parentHref,
        },
      ],
      shopAllHref: parentHref,
      slides: [
        {
          id: categoryId,
          image,
          eyebrow: parentLabel,
          title: parentLabel,
          href: parentHref,
        },
      ],
    };
  }

  const nested = children.some((child) => getDirectChildCategories(list, child).length > 0);

  const columns = nested
    ? children.map((child) => {
        const grandchildren = getDirectChildCategories(list, child);
        const childHref = buildCategoryShopLink(child, list);
        return {
          id: getCategoryRecordId(child) || childHref,
          title: getCategoryDisplayName(child, language),
          href: childHref,
          links: (grandchildren.length ? grandchildren : [child]).map((item) => toLink(item, list, language)),
          shopAllHref: '',
        };
      })
    : [
        {
          id: categoryId,
          title: parentLabel,
          href: parentHref,
          links: children.map((child) => toLink(child, list, language)),
          shopAllHref: '',
        },
      ];

  const slides = [];
  const seen = new Set();
  const parentImage = categoryImageUrl(parent);
  const pushSlide = (category, eyebrow, fallbackImage = '') => {
    const image = categoryImageUrl(category) || fallbackImage;
    const href = buildCategoryShopLink(category, list);
    const key = `${image}|${href}`;
    if (seen.has(key)) return;
    seen.add(key);
    slides.push({
      id: getCategoryRecordId(category) || href,
      image,
      eyebrow,
      title: getCategoryDisplayName(category, language),
      href,
    });
  };

  if (nested) {
    children.forEach((child) => pushSlide(child, parentLabel, parentImage));
  } else {
    pushSlide(parent, parentLabel);
    children.forEach((child) => pushSlide(child, parentLabel));
  }

  if (!slides.length) {
    slides.push({
      id: categoryId,
      image: parentImage,
      eyebrow: parentLabel,
      title: parentLabel,
      href: parentHref,
    });
  }

  return {
    id: categoryId,
    parentHref,
    parentLabel,
    columns,
    shopAllHref: parentHref,
    slides: slides.slice(0, 6),
  };
}
