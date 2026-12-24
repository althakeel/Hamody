/** Courier brand detection for seller orders and filters. */

export function getNextDropAwb(order = {}) {
  const fromNextdrop = String(order?.nextdrop?.awbNumber || '').trim();
  if (fromNextdrop) return fromNextdrop;
  const tracking = String(order?.trackingId || '').trim();
  const courier = String(order?.courier || '').toLowerCase();
  if ((courier === 'nextdrop' || courier.includes('next drop')) && tracking) return tracking;
  if (/^ND\d+/i.test(tracking)) return tracking;
  return '';
}

export function isNextDropOrder(order = {}) {
  return Boolean(getNextDropAwb(order))
    || String(order?.courier || '').toLowerCase() === 'nextdrop'
    || Boolean(order?.nextdrop?.processed);
}

export function isWaslahCourierBrandOrder(order = {}) {
  if (isNextDropOrder(order)) return false;
  const courier = String(order?.courier || '').toLowerCase();
  return Boolean(String(order?.waslah?.orderId || '').trim())
    || Boolean(String(order?.waslah?.emxTrackingNumber || '').trim())
    || Boolean(String(order?.waslah?.trackingNumber || '').trim())
    || courier.includes('waslah')
    || courier.includes('emx');
}

/** Which courier brand logo to show on an order row. */
export function getOrderCourierBrand(order = {}) {
  if (isNextDropOrder(order)) return 'nextdrop';
  if (isWaslahCourierBrandOrder(order)) return 'waslah';
  return null;
}

export const COURIER_BRAND_LOGOS = {
  nextdrop: {
    src: '/logo/couriers/nextdrop.png',
    label: 'Next Drop',
    className: 'h-5 w-auto max-w-[88px] object-contain',
  },
  waslah: {
    src: '/logo/couriers/waslah.png',
    label: 'Waslah',
    className: 'h-5 w-auto max-w-[28px] object-contain',
  },
};

export const COURIER_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All couriers' },
  { value: 'WASLAH', label: 'Waslah', brand: 'waslah' },
  { value: 'NEXTDROP', label: 'Next Drop', brand: 'nextdrop' },
];
