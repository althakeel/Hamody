'use client';

import Image from '@/components/SafeNextImage';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import Counter from '@/components/Counter';
import { resolveCartLinePriceDisplay } from '@/lib/cartPriceDisplay';
import { getProductThumbnailUrl } from '@/lib/productMedia';
import { cardImageSrc } from '@/lib/cardImage';
import { AedText, StruckPrice } from '@/components/CurrencySymbol';
import NewProductTagBadge from '@/components/NewProductTagBadge';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { getLocalizedProductName } from '@/lib/displayText';
const LINE_TOTAL_CLASS =
  'text-end tabular-nums text-[clamp(15px,4vw,18px)] font-bold text-[#C4A046]';

function formatMoney(currency, amount) {
  return (
    <AedText currency={currency}>
      {`${currency} ${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
    </AedText>
  );
}

export default function CartLineItem({
  item,
  maxQty,
  currency = 'AED',
  onRemove,
  onDecrease,
  isRemoving = false,
  isOutOfStock = false,
  productHref,
}) {
  const { t, language } = useStorefrontI18n();
  const cartKey = item._cartKey || item._id;
  const pricing = resolveCartLinePriceDisplay(item);
  const displayName = getLocalizedProductName(item, language, item.name);
  const imageSrc = cardImageSrc(getProductThumbnailUrl(item) || item.images?.[0] || '/placeholder.png', 256);

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border bg-white p-4 shadow-[0_8px_24px_rgba(120,90,40,0.06)] transition-shadow hover:shadow-[0_10px_28px_rgba(120,90,40,0.1)] sm:p-5 ${
        isOutOfStock ? 'border-red-100 bg-red-50/30' : 'border-[#F0E4D2]'
      }`}
    >
      <div className="flex gap-4 sm:gap-5">
        <Link
          href={productHref || `/product/${item.slug || item._productId || item._id}`}
          className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#F3E7D4] bg-[#FBF7F0] sm:h-28 sm:w-28"
        >
          <Image
            src={imageSrc}
            alt={displayName}
            fill
            sizes="112px"
            className="object-contain p-2"
          />
          <NewProductTagBadge product={item} size="thumb" />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3 pr-1">
            <div className="min-w-0 flex-1">
              <Link
                href={productHref || `/product/${item.slug || item._productId || item._id}`}
                className="line-clamp-2 text-sm font-semibold leading-snug text-[#1B2430] transition-colors hover:text-[#A67C2D] sm:text-base"
              >
                {displayName}
              </Link>

              {isOutOfStock ? (
                <span className="mt-2 inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-red-700">
                  {t('cart.outOfStock')}
                </span>
              ) : null}

              {!item._isFreeGift ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-sm font-bold text-[#C4A046] sm:text-base">
                    {formatMoney(currency, pricing.saleUnit)}
                    <span className="ms-1 text-xs font-medium text-[#8B8175]">{t('cart.each')}</span>
                  </p>
                  {pricing.hasDiscount ? (
                    <>
                      <StruckPrice className="text-sm text-slate-400 tabular-nums">
                        {formatMoney(currency, pricing.regularUnit)}
                      </StruckPrice>
                      <span className="rounded-md bg-[#FDE8E4] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[#D4533A]">
                        {t('cart.offPercent', { discount: pricing.discountPercent })}
                      </span>
                    </>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-sm font-semibold text-emerald-600">{t('cart.free')}</p>
              )}
            </div>

            {!item._isFreeGift ? (
              <button
                type="button"
                onClick={() => onRemove?.(cartKey)}
                disabled={isRemoving}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#C4B5A0] transition-colors hover:bg-[#FBF3E6] hover:text-[#D4533A] disabled:opacity-50"
                aria-label={t('cart.removeItem')}
              >
                <Trash2 size={18} />
              </button>
            ) : (
              <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                {t('cart.autoAdded')}
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              {item._isFreeGift ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                  {t('cart.qtyGift')}
                </span>
              ) : (
                <Counter
                  productId={cartKey}
                  maxQty={maxQty}
                  product={item}
                  variant="cart"
                  onDecrease={onDecrease ? () => onDecrease(cartKey, item) : undefined}
                />
              )}
            </div>

            <div className="text-right">
              <p className="text-[11px] font-medium text-[#8B8175] sm:text-xs">
                {t('cart.subtotal')}
              </p>
              {item._isFreeGift ? (
                <p className={LINE_TOTAL_CLASS}>{t('cart.free')}</p>
              ) : (
                <>
                  <p className={LINE_TOTAL_CLASS}>
                    {formatMoney(currency, pricing.saleLineTotal)}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
