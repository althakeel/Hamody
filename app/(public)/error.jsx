'use client';

import { useLayoutEffect } from 'react';
import { isDomReconcileError, reloadOnceForDomRace } from '@/lib/domReconcileError';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const CHUNK_RELOAD_KEY = 'hamody-chunk-reload';

export default function PublicError({ error, reset }) {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);
  const message = String(error?.message || '');
  const isChunkError = /chunk|loading|failed to fetch|dynamically imported module/i.test(message);
  const isDomError = isDomReconcileError(error);

  useLayoutEffect(() => {
    if (isDomError) {
      if (!reloadOnceForDomRace()) {
        reset();
      }
      return;
    }

    if (!isChunkError || typeof window === 'undefined') return;
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    window.location.reload();
  }, [isChunkError, isDomError, reset]);

  if (isDomError) {
    return null;
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 py-12 text-center" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="max-w-md">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-xl text-amber-700">
          !
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">{tx('This page could not load', 'تعذر تحميل هذه الصفحة')}</h1>
        <p className="mt-3 text-sm text-slate-600">
          {isChunkError
            ? tx(
                'The page script failed to download. This often happens after a new deploy — reload to fetch the latest files.',
                'تعذر تنزيل ملفات الصفحة. يحدث هذا غالبًا بعد تحديث الموقع — أعد التحميل لجلب أحدث الملفات.',
              )
            : tx(
                'Something went wrong while opening this page. Please try again.',
                'حدث خطأ أثناء فتح هذه الصفحة. يرجى المحاولة مرة أخرى.',
              )}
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
            onClick={() => window.history.back()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            {tx('Back', 'رجوع')}
          </button>
        </div>
      </div>
    </div>
  );
}
