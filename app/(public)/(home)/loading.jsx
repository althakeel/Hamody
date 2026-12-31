import {
  HomeBannerSkeleton,
  HomeProductGridSkeleton,
} from '@/components/home/HomeSectionSkeletons';

export default function HomeLoading() {
  return (
    <div data-home-page className="bg-[#F7F1E6] pb-8">
      <div className="h-[100px] animate-pulse bg-slate-100 sm:h-[320px]" />
      <div className="mt-6 space-y-6">
        <HomeProductGridSkeleton count={4} />
        <HomeBannerSkeleton />
      </div>
    </div>
  );
}
