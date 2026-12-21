import {
  buildCategoryShopLink,
  getCategoryDisplayName,
  getCategoryRecordId,
  getDirectChildCategories,
} from '@/lib/categoryNavigation';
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

export function buildNavbarHeaderMegaMenu(tab, categories = [], language = 'en') {
  const categoryId = String(tab?.categoryId || '').trim();
  if (!categoryId) return null;

  const list = Array.isArray(categories) ? categories : [];
  const parent = list.find((item) => getCategoryRecordId(item) === categoryId);
  if (!parent) return null;

  const children = getDirectChildCategories(list, parent);
  if (!children.length) return null;

  const nested = children.some((child) => getDirectChildCategories(list, child).length > 0);
  const parentHref = buildCategoryShopLink(parent, list) || String(tab?.href || '').trim() || '/shop';
  const parentLabel = getCategoryDisplayName(parent, language) || String(tab?.label || '').trim();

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
