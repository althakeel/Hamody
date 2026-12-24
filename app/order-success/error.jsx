'use client';

import { useEffect } from 'react';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

export default function OrderError({ error, reset }) {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);

  useEffect(() => {
    console.error('[order] page error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 py-12 text-center" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold text-slate-900">{tx('Order page could not load', 'تعذر تحميل صفحة الطلب')}</h1>
        <p className="mt-3 text-sm text-slate-600">
          {tx('Something went wrong while loading your order. Please try again.', 'حدث خطأ أثناء تحميل طلبك. يرجى المحاولة مرة أخرى.')}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            {tx('Reload', 'إعادة التحميل')}
          </button>
          <button
            type="button"
            onClick={() => { window.location.href = '/'; }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            {tx('Home', 'الرئيسية')}
          </button>
        </div>
      </div>
    </div>
  );
}
