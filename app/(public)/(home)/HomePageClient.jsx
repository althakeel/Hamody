'use client';

import { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { HOME_SECTION_STACK_CLASS } from '@/lib/storefrontCarousel';
import { hasShowcaseBannerImage } from '@/lib/showcaseBannerImages';
import { normalizeStorefrontCategoryHref } from '@/lib/categorySlug';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { findTopDealsSection, isTopDealsVisibleOnWebsite } from '@/lib/homeTopDeals';
import { HomeProductGridSkeleton } from '@/components/home/HomeSectionSkeletons';

import HeroBannerSlider from '@/components/HeroBannerSlider';
import ShopShowcaseSection from '@/components/ShopShowcaseSection';
import FeaturedProductsSection from '@/components/LatestProducts';
import SectionReveal from '@/components/SectionReveal';
import Section3 from '@/components/section3';
import RecommendedProducts from '@/components/RecommendedProducts';
import BrandsBannerProducts from '@/components/BrandsBannerProducts';
import CategoryInterestSection from '@/components/CategoryInterestSection';
import HomePromoCardsSection from '@/components/home/HomePromoCardsSection';
import OudBannerDive from '@/components/OudBannerDive';
import Section4 from '@/components/section4';
import BannerSlider from '@/components/BannerSlider';
import BannerSlider2 from '@/components/BannerSlider2';
import HomeCategories from '@/components/HomeCategories';
const RecentSearchProducts = dynamic(() => import('@/components/RecentSearchProducts'), {
  ssr: false,
  loading: () => <HomeProductGridSkeleton count={5} />,
});

export default function HomePageClient({ initialData }) {
  const { isArabic } = useStorefrontI18n();
  const {
    shopShowcase = { config: null, sectionProducts: [], products: [], categories: [] },
    homeSections = [],
    featuredSections = [],
    featuredSectionsCount = 0,
    featuredProducts = { products: [] },
    appearance = {},
    topDealsProducts = [],
    storeSettings = {},
    brands = [],
    collections = [],
  } = initialData || {};

  const shopShowcaseConfig = shopShowcase?.config || null;

  const showHeroCategories = useMemo(
    () =>
      homeSections.some(
        (section) =>
          section?.isActive !== false &&
          (section?.sectionType === 'hero_categories' || section?.section === 'home_categories_slider')
      ),
    [homeSections]
  );

  const showBanner2 = useMemo(() => {
    if (!shopShowcaseConfig || shopShowcaseConfig.secondaryBannerSliderEnabled === false) return false;
    return (shopShowcaseConfig.secondaryBannerSliderItems || []).some((item) => hasShowcaseBannerImage(item));
  }, [shopShowcaseConfig]);

  const showPrimaryBanner =
    featuredSectionsCount === 0 &&
    shopShowcaseConfig?.bannerSliderEnabled !== false &&
    (shopShowcaseConfig?.bannerSliderItems || []).some((item) => hasShowcaseBannerImage(item));

  const brandsBannerViewAllHref = (() => {
    const bannerLink = (shopShowcaseConfig?.brandsBannerItems || [])
      .map((item) => String(item?.link || '').trim())
      .find(Boolean);
    if (!bannerLink) return '/shop';
    const href = normalizeStorefrontCategoryHref(bannerLink);
    return href && href !== '#' ? href : '/shop';
  })();

  const topDealsSection = findTopDealsSection(homeSections);
  const showTopDeals = isTopDealsVisibleOnWebsite(topDealsSection) && topDealsProducts.length > 0;

  return (
    <div className={`flex-1 bg-white ${shopShowcaseConfig?.fullWidthBannerEnabled ? '' : 'pt-5 sm:pt-6'}`}>
      {shopShowcaseConfig?.fullWidthBannerEnabled ? null : (
        <HeroBannerSlider showcaseConfig={shopShowcaseConfig} showcaseReady />
      )}
      <h1 className="sr-only">
        {isArabic
          ? 'تسوق المنحوتات التقليدية ومستلزمات التخييم في الإمارات'
          : 'Shop traditional sculptures and outdoor camping in the UAE'}
      </h1>
      <div className={`${HOME_SECTION_STACK_CLASS} w-full min-w-0 pb-8`}>
        <ShopShowcaseSection
          initialShowcaseData={shopShowcase}
          initialStoreSettings={storeSettings}
          skipInitialFetch
        />
        <CategoryInterestSection initialBrands={brands} />
        <SectionReveal>
          <FeaturedProductsSection
            initialProducts={featuredProducts?.products || []}
            initialLayout={{
              ...(appearance?.homeMenuCategories || {}),
              itemsPerRow: featuredProducts?.columns || appearance?.homeMenuCategories?.itemsPerRow,
              rows: featuredProducts?.rows || appearance?.homeMenuCategories?.rows,
            }}
            sectionTitle={featuredProducts?.sectionTitle || ''}
            sectionTitleAr={featuredProducts?.sectionTitleAr || ''}
            sectionDescription={featuredProducts?.sectionDescription || ''}
            sectionDescriptionAr={featuredProducts?.sectionDescriptionAr || ''}
          />
        </SectionReveal>
        {shopShowcaseConfig?.brandsBannerHidden !== true ? (
          <OudBannerDive config={shopShowcaseConfig} />
        ) : null}
        {shopShowcaseConfig?.brandsBannerHidden !== true ? (
          <BrandsBannerProducts
            products={shopShowcase?.brandsBannerProducts || []}
            productIds={shopShowcase?.brandsBannerProductIds || []}
            title={shopShowcaseConfig?.brandsBannerProductsTitle || ''}
            titleAr={shopShowcaseConfig?.brandsBannerProductsTitleAr || ''}
            columns={shopShowcaseConfig?.brandsBannerColumns}
            rows={shopShowcaseConfig?.brandsBannerRows}
            viewAllHref={brandsBannerViewAllHref}
          />
        ) : null}
        {showHeroCategories ? (
          <HomeCategories />
        ) : null}

        {showPrimaryBanner ? (
          <BannerSlider config={shopShowcaseConfig} />
        ) : null}

        {showTopDeals ? (
          <SectionReveal>
            <Section3
              homeSections={homeSections}
              sectionsLoading={false}
              initialProducts={topDealsProducts}
              initialTitle={topDealsSection?.title || ''}
            />
          </SectionReveal>
        ) : null}

        <SectionReveal>
          <Section4 sections={featuredSections} loading={false} collections={collections} />
        </SectionReveal>

        <HomePromoCardsSection />

        {showBanner2 ? (
          <BannerSlider2 config={shopShowcaseConfig} />
        ) : null}

        <SectionReveal>
          <RecentSearchProducts />
        </SectionReveal>
        <SectionReveal>
          <RecommendedProducts initialProducts={initialData?.recommendedProducts || []} />
        </SectionReveal>
      </div>
    </div>
  );
}
