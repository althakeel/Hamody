/**
 * Map Hamody orders → Next Drop booking payloads.
 * Follows Next Drop sample field names (package_code = service type, service_code = product type).
 */

import {
  getDisplayOrderNumber,
  getOrderLineItemDisplayName,
  getOrderLineProduct,
  isGenericProductName,
} from '@/lib/orderDisplay';
import { formatVariantOptionsLabel } from '@/lib/productVariantOptions';
import { isCustomerPickupOrder } from '@/lib/customerPickup';

const DEFAULT_ITEM_WEIGHT_KG = 0.25;
const NEXTDROP_DESCRIPTION_MAX = 480;

const NEXTDROP_CITIES = [
  'Abu Dhabi',
  'Al Ain',
  'Dubai',
  'Sharjah',
  'Ajman',
  'Umm Al Quwain',
  'Fujairah',
  'Ras Al Khaimah',
  'Hatta',
  'Western Region',
];

function env(name, fallback = '') {
  return String(process.env[name] || fallback).trim();
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const normalized = String(value || '').trim();
    if (normalized) return normalized;
  }
  return '';
}

export function normalizeNextDropPhone(phone = '', phoneCode = '+971') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('971') && digits.length >= 12) {
    return `+971${digits.slice(3)}`;
  }

  const code = String(phoneCode || '+971').replace(/\D/g, '') || '971';
  if (digits.startsWith(code) && digits.length > code.length) {
    return `+${code}${digits.slice(code.length)}`;
  }

  if (digits.startsWith('0') && digits.length === 10) {
    return `+971${digits.slice(1)}`;
  }
  if (digits.length === 9) return `+971${digits}`;
  if (digits.startsWith('+')) return `+${digits.replace(/^\+/, '')}`;
  return digits.startsWith('971') ? `+${digits}` : `+971${digits}`;
}

export function normalizeNextDropCity(city = '') {
  const raw = String(city || '').trim();
  if (!raw) return 'Dubai';
  const lower = raw.toLowerCase();
  const match = NEXTDROP_CITIES.find((entry) => entry.toLowerCase() === lower);
  if (match) return match;
  if (lower.includes('abu dhabi')) return 'Abu Dhabi';
  if (lower.includes('al ain')) return 'Al Ain';
  if (lower.includes('sharjah')) return 'Sharjah';
  if (lower.includes('ajman')) return 'Ajman';
  if (lower.includes('umm')) return 'Umm Al Quwain';
  if (lower.includes('fujairah')) return 'Fujairah';
  if (lower.includes('ras al') || lower.includes('rak')) return 'Ras Al Khaimah';
  if (lower.includes('hatta')) return 'Hatta';
  if (lower.includes('western')) return 'Western Region';
  if (lower.includes('dubai')) return 'Dubai';
  return raw;
}

function isCodOrder(order = {}) {
  return String(order.paymentMethod || '').toUpperCase() === 'COD';
}

function resolveItemWeightKg(item = {}, product = {}) {
  const candidates = [
    product.shippingWeightKg,
    product.weightKg,
    item.shippingWeightKg,
    item.weight,
  ];
  for (const candidate of candidates) {
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.max(0.01, numeric);
    }
  }
  return DEFAULT_ITEM_WEIGHT_KG;
}

function resolveLineSku(item = {}, product = {}) {
  return firstNonEmpty(
    item.sku,
    item.SKU,
    item.variantSku,
    product.sku,
    product.SKU,
    item?.variantOptions?.sku,
  );
}

function resolveLineSellPrice(item = {}, product = {}) {
  const candidates = [item.price, item.unitPrice, product.price, product.salePrice];
  for (const candidate of candidates) {
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric >= 0) {
      return Number(numeric.toFixed(2));
    }
  }
  return null;
}

function resolveLineProductName(item = {}, product = {}) {
  const candidates = [
    item.name,
    item.productName,
    item.title,
    product.name,
    product.title,
    getOrderLineItemDisplayName(item, product),
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean);

  const realName = candidates.find((name) => (
    !isGenericProductName(name)
    && !/^buy\s+\d+$/i.test(name)
    && !/^bundle of\s+\d+$/i.test(name)
  ));
  return realName || candidates[0] || 'Product';
}

function resolveLineVariantDetail(item = {}) {
  const opts = item?.variantOptions && typeof item.variantOptions === 'object'
    ? item.variantOptions
    : {};
  const label = String(formatVariantOptionsLabel(opts) || '').trim();
  if (!label) return '';
  // Bundle tiers alone ("Buy 1") are not useful product details on the AWB.
  if (/^buy\s+\d+$/i.test(label) || /^bundle of\s+\d+$/i.test(label)) return '';
  return label;
}

