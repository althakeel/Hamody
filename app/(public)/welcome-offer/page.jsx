'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

function WelcomeOfferForm() {
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);
  const searchParams = useSearchParams();
  const heading = searchParams.get('heading') || tx('Unlock your welcome offer', 'افتح عرض الترحيب');
  const subheading =
    searchParams.get('sub') ||
    tx(
      'Quality, value, and delivery you can trust across the UAE. Sign up to get your offer.',
      'جودة وقيمة وتوصيل يمكنك الوثوق بها في الإمارات. سجّل للحصول على عرضك.',
    );
  const buttonLabel = searchParams.get('cta') || tx('Shop with us', 'تسوق معنا');
  const formStyle = searchParams.get('style') || 'discount';
  const source = searchParams.get('source') || 'welcome_offer';
  const campaignId = searchParams.get('campaign') || '';
  const campaignName = searchParams.get('campaignName') || '';
  const showName = searchParams.get('name') === '1';
  const showPhone = searchParams.get('phone') === '1';

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const response = await fetch('/api/public/email-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: showName ? name : '',
          phone: showPhone ? phone : '',
          source,
          formStyle,
          heading,
          campaignId,
          campaignName,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || tx('Could not submit. Please try again.', 'تعذر الإرسال. يرجى المحاولة مرة أخرى.'));
      }
      setDone(true);
    } catch (err) {
      setError(err.message || tx('Could not submit. Please try again.', 'تعذر الإرسال. يرجى المحاولة مرة أخرى.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md" dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="rounded-2xl border-2 border-dashed border-rose-400 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-3 inline-block rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
          {tx('SAVE NOW', 'وفّر الآن')}
        </div>
        <h1 className="text-2xl font-black tracking-tight text-rose-900 sm:text-[1.7rem]">
          {heading}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-rose-800/90">{subheading}</p>

        {done ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              {tx('You are signed up. Check your inbox for offers from hamody.com.', 'تم تسجيلك. تحقق من بريدك لعروض hamody.com.')}
            </p>
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center rounded-xl bg-stone-700 px-5 py-3 text-sm font-bold text-white hover:bg-stone-800"
            >
              {tx('Continue shopping', 'متابعة التسوق')}
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-3 text-left">
            {showName ? (
              <label className="block text-sm font-semibold text-rose-900">
                {tx('Name', 'الاسم')}
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-rose-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-rose-300 placeholder:text-rose-300 focus:ring-2"
                  placeholder={tx('Enter name', 'أدخل الاسم')}
                  autoComplete="name"
                />
              </label>
            ) : null}
            <label className="block text-sm font-semibold text-rose-900">
              {tx('Email', 'البريد الإلكتروني')}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-rose-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-rose-300 placeholder:text-rose-300 focus:ring-2"
                placeholder={tx('Enter email', 'أدخل البريد')}
                autoComplete="email"
              />
            </label>
            {showPhone ? (
              <label className="block text-sm font-semibold text-rose-900">
                {tx('Phone', 'الهاتف')}
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-rose-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-rose-300 placeholder:text-rose-300 focus:ring-2"
                  placeholder={tx('Enter phone', 'أدخل الهاتف')}
                  autoComplete="tel"
                />
              </label>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 inline-flex w-full items-center justify-center rounded-xl bg-stone-700 px-5 py-3 text-sm font-extrabold text-white hover:bg-stone-800 disabled:opacity-60"
            >
              {submitting ? tx('Submitting…', 'جارٍ الإرسال…') : buttonLabel}
            </button>
            {null}
          </form>
        )}
      </div>
    </div>
  );
}

export default function WelcomeOfferPage() {
  return (
    <main className="min-h-[70vh] bg-[#e8f5ef] px-4 py-14 sm:py-20">
      <Suspense
        fallback={
          <div className="mx-auto max-w-md animate-pulse rounded-2xl border border-rose-200 bg-white p-8">
            <div className="mx-auto h-6 w-40 rounded bg-slate-200" />
            <div className="mx-auto mt-3 h-4 w-56 rounded bg-slate-100" />
            <div className="mt-6 h-11 rounded-lg bg-slate-100" />
          </div>
        }
      >
        <WelcomeOfferForm />
      </Suspense>
    </main>
  );
}
