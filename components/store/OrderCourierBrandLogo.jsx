'use client';

import { COURIER_BRAND_LOGOS, getOrderCourierBrand } from '@/lib/orderCourierBrand';

export default function OrderCourierBrandLogo({ order, brand = null, className = '' }) {
  const resolvedBrand = brand || getOrderCourierBrand(order);
  const meta = resolvedBrand ? COURIER_BRAND_LOGOS[resolvedBrand] : null;
  if (!meta) return null;
  return (
    <span
      className={`inline-flex items-center ${className}`.trim()}
      title={`Shipped via ${meta.label}`}
    >
      <img
        src={`${meta.src}?v=2`}
        alt={meta.label}
        className={meta.className}
        loading="lazy"
      />
    </span>
  );
}
