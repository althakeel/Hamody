import React, { useEffect } from "react";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useStorefrontMarket } from '@/lib/useStorefrontMarket';
import CurrencySymbol from '@/components/CurrencySymbol';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

export function CartSummaryActions({
  checkoutDisabled = false,
  className = '',
  layout = 'stacked',
}) {
  const router = useRouter();
  const { t } = useStorefrontI18n();

  const continueButton = (
    <button
      type="button"
      className="w-full rounded-2xl border border-[#E7D7B8] bg-white py-3.5 text-sm font-semibold text-[#1B2430] transition hover:bg-[#FBF7F0]"
      onClick={() => router.push('/shop')}
    >
      {t('cart.continueShopping')}
    </button>
  );

  const checkoutButton = (
    <button
      type="button"
      className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-white transition ${
        checkoutDisabled
          ? 'cursor-not-allowed bg-[#C9B89A]'
          : 'bg-[linear-gradient(180deg,#E2B85A_0%,#C4922E_100%)] shadow-[0_8px_18px_rgba(166,124,45,0.28)] hover:brightness-105'
      }`}
      onClick={() => {
        if (checkoutDisabled) return;
        router.push('/checkout');
      }}
      disabled={checkoutDisabled}
    >
      <Lock size={16} className="shrink-0" />
      <span className="text-sm font-bold">
        {checkoutDisabled ? t('cart.checkoutUnavailable') : t('cart.checkout')}
      </span>
    </button>
  );

  if (layout === 'row') {
    return (
      <div className={`flex gap-2 ${className}`}>
        <div className="flex-1">{continueButton}</div>
        <div className="flex-1">{checkoutButton}</div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="mb-3">{checkoutButton}</div>
      {continueButton}
    </div>
  );
}

export default function CartSummaryBox({
  subtotal,
  shipping,
  total,
  productValue = null,
  discount = null,
  checkoutDisabled = false,
  checkoutNote = "",
  showShipping = true,
  hideMobileActions = false,
}) {
  const { market, formatAmount } = useStorefrontMarket();
  const { t } = useStorefrontI18n();
  // Temporarily hidden on cart — keep Tabby available at checkout.
  const showTabbyPromo = false;
  const tabbyPublicKey = process.env.NEXT_PUBLIC_TABBY_PUBLIC_KEY || '';
  const tabbyMerchantCode = process.env.NEXT_PUBLIC_TABBY_MERCHANT_CODE || process.env.TABBY_MERCHANT_CODE || 'HAMODY';

  const listValue = Number(productValue);
  const discountAmount = Number(discount);
  const showPriceBreakdown =
    Number.isFinite(listValue)
    && Number.isFinite(discountAmount)
    && listValue > Number(subtotal || 0)
    && discountAmount > 0.009;

  useEffect(() => {
    if (!showTabbyPromo) return undefined;
    if (typeof window === 'undefined') return undefined;

    const initTabbyPromo = () => {
      if (!window.TabbyPromo || !tabbyPublicKey || !tabbyMerchantCode) return;
      const price = Number(total || 0).toFixed(2);
      if (Number(price) <= 0) return;

      try {
        new window.TabbyPromo({
          selector: '#tabbyPromoCart',
          currency: 'AED',
          price,
          lang: 'en',
          source: 'cart',
          shouldInheritBg: false,
          publicKey: tabbyPublicKey,
          merchantCode: tabbyMerchantCode,
        });
      } catch (error) {
        console.error('TabbyPromo init failed on cart page:', error);
      }
    };

    if (window.TabbyPromo) {
      initTabbyPromo();
      return undefined;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.tabby.ai/tabby-promo.js';
    script.async = true;
    script.onload = initTabbyPromo;
    document.body.appendChild(script);
    return undefined;
  }, [showTabbyPromo, total, tabbyPublicKey, tabbyMerchantCode]);

  return (
    <div className="w-full min-w-0 rounded-2xl border border-[#F0E4D2] bg-white p-4 shadow-[0_8px_24px_rgba(120,90,40,0.06)] sm:p-6">
      <div className="mb-4">
        <h2 className="mb-5 text-center text-xl font-bold text-[#1B2430]">{t('cart.orderSummary')}</h2>
        {showPriceBreakdown ? (
          <>
            <div className="mb-3 flex min-w-0 items-start justify-between gap-3 text-sm text-[#6B6258]">
              <span className="min-w-0">{t('cart.productValue')}</span>
              <span className="inline-flex shrink-0 items-baseline gap-1 text-end tabular-nums text-[#1B2430]"><CurrencySymbol currency={market.currency} />{formatAmount(listValue)}</span>
            </div>
            <div className="mb-1 flex min-w-0 items-start justify-between gap-3 text-sm font-semibold text-[#D4533A]">
              <span className="min-w-0">{t('cart.discount')}</span>
              <span className="inline-flex shrink-0 items-baseline gap-1 text-end tabular-nums">− <CurrencySymbol currency={market.currency} />{formatAmount(discountAmount)}</span>
            </div>
            <p className="mb-3 text-xs leading-5 text-[#8B8175]">{t('cart.saleSavingsHint')}</p>
          </>
        ) : (
          <div className="mb-3 flex min-w-0 items-start justify-between gap-3 text-sm text-[#6B6258]">
            <span className="min-w-0">{t('cart.productValue')}</span>
            <span className="inline-flex shrink-0 items-baseline gap-1 text-end tabular-nums text-[#1B2430]"><CurrencySymbol currency={market.currency} />{formatAmount(subtotal)}</span>
          </div>
        )}
        {showShipping && (
          <div className="mb-2 flex min-w-0 items-start justify-between gap-3 text-sm">
            <span className={shipping === 0 ? 'text-green-600' : 'text-gray-400'}>
              {t('cart.shipping')}
            </span>
            <span className={shipping === 0 ? 'text-green-600 font-semibold' : 'text-gray-400'}>
              {shipping === 0 ? t('cart.free') : (
                <span className="inline-flex items-baseline gap-1">
                  <CurrencySymbol currency={market.currency} />
                  {formatAmount(shipping)}
                </span>
              )}
            </span>
          </div>
        )}
        <div className="mt-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-[#F8F1DE] px-4 py-3.5 font-bold text-[#1B2430]">
          <span>{t('cart.total')}</span>
          <span className="inline-flex items-baseline gap-1 text-lg tabular-nums text-[#C4A046]"><CurrencySymbol currency={market.currency} />{formatAmount(total)}</span>
        </div>
        {showTabbyPromo ? <div id="tabbyPromoCart" className="mt-3" /> : null}
      </div>
      {checkoutNote && (
        <p className="text-xs text-red-600 mb-3">{checkoutNote}</p>
      )}
      <div className={hideMobileActions ? 'hidden lg:block' : ''}>
        <CartSummaryActions checkoutDisabled={checkoutDisabled} />
      </div>
    </div>
  );
}