/** One line for Next Drop item_description — SKU first so it prints on the AWB. */
export function formatNextDropLineDescription(item = {}, product = {}) {
  const sku = resolveLineSku(item, product);
  const name = resolveLineProductName(item, product);
  const variant = resolveLineVariantDetail(item);
  const qty = Math.max(1, Number(item.quantity || 1));
  const sell = resolveLineSellPrice(item, product);

  const parts = [];
  // Bracketed SKU first — maps to Description on the Next Drop airway bill.
  parts.push(sku ? `[${sku}] ${name}` : name);
  if (variant && variant.toLowerCase() !== name.toLowerCase()) parts.push(variant);
  parts.push(`Qty ${qty}`);
  if (sell != null) parts.push(`Sell AED ${sell.toFixed(2)}`);
  return parts.join(' · ');
}

function collectLineSkus(order = {}) {
  const lines = Array.isArray(order.orderItems) && order.orderItems.length
    ? order.orderItems
    : (Array.isArray(order.items) ? order.items : []);
  const skus = [];
  for (const item of lines) {
    const sku = resolveLineSku(item, getOrderLineProduct(item));
    if (sku && !skus.includes(sku)) skus.push(sku);
  }
  return skus;
}

/** Instruction column on the AWB — always include SKU(s). */
export function buildNextDropSpecialInstruction(order = {}, overrides = {}) {
  const skus = collectLineSkus(order);
  const skuPart = skus.length ? `SKU: ${skus.join(', ')}` : '';
  const note = String(
    overrides.special_instruction != null
      ? overrides.special_instruction
      : (order.notes || ''),
  ).trim();
  return [skuPart, note].filter(Boolean).join(' | ').slice(0, 240);
}

function buildLineSummary(order = {}) {
  const lines = Array.isArray(order.orderItems) && order.orderItems.length
    ? order.orderItems
    : (Array.isArray(order.items) ? order.items : []);

  if (!lines.length) {
    return {
      description: 'Store order',
      // Always one package / AWB per store order (not one per product qty).
      pieces: 1,
      weightKg: 0.5,
      skus: [],
    };
  }

  let weightKg = 0;
  const descriptions = [];
  const skus = [];
  for (const item of lines) {
    const product = getOrderLineProduct(item);
    const qty = Math.max(1, Number(item.quantity || 1));
    weightKg += resolveItemWeightKg(item, product) * qty;
    descriptions.push(formatNextDropLineDescription(item, product));
    const sku = resolveLineSku(item, product);
    if (sku && !skus.includes(sku)) skus.push(sku);
  }

  return {
    description: descriptions.filter(Boolean).join(' | ').slice(0, NEXTDROP_DESCRIPTION_MAX) || 'Store order',
    // Next Drop treats pieces as packages — summing line qty created multiple AWBs.
    pieces: 1,
    weightKg: Math.max(0.1, Number(weightKg.toFixed(2)) || 0.5),
    skus,
  };
}

/**
 * Merchant reference sent to Next Drop — plain store order number (e.g. 621225).
 * Matches Waslah/EMX so sellers can search by the same Order No.
 */
