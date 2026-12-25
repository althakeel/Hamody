'use client';

import Link from 'next/link';
import { ChevronRight, Layers, ShoppingCart } from 'lucide-react';
import { decodeHtmlEntities } from '@/lib/displayText';
import { getLocalizedCategoryName } from '@/lib/categoryLocalization';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { resolveCategoryHref } from '@/lib/categoryTreeUtils';
import RecentlyViewedSection from '@/components/categories/RecentlyViewedSection';
import { cardImageSrc } from '@/lib/cardImage';

function getCategoryLabel(category, language) {
  return decodeHtmlEntities(getLocalizedCategoryName(category, language));
}

function CategoryHref({ category, ancestors = [], className, children }) {
  const href = resolveCategoryHref(ancestors, category);
  if (!href || href === '/shop') {
    return <span className={className}>{children}</span>;
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function findCategoryImage(category, childrenByParent) {
  const own = String(category?.image || '').trim();
  if (own) return own;
  const children = childrenByParent[String(category?._id)] || [];
  for (const child of children) {
    const nested = findCategoryImage(child, childrenByParent);
    if (nested) return nested;
  }
  return '';
}

function CollectionsHero({ count, t }) {
  return (
    <div className="relative mb-5 h-[12.5rem] overflow-hidden rounded-2xl bg-[#E8B57A] shadow-[0_10px_28px_rgba(120,70,20,0.08)] sm:mb-6 sm:h-[13.5rem] sm:rounded-[1.4rem] md:aspect-[1024/320] md:h-auto lg:mb-8 lg:aspect-[1024/304]">
      <picture className="absolute inset-0 block h-full w-full">
        <source media="(min-width: 1024px)" srcSet="/banners/collections-web.webp?v=2" />
        <source media="(min-width: 768px)" srcSet="/banners/collections-tab.webp" />
        <img
          src="/banners/collections-phone.webp"
          alt=""
          className="h-full w-full object-cover object-center rtl:-scale-x-100"
        />
      </picture>
      <div className="absolute inset-y-0 left-0 z-[1] w-[62%] bg-gradient-to-r from-[#F3D7B0]/95 via-[#F3D7B0]/70 to-transparent rtl:left-auto rtl:right-0 rtl:bg-gradient-to-l" />
      <div className="relative z-10 flex h-full w-[58%] min-w-0 flex-col justify-center gap-1 px-4 py-4 md:w-[48%] md:px-7 md:py-0 lg:w-[46%] lg:py-0 lg:pe-10 lg:ps-16">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6B3A24] sm:gap-2 sm:text-[11px] sm:tracking-[0.22em] lg:text-xs">
          <span className="h-px w-3 bg-[#C4A046] sm:w-7" />
          {t('categories.eyebrow')}
          <span className="h-px w-3 bg-[#C4A046] sm:w-7" />
        </p>
        <h1
          className="text-2xl leading-tight text-[#5C241C] sm:text-3xl lg:text-4xl xl:text-5xl"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          {t('categories.title')}
        </h1>
        <p className="line-clamp-2 max-w-md text-xs leading-snug text-[#5C3A28] sm:text-sm lg:text-base">
          {t('categories.subtitle', { count })}
        </p>
        <span className="mt-1 inline-flex w-fit max-w-full items-center gap-1 whitespace-nowrap rounded-full bg-[#6B2424] px-2.5 py-1 text-[10px] font-semibold leading-none text-[#F8E7C8] sm:mt-2.5 sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs">
          <Layers className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" strokeWidth={1.8} />
          {t('categories.badge', { count })}
          <ChevronRight className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5 rtl:rotate-180" strokeWidth={1.8} />
        </span>
      </div>
    </div>
  );
}

function EmptyCategoriesState({ t, isArabic }) {
  return (
    <div
      className="mx-auto flex min-h-[50vh] max-w-[1400px] flex-col items-center justify-center bg-white px-4 py-20 text-center"
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <p className="text-xl font-semibold text-[#5C241C]">{t('categories.emptyTitle')}</p>
      <p className="mt-2 max-w-md text-sm text-[#6B5A4E]">{t('categories.emptySubtitle')}</p>
    </div>
  );
}

export default function CategoriesDirectoryView({
  parentCategories,
  childrenByParent,
  productImagesById = {},
}) {
  const { t, language, isArabic } = useStorefrontI18n();

  if (!parentCategories.length) {
    return <EmptyCategoriesState t={t} isArabic={isArabic} />;
  }

  return (
    <div className="min-h-screen bg-white" dir={isArabic ? 'rtl' : 'ltr'}>
      <section className="bg-white">
        <div className="relative mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
          <CollectionsHero count={parentCategories.length} t={t} />
          <nav className="relative z-10 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4" aria-label={t('categories.title')}>
            {parentCategories.map((parent, index) => {
              const label = getCategoryLabel(parent, language);
              const image = cardImageSrc(
                findCategoryImage(parent, childrenByParent)
                || productImagesById[String(parent._id)]
                || '',
              );
              return (
                <CategoryHref
                  key={parent._id}
                  category={parent}
                  className="group flex flex-col overflow-hidden rounded-[1.35rem] bg-[#F6E7D4] p-2 shadow-[0_8px_22px_rgba(120,80,30,0.06)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(120,80,30,0.12)]"
                >
                  <span className="relative block aspect-square overflow-hidden rounded-[1.05rem] bg-[#EFE2D0]">
                    {image ? (
                      <img
                        src={image}
                        alt=""
                        loading={index < 6 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="h-full w-full object-contain object-center"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-full items-center justify-center text-4xl text-[#5C241C]/40"
                        style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                      >
                        {label.trim().charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2.5 px-2 py-3">
                    <ShoppingCart className="h-[18px] w-[18px] shrink-0 text-[#C4922E]" strokeWidth={1.7} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[#3F2418]">
                      {label}
                    </span>
                  </span>
                </CategoryHref>
              );
            })}
          </nav>
        </div>
      </section>
      <RecentlyViewedSection />
    </div>
  );
}
