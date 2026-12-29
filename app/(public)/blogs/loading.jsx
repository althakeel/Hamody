import { BlogListSkeleton } from '@/components/home/HomeSectionSkeletons';

export default function BlogsLoading() {
  return (
    <div className="storefront-navbar-inner py-8">
      <div className="mb-6 h-8 w-32 animate-pulse rounded bg-slate-200" />
      <BlogListSkeleton />
    </div>
  );
}