export function buildNextDropReference(order = {}) {
  const orderNo = String(getDisplayOrderNumber(order) || order?.shortOrderNumber || '')
    .replace(/^#/, '')
    .replace(/^S1920-/i, '')
    .trim();
  const cancelCount = Number(order?.nextdrop?.cancelCount || 0);
  const base = orderNo
    || String(order?._id || order?.id || '').trim()
    || `ORD${Date.now()}`;
  if (order?.nextdrop?.cancelledAt || cancelCount > 0) {
    return `${base}-ND${cancelCount + 1}`;
  }
  return base;
}

function buildShipperFields() {
  const name = env('NEXTDROP_SENDER_CONTACT_NAME', env('WASLAH_SENDER_CONTACT_NAME', 'Hamody'));
  const company = env('NEXTDROP_SENDER_COMPANY_NAME', env('WASLAH_SENDER_COMPANY_NAME', name));
  const phone = normalizeNextDropPhone(
    env('NEXTDROP_SENDER_PHONE', env('WASLAH_SENDER_PHONE', '+971500000000')),
  );
  return {
    from_customer: company,
    from_address: env('NEXTDROP_SENDER_STREET', env('WASLAH_SENDER_STREET', 'Warehouse')),
    from_city: normalizeNextDropCity(env('NEXTDROP_SENDER_CITY', env('WASLAH_SENDER_CITY', 'Dubai'))),
    from_location: env('NEXTDROP_SENDER_LOCATION', env('NEXTDROP_SENDER_CITY', env('WASLAH_SENDER_CITY', 'Dubai'))),
    from_country: 'United Arab Emirates',
    from_cperson: name,
    from_contactno: phone || '+971500000000',
    from_mobileno: phone || '+971500000000',
  };
}

function buildConsigneeFields(order = {}) {
  const addr = order.shippingAddress || {};
  const name = firstNonEmpty(addr.name, order.guestName, 'Customer');
  const street = [
    addr.street,
    addr.building,
    addr.landmark,
    addr.district,
    addr.area,
    addr.state,
  ].filter(Boolean).join(', ');
  const phone = normalizeNextDropPhone(
    addr.phone || order.guestPhone,
    addr.phoneCode || order.alternatePhoneCode || '+971',
  );
  const city = normalizeNextDropCity(addr.city || 'Dubai');
  const location = firstNonEmpty(addr.area, addr.district, addr.state, city);

  return {
    to_customer: name,
    to_address: street || 'Address not provided',
    to_city: city,
    to_location: location || city,
    to_country: 'United Arab Emirates',
    to_cperson: name,
    to_contactno: phone || '+971500000000',
    to_mobileno: phone || '+971500000000',
  };
}

export function validateNextDropOrderForShip(order = {}) {
  const issues = [];
  const addr = order.shippingAddress || {};
  if (isCustomerPickupOrder(order)) {
    issues.push('Customer pickup orders are not sent to Next Drop');
  }
  if (!firstNonEmpty(addr.street, addr.building, addr.area, addr.city)) {
    issues.push('Complete customer shipping address is required');
  }
  if (!firstNonEmpty(addr.phone, order.guestPhone)) {
    issues.push('Customer phone is required');
  }
  const status = String(order?.status || '').toUpperCase();
  if (['CANCELLED', 'REFUNDED', 'TRASH', 'DELETED'].includes(status)) {
    issues.push('Cancelled, refunded, or deleted orders cannot be shipped');
  }
  // customer_order uses the warehouse configured on the Next Drop account,
  // so local NEXTDROP_SENDER_* / WASLAH_SENDER_* are optional here.
  return issues;
}

function buildSharedBookingFields(order = {}, overrides = {}) {
  const summary = buildLineSummary(order);
  const reference = overrides.reference_number || buildNextDropReference(order);
  const isCod = isCodOrder(order);
  const packageCode = String(overrides.package_code || env('NEXTDROP_PACKAGE_CODE', '101'));
  const serviceCode = String(overrides.service_code || env('NEXTDROP_SERVICE_CODE', 'CN'));
  const itemDescription = String(overrides.item_description || summary.description)
    .slice(0, NEXTDROP_DESCRIPTION_MAX);
  const specialInstruction = buildNextDropSpecialInstruction(order, overrides);

  return {
    customer_branch: String(overrides.customer_branch || env('NEXTDROP_CUSTOMER_BRANCH', 'Dubai')),
    ...buildConsigneeFields(order),
    reference_number: reference,
    weight: String(overrides.weight || summary.weightKg),
    // Hard-limit to one AWB unless an explicit override requests more packages.
    pieces: String(overrides.pieces != null && overrides.pieces !== '' ? overrides.pieces : 1),
    package_code: packageCode,
    service_code: serviceCode,
    currency_code: 'AED',
    cod_amount: isCod ? String(Number(order.total || 0).toFixed(2)) : '0',
    item_description: itemDescription,
    special_instruction: specialInstruction,
    customs_declared_currency_code: 'AED',
    customs_declared_value: 0,
  };
}

/**
 * Customer booking payload — uses warehouse on the Next Drop account.
 * Prefer this: thirdparty_order is rejected on some accounts ("Incomplete request parameters").
 */
export function buildNextDropCustomerPayload(order = {}, overrides = {}) {
  return buildSharedBookingFields(order, overrides);
}

/**
 * Third-party booking payload: warehouse from_* + customer to_*.
 * Only use when the Next Drop account explicitly supports thirdparty_order.
 */
export function buildNextDropThirdPartyPayload(order = {}, overrides = {}) {
  return {
    ...buildShipperFields(),
    ...buildSharedBookingFields(order, overrides),
  };
}
