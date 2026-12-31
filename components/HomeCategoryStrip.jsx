'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getLocalizedCategoryName } from '@/lib/categoryLocalization';
import { toPublicCategoryPath } from '@/lib/categorySlug';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { readableUploadUrl } from '@/lib/readableUploadUrl';
import { isStockedCategory } from '@/lib/categoryProductStats';
import { buildCategoryShopLink, findCategoryForNavItem, prepareCategoryCatalog } from '@/lib/categoryNavigation';
import { HomeCategoryStripSkeleton } from '@/components/home/HomeSectionSkeletons';

const CIRCLE_BACKGROUNDS = {
  'bakhoor-incense-burners': 'radial-gradient(circle at 50% 38%, #6A4330 0%, #3A2418 52%, #24160F 100%)',
  'arabic-coffee-hospitality': 'radial-gradient(circle at 50% 40%, #7A4E30 0%, #4A2C1A 54%, #2C1A10 100%)',
  'haq-al-laila-collection': 'radial-gradient(circle at 50% 36%, #E4D0B0 0%, #C4A57A 58%, #A78458 100%)',
  'ramadan-lanterns-decorations': 'radial-gradient(circle at 50% 40%, #8A5428 0%, #5A3418 55%, #321C0E 100%)',
};

function categoryImage(category, catalog = []) {
  const own = String(category?.image || '').trim();
  if (own) return own;
  const child = (category?.children || []).find((item) => String(item?.image || '').trim());
  if (child) return String(child.image).trim();
  const parentId = String(category?._id || category?.id || '').trim();
  if (!parentId) return '';
  const nested = (Array.isArray(catalog) ? catalog : []).find(
    (item) => String(item?.parentId || '').trim() === parentId && String(item?.image || '').trim(),
  );
  return nested ? String(nested.image).trim() : '';
}

function categoryHref(category, catalog = []) {
  const url = String(category?.url || '').trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/') && !url.startsWith('/category/')) return url;
  return buildCategoryShopLink(category, catalog) || toPublicCategoryPath(category.slug);
}

export default function HomeCategoryStrip({ embedded = false, navItems = null, categorySlugs = null }) {
  const { language, isArabic, t } = useStorefrontI18n();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/categories?includeHidden=1', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { categories: [] }))
      .then((data) => {
        if (!active) return;
        setCategories(Array.isArray(data?.categories) ? data.categories : []);
      })
      .catch(() => {
        if (active) setCategories([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const cards = useMemo(() => {
    const catalog = prepareCategoryCatalog(categories);
    const slugList = Array.isArray(categorySlugs)
      ? categorySlugs.map((slug) => String(slug || '').trim().toLowerCase()).filter(Boolean)
      : [];

    if (slugList.length) {
      return slugList.flatMap((slug) => {
        const match = catalog.find((category) => String(category?.slug || '').trim().toLowerCase() === slug);
        if (!match) return [];
        const title = getLocalizedCategoryName(match, language);
        const image = categoryImage(match, catalog);
        if (!title) return [];
        return [{
          id: String(match._id || slug),
          slug,
          href: categoryHref(match, catalog),
          title,
          image: image ? readableUploadUrl(image) : '',
        }];
      });
    }

    const menuItems = Array.isArray(navItems) ? navItems.filter((item) => String(item?.name || item?.title || '').trim()) : [];

    if (menuItems.length) {
      return menuItems.flatMap((item, index) => {
        const match = findCategoryForNavItem(item, catalog, language);
        const title = getLocalizedCategoryName(match || item, language) || String(item?.name || item?.title || '').trim();
        const image = categoryImage(match, catalog) || String(item?.image || item?.icon || '').trim();
        const href = String(item?.link || item?.href || '').trim() || (match ? categoryHref(match, catalog) : '/shop');
        const slug = String(match?.slug || item?.slug || '').trim().toLowerCase();
        if (!title) return [];
        return [{
          id: String(item?.categoryId || match?._id || item?.slug || `${title}-${index}`),
          slug,
          href: href.startsWith('/') || /^https?:\/\//i.test(href) ? href : categoryHref(match || item, catalog),
          title,
          image: image ? readableUploadUrl(image) : '',
        }];
      });
    }

    return catalog.flatMap((category) => {
      const slug = String(category?.slug || '').trim().toLowerCase();
      if (!slug || String(category?.parentId || '').trim() || !isStockedCategory(category)) return [];
      const title = getLocalizedCategoryName(category, language);
      const image = categoryImage(category, catalog);
      if (!title || !image) return [];
      return [{
        id: String(category._id || slug),
        slug,
        href: categoryHref(category, catalog),
        title,
        image: image ? readableUploadUrl(image) : '',
      }];
    });
  }, [categories, categorySlugs, language, navItems]);

  if (loading) return <HomeCategoryStripSkeleton embedded={embedded} />;
  if (!cards.length) return null;

  return (
    <div className={embedded ? 'w-full min-w-0' : 'home-banner-column'}>
    <section
      aria-label={t('home.shopByCategory.title')}
      lang={isArabic ? 'ar' : 'en'}
      dir={isArabic ? 'rtl' : 'ltr'}
      className="relative overflow-hidden bg-transparent"
    >
      <div className={embedded ? 'relative px-1 py-5' : 'relative px-3 py-5 sm:px-5 sm:py-6 lg:px-6 lg:py-7'}>
        <div className="mb-4 text-center sm:mb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8A7358] sm:text-[11px]">
            {t('home.shopByCategory.kicker')}
          </p>
          <div className="mt-1.5 flex items-center justify-center gap-2.5">
            <span className="hidden h-px w-8 bg-[#C6A15A] sm:block" aria-hidden="true" />
            <h2 className="font-serif text-[20px] font-semibold leading-none text-[#1C3A2A] sm:text-[24px]">
              {t('home.shopByCategory.title')}
            </h2>
            <span className="hidden h-px w-8 bg-[#C6A15A] sm:block" aria-hidden="true" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">
          {cards.map((card) => (
            <Link
              key={card.id}
              href={card.href}
              aria-label={card.title}
              className="group flex min-w-0 flex-col items-center text-center"
            >
              <span
                className="relative flex aspect-square w-[62%] max-w-[132px] items-center justify-center overflow-hidden rounded-full shadow-[0_8px_18px_rgba(72,48,24,0.14)] ring-1 ring-[#E4D3B8] transition duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_22px_rgba(72,48,24,0.18)] sm:max-w-[148px] lg:w-[58%] lg:max-w-[156px]"
                style={{ background: CIRCLE_BACKGROUNDS[card.slug] || 'radial-gradient(circle at 50% 40%, #6A4330 0%, #3A2418 100%)' }}
              >
                {card.image ? (
                  <img
                    src={card.image}
                    alt=""
                    draggable={false}
                    className="h-[78%] w-[78%] object-contain transition duration-300 group-hover:scale-[1.05]"
                  />
                ) : (
                  <span className="text-xl font-semibold text-[#F8F1DE]">{card.title.slice(0, 1)}</span>
                )}
              </span>
              <span className="mt-2.5 max-w-[11.5rem] text-[12px] font-semibold leading-4 text-[#1C3A2A] sm:text-[13px] sm:leading-5">
                {card.title}
              </span>
              <span className="mt-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-[#C6A15A] text-[#1C3A2A] transition group-hover:bg-[#1C3A2A] group-hover:text-[#F8F1DE]">
                <ArrowRight size={12} strokeWidth={2.2} className={isArabic ? 'rotate-180' : ''} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
    </div>
  );
}
