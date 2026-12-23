'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { HOME_SECTION_CLASS, HOME_SECTION_INNER_CLASS } from '@/lib/storefrontCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

function DeliveryMark() {
  return (
    <svg className="hm-delivery__mark" viewBox="0 0 280 150" aria-hidden="true">
      <ellipse cx="148" cy="136" rx="108" ry="8" fill="rgba(0,0,0,.32)" />
      <circle cx="78" cy="46" r="13" fill="#f0c7a0" />
      <path d="M64 62c4-10 24-10 28 0v28H64V62z" fill="#2f6dff" />
      <path d="M64 90h12v28H64zm16 0h12v28H80z" fill="#1d4ed8" />
      <rect x="58" y="70" width="22" height="18" rx="2" fill="#d7b07a" />
      <path d="M96 96h108l22-34h40l18 26v24H96V96z" fill="#b6f000" />
      <path d="M226 62h34l14 24h-48V62z" fill="#d4ff4d" />
      <rect x="236" y="68" width="24" height="14" rx="2" fill="#17202a" />
      <rect x="118" y="74" width="36" height="18" rx="2" fill="#17202a" />
      <circle cx="128" cy="122" r="16" fill="#111" />
      <circle cx="128" cy="122" r="7" fill="#d0d0d0" />
      <circle cx="236" cy="122" r="16" fill="#111" />
      <circle cx="236" cy="122" r="7" fill="#d0d0d0" />
    </svg>
  );
}

export default function FreeDeliveryBanner() {
  const { isArabic } = useStorefrontI18n();
  const [minAmount, setMinAmount] = useState(150);

  useEffect(() => {
    let cancelled = false;
    axios.get('/api/shipping', { timeout: 10000 })
      .then(({ data }) => {
        if (cancelled) return;
        const next = Number(data?.setting?.freeShippingMin);
        if (Number.isFinite(next) && next > 0) setMinAmount(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const amountLabel = Number.isInteger(minAmount) ? String(minAmount) : minAmount.toFixed(0);

  return (
    <section
      className={`${HOME_SECTION_CLASS} hm-delivery`}
      aria-label={isArabic ? 'توصيل مجاني' : 'Free Delivery'}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <div className={HOME_SECTION_INNER_CLASS}>
        <Link href="/shop" className="hm-delivery__banner">
          <div className="hm-delivery__copy hm-delivery__copy--start">
            <p>{isArabic ? 'توصيل مجاني' : 'Free Delivery'}</p>
          </div>
          <DeliveryMark />
          <div className="hm-delivery__copy hm-delivery__copy--end">
            <p>
              {isArabic ? 'للطلبات فوق' : 'For orders'}
              <span>{isArabic ? `${amountLabel} د.إ` : `above ${amountLabel}AED`}</span>
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}
