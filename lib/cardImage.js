import { withImageKitDelivery } from '@/lib/imageKitDelivery';
import { readableUploadUrl } from '@/lib/readableUploadUrl';

const PRODUCT_IMAGE_HOST = 'store1920-images.s3.ap-south-1.amazonaws.com';
export const CARD_IMAGE_WIDTH = 384;
export const GALLERY_IMAGE_WIDTH = 1280;
const DELIVERY_WIDTHS = [256, 384, 512, 768, 1280];

function snapDeliveryWidth(width) {
  const requested = Math.round(Number(width) || CARD_IMAGE_WIDTH);
  return DELIVERY_WIDTHS.find((value) => value >= requested) || 1280;
}

function isCardSource(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== PRODUCT_IMAGE_HOST) return false;
    return parsed.pathname.startsWith('/products/') || parsed.pathname.startsWith('/categories/');
  } catch {
    return false;
  }
}

/** Card-sized delivery URL. Full product photos stay on the product page. */
export function cardImageSrc(url = '', width = CARD_IMAGE_WIDTH) {
  const raw = readableUploadUrl(String(url || '').trim());
  if (!raw || raw.startsWith('/api/img')) return raw;

  const w = snapDeliveryWidth(width);
  if (raw.includes('imagekit.io')) {
    return withImageKitDelivery(raw, { width: w, quality: 60 });
  }
  if (raw.startsWith('/api/media/products/') || raw.startsWith('/api/media/categories/')) {
    return `${raw}${raw.includes('?') ? '&' : '?'}w=${w}`;
  }
  if (!isCardSource(raw)) return raw;
  return `/api/img?w=${w}&src=${encodeURIComponent(raw)}`;
}
