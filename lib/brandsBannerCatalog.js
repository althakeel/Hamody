import { cleanDisplayText } from '@/lib/displayText';
import { isProductPublished, isStorefrontProductInStock } from '@/lib/productVisibility';
import { normalizeProductSku } from '@/lib/productSkuDedupe';

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeBrandsBannerProductName(name = '') {
  return cleanDisplayText(name)
    .replace(/\u00c2/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

export function brandsBannerNameSearchRegex(name = '') {
  const tokens = normalizeBrandsBannerProductName(name).split(' ').filter(Boolean);
  if (tokens.length < 2) return null;
  return new RegExp(tokens.map(escapeRegex).join('.*'), 'i');
}

export function isBrandsBannerStorefrontProduct(product) {
  return Boolean(product) && isProductPublished(product) && isStorefrontProductInStock(product);
}

function productKey(product) {
  return String(product?._id || product?.id || '').trim();
}

function replacementScore(product) {
  let score = 0;
  if (isBrandsBannerStorefrontProduct(product)) score += 1_000_000;
  const imageCount = Array.isArray(product?.images) ? product.images.filter(Boolean).length : 0;
  score += Math.min(imageCount, 10) * 1_000;
  const createdAt = new Date(product?.createdAt || 0).getTime();
  if (Number.isFinite(createdAt)) score += createdAt / 1_000_000;
  return score;
}

function rememberBest(map, key, product) {
  if (!key || !product) return;
  const existing = map.get(key);
  if (!existing || replacementScore(product) > replacementScore(existing)) {
    map.set(key, product);
  }
}

export function resolveBrandsBannerSelection(selectedIds = [], selectedProducts = [], replacements = []) {
  const selectedById = new Map();
  (Array.isArray(selectedProducts) ? selectedProducts : []).forEach((product) => {
    const id = productKey(product);
    if (id) selectedById.set(id, product);
  });

  const bySku = new Map();
  const byName = new Map();
  (Array.isArray(replacements) ? replacements : []).forEach((product) => {
    if (!isBrandsBannerStorefrontProduct(product)) return;
    rememberBest(bySku, normalizeProductSku(product?.sku), product);
    rememberBest(byName, normalizeBrandsBannerProductName(product?.name), product);
  });

  const used = new Set();
  const resolved = [];

  (Array.isArray(selectedIds) ? selectedIds : []).forEach((rawId) => {
    const id = String(rawId || '').trim();
    if (!id) return;
    const selected = selectedById.get(id);
    let chosen = isBrandsBannerStorefrontProduct(selected) ? selected : null;

    if (!chosen && selected) {
      chosen = bySku.get(normalizeProductSku(selected.sku))
        || byName.get(normalizeBrandsBannerProductName(selected.name))
        || null;
    }

    const chosenId = productKey(chosen);
    if (!chosen || !chosenId || used.has(chosenId)) return;
    used.add(chosenId);
    resolved.push(chosen);
  });

  return resolved;
}
