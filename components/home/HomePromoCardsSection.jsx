'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import SafeNextImage from '@/components/SafeNextImage';
import { HOME_SECTION_CLASS, HOME_SECTION_INNER_CLASS, HOME_SECTION_TITLE_CLASS } from '@/lib/storefrontCarousel';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const CARDS = [
  {
    key: 'arrivals',
    href: '/slider/new-arrivals',
    image: '/banners/home-card-new-arrivals.webp',
    label: 'New Arrivals',
    labelAr: 'وصل حديثاً',
  },
  {
    key: 'offers',
    href: '/slider/special-offers',
    image: '/banners/home-card-special-offers.webp',
    label: 'Special Offers',
    labelAr: 'عروض خاصة',
  },
];

function motionReduced() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canHover() {
  return typeof window !== 'undefined'
    && window.matchMedia('(hover: hover)').matches;
}

function PromoCard({ card, label, isArabic, index }) {
  const cardRef = useRef(null);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || motionReduced() || !canHover()) return undefined;
    let raf = 0;
    let x = 0;
    let y = 0;
    const onMove = (event) => {
      const rect = node.getBoundingClientRect();
      x = (event.clientX - rect.left) / rect.width - 0.5;
      y = (event.clientY - rect.top) / rect.height - 0.5;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        node.style.setProperty('--mx', x.toFixed(3));
        node.style.setProperty('--my', y.toFixed(3));
      });
    };
    const onLeave = () => {
      node.style.setProperty('--mx', '0');
      node.style.setProperty('--my', '0');
    };
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerleave', onLeave);
    return () => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', onLeave);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <Link
      ref={cardRef}
      href={card.href}
      className={`hm-promo-cards__card${card.key === 'offers' ? ' hm-promo-cards__card--offers' : ''}`}
      style={{ '--i': index }}
      aria-label={isArabic ? `${label} — تسوق الآن` : `${label} — Shop now`}
    >
      <SafeNextImage
        src={card.image}
        alt={label}
        fill
        sizes="50vw"
        className="hm-promo-cards__image"
      />
      <span className="hm-promo-cards__frame" aria-hidden="true" />
    </Link>
  );
}

export default function HomePromoCardsSection() {
  const { isArabic } = useStorefrontI18n();
  const sectionRef = useRef(null);
  const [motion, setMotion] = useState('');

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return undefined;
    if (motionReduced() || !('IntersectionObserver' in window)) {
      setMotion('is-in');
      return undefined;
    }

    setMotion('is-armed');
    let frame1 = 0;
    let frame2 = 0;
    const reveal = () => {
      frame1 = window.requestAnimationFrame(() => {
        frame2 = window.requestAnimationFrame(() => setMotion('is-armed is-in'));
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      reveal();
      observer.disconnect();
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    observer.observe(root);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame1);
      window.cancelAnimationFrame(frame2);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`${HOME_SECTION_CLASS} hm-promo-cards${motion ? ` ${motion}` : ''}`}
      aria-labelledby="hm-promo-cards-heading"
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <div className={`${HOME_SECTION_INNER_CLASS} hm-promo-cards__inner`}>
        <h2 id="hm-promo-cards-heading" className={`${HOME_SECTION_TITLE_CLASS} hm-promo-cards__title`}>
          {isArabic ? 'استكشف المزيد' : 'Explore More'}
        </h2>
        <div className="hm-promo-cards__grid">
          {CARDS.map((card, index) => (
            <PromoCard
              key={card.key}
              card={card}
              label={isArabic ? card.labelAr : card.label}
              isArabic={isArabic}
              index={index}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
