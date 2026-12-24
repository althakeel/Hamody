'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

function PaymentSuccessContent() {
  const params = useSearchParams();
  const { isArabic } = useStorefrontI18n();
  const tx = (en, ar) => (isArabic ? ar : en);
  const sessionId = params.get('session_id');
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    setMessage(tx('Confirming your payment...', 'جارٍ تأكيد الدفع...'));
    if (!sessionId) {
      setStatus('error');
      setMessage(tx('Missing payment session.', 'جلسة الدفع غير موجودة.'));
      return;
    }

    (async () => {
      try {
        const res = await fetch('/api/abandoned-cart-recovery/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        const data = await res.json();

        if (!res.ok) {
          setStatus('error');
          setMessage(data.error || tx('We could not confirm your payment yet.', 'تعذر تأكيد دفعتك بعد.'));
          return;
        }

        setStatus('success');
        setMessage(tx('Payment received. Your order has been confirmed.', 'تم استلام الدفع. تم تأكيد طلبك.'));
      } catch {
        setStatus('error');
        setMessage(tx('Something went wrong while confirming your payment.', 'حدث خطأ أثناء تأكيد دفعتك.'));
      }
    })();
  }, [sessionId, isArabic]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center" dir={isArabic ? 'rtl' : 'ltr'}>
      {status === 'loading' ? (
        <Loader2 className="mb-4 h-12 w-12 animate-spin text-emerald-600" />
      ) : status === 'success' ? (
        <CheckCircle2 className="mb-4 h-12 w-12 text-emerald-600" />
      ) : (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-xl text-amber-700">!</div>
      )}

      <h1 className="text-2xl font-bold text-slate-900">
        {status === 'success' ? tx('Payment successful', 'تم الدفع بنجاح') : status === 'loading' ? tx('Processing payment', 'جارٍ معالجة الدفع') : tx('Payment pending', 'الدفع معلّق')}
      </h1>
      <p className="mt-3 text-slate-600">{message}</p>

      <Link
        href="/"
        className="mt-8 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-black"
      >
        {tx('Continue shopping', 'متابعة التسوق')}
      </Link>
    </div>
  );
}

export default function AbandonedCartPaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-slate-500">...</div>}>
      <PaymentSuccessContent />
    </Suspense>
  );
}
