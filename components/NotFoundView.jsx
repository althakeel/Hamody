'use client';

import Link from 'next/link';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const TOP_CATEGORIES = [
  { name: 'Camping & Outdoor', nameAr: 'التخييم والهواء الطلق', href: '/category/camping-outdoor' },
  { name: 'Kitchen & Dining', nameAr: 'المطبخ والطعام', href: '/category/kitchen-dining' },
  { name: 'Home & Living', nameAr: 'المنزل والمعيشة', href: '/category/home-living' },
  { name: 'All products', nameAr: 'كل المنتجات', href: '/shop' },
];

export default function NotFoundView() {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);

  return (
    <main className="w-full flex-1 bg-white text-slate-900" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-semibold tracking-[0.18em] text-slate-500">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {tx('This page does not exist', 'هذه الصفحة غير موجودة')}
        </h1>
        <p className="mt-3 max-w-xl text-base text-slate-600">
          {tx(
            'The link is out of date or mistyped. Search the store, or browse a category.',
            'الرابط قديم أو مكتوب بشكل خاطئ. ابحث في المتجر أو تصفح فئة.',
          )}
        </p>

        <form action="/shop" method="get" className="mt-8 flex w-full max-w-xl gap-2">
          <label className="sr-only" htmlFor="not-found-search">{tx('Search products', 'البحث عن منتجات')}</label>
          <input
            id="not-found-search"
            name="search"
            type="search"
            required
            placeholder={tx('Search products', 'البحث عن منتجات')}
            className="h-12 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-5 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900"
          />
          <button
            type="submit"
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {tx('Search', 'بحث')}
          </button>
        </form>

        <Link href="/" className="mt-5 inline-flex w-fit text-sm font-semibold text-slate-900 underline underline-offset-4">
          {tx('Back to homepage', 'العودة إلى الصفحة الرئيسية')}
        </Link>

        <section className="mt-12">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            {tx('Popular categories', 'فئات شائعة')}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {TOP_CATEGORIES.map((category) => (
              <li key={category.href}>
                <Link
                  href={category.href}
                  className="inline-flex rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:border-slate-900"
                >
                  {isArabic ? category.nameAr : category.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
