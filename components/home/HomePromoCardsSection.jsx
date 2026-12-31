'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SafeNextImage from '@/components/SafeNextImage';
import { HOME_SECTION_CLASS, HOME_SECTION_INNER_CLASS, HOME_SECTION_TITLE_CLASS } from '@/lib/storefrontCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { readableUploadUrl } from '@/lib/readableUploadUrl';
import { DEFAULT_HOME_PROMO_CARDS, pickHomePromoCardImage, visibleHomePromoCards } from '@/lib/homePromoCardsSettings';
import { useStorefrontDevice } from '@/lib/storefrontDevice';

function PromoCard({ card, label, image, isArabic }) {
  const [size, setSize] = useState(null);

  useEffect(() => {
    if (!image) return undefined;
    let cancelled = false;
    const probe = new window.Image();
    probe.onload = () => {
      if (cancelled) return;
      const width = Number(probe.naturalWidth) || 0;
      const height = Number(probe.naturalHeight) || 0;
      if (width > 0 && height > 0) setSize({ width, height });
    };
    probe.src = image;
    return () => {
      cancelled = true;
    };
  }, [image]);

  return (
    <Link
      href={card.href}
      className={`hm-promo-cards__card${card.id === 'offers' ? ' hm-promo-cards__card--offers' : ''}`}
      style={size ? {
        width: size.width,
        maxWidth: '100%',
        aspectRatio: `${size.width} / ${size.height}`,
      } : undefined}
      aria-label={isArabic ? `${label} — تسوق الآن` : `${label} — Shop now`}
    >
      <SafeNextImage
        src={image}
        alt={label}
        fill
        sizes={size ? `${size.width}px` : '500px'}
        className="hm-promo-cards__image"
      />
    </Link>
  );
}

export default function HomePromoCardsSection() {
  const { isArabic } = useStorefrontI18n();
  const device = useStorefrontDevice();
  const [settings, setSettings] = useState(() => visibleHomePromoCards(DEFAULT_HOME_PROMO_CARDS));

  useEffect(() => {
    let cancelled = false;
    fetch('/api/store/appearance/sections/public', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setSettings(visibleHomePromoCards(data.homePromoCards));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!settings.cards.length) return null;

  const title = isArabic ? settings.titleAr : settings.title;

  return (
    <section
      className={`${HOME_SECTION_CLASS} hm-promo-cards`}
      aria-labelledby="hm-promo-cards-heading"
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <div className={`${HOME_SECTION_INNER_CLASS} hm-promo-cards__inner`}>
        <h2 id="hm-promo-cards-heading" className={`${HOME_SECTION_TITLE_CLASS} hm-promo-cards__title`}>
          {title}
        </h2>
        <div className="hm-promo-cards__grid">
          {settings.cards.map((card) => {
            const picked = pickHomePromoCardImage(card, { isArabic, device });
            const image = readableUploadUrl(picked) || picked;
            return (
              <PromoCard
                key={card.id}
                card={card}
                image={image}
                label={isArabic ? card.labelAr : card.label}
                isArabic={isArabic}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
