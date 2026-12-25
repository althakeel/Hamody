import { Suspense } from 'react';
import { preload } from 'react-dom';
import { getHomepageData } from '@/lib/homepageData';
import { HOME_PAGE_METADATA } from '@/lib/homepageSeo';
import { withImageKitDelivery } from '@/lib/imageKitDelivery';
import HomePageClient from './HomePageClient';
import HomeLoading from './loading';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata = HOME_PAGE_METADATA;

async function HomeContent() {
  const initialData = await getHomepageData();
  const slides = initialData?.shopShowcase?.config?.fullWidthBannerSliderItems || [];
  const firstSlide = slides.find((slide) => slide?.mobileImage || slide?.image);
  const lcpSource = firstSlide?.mobileImage || firstSlide?.image || '';
  const lcpImage = withImageKitDelivery(lcpSource, { width: 960, quality: 75 });
  if (lcpImage) {
    preload(lcpImage, { as: 'image', fetchPriority: 'high' });
  }
  return <HomePageClient initialData={initialData} />;
}

export default function Home() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}
