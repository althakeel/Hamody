function mediaUrl(entry) {
  if (typeof entry === 'string') return entry.trim();
  if (entry && typeof entry === 'object') {
    return String(entry.url || entry.src || entry.path || entry.data || '').trim();
  }
  return '';
}

function isPlaceholderImage(url = '') {
  const value = String(url || '').trim().toLowerCase();
  if (!value) return true;
  return value.includes('placeholder.png') || value.endsWith('/placeholder') || value === '/placeholder.png';
}

function collectImageUrls(product = {}) {
  const urls = [];
  const images = Array.isArray(product?.images) ? product.images : [];
  for (const image of images) {
    const url = mediaUrl(image);
    if (url && !isPlaceholderImage(url)) urls.push(url);
  }

  const variants = Array.isArray(product?.variants) ? product.variants : [];
  for (const variant of variants) {
    const candidates = [
      variant?.image,
      variant?.imageUrl,
      ...(Array.isArray(variant?.images) ? variant.images : []),
    ];
    for (const image of candidates) {
      const url = mediaUrl(image);
      if (url && !isPlaceholderImage(url)) urls.push(url);
    }
  }

  return urls;
}

export function productHasRealImages(productOrImages) {
  if (Array.isArray(productOrImages)) {
    return collectImageUrls({ images: productOrImages }).length > 0;
  }
  return collectImageUrls(productOrImages || {}).length > 0;
}

export function publishedForProductImages(product, requestedPublished = true) {
  if (!productHasRealImages(product)) return false;
  return requestedPublished !== false;
}
