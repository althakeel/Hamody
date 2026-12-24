import { isManualStoreDashboardOrder } from '@/lib/storeCreateOrder';

const PLATFORM_RULES = [
  { key: 'CHATGPT', pattern: /chatgpt|openai\.com|chatgpt\.com/i, label: 'ChatGPT', className: 'bg-emerald-50 text-emerald-800' },
  { key: 'INSTAGRAM', pattern: /instagram|^ig$|^insta$/i, label: 'Instagram', className: 'bg-pink-50 text-pink-700' },
  { key: 'FACEBOOK', pattern: /facebook|^fb$|fb\.com|fb\.me/i, label: 'Facebook', className: 'bg-blue-50 text-blue-700' },
  { key: 'META', pattern: /^meta$/i, label: 'Meta', className: 'bg-blue-50 text-blue-700' },
  { key: 'TIKTOK', pattern: /tiktok|^tt$/i, label: 'TikTok', className: 'bg-slate-900 text-white' },
  { key: 'GOOGLE', pattern: /google|gclid|google\./i, label: 'Google', className: 'bg-emerald-50 text-emerald-700' },
  { key: 'YOUTUBE', pattern: /youtube|^yt$|youtu\.be/i, label: 'YouTube', className: 'bg-red-50 text-red-700' },
  { key: 'SNAPCHAT', pattern: /snapchat|^snap$/i, label: 'Snapchat', className: 'bg-yellow-50 text-yellow-800' },
  { key: 'PINTEREST', pattern: /pinterest/i, label: 'Pinterest', className: 'bg-rose-50 text-rose-700' },
  { key: 'LINKEDIN', pattern: /linkedin/i, label: 'LinkedIn', className: 'bg-sky-50 text-sky-700' },
  { key: 'WHATSAPP', pattern: /whatsapp|^wa$|wa\.me/i, label: 'WhatsApp', className: 'bg-green-50 text-green-700' },
  { key: 'X', pattern: /twitter|^x$|(^|\.)x\.com$|t\.co/i, label: 'X', className: 'bg-slate-100 text-slate-800' },
  { key: 'BING', pattern: /bing/i, label: 'Bing', className: 'bg-sky-50 text-sky-800' },
  { key: 'EMAIL', pattern: /email|newsletter|mail/i, label: 'Email', className: 'bg-violet-50 text-violet-700' },
  { key: 'SMS', pattern: /(^|[^a-z])sms([^a-z]|$)|(^|[^a-z])text([^a-z]|$)/i, label: 'SMS', className: 'bg-teal-50 text-teal-700' },
];

export const TRAFFIC_SOURCE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All sources' },
  { value: 'DIRECT', label: 'Direct' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'META', label: 'Meta' },
  { value: 'TIKTOK', label: 'TikTok' },
  { value: 'GOOGLE', label: 'Google' },
  { value: 'CHATGPT', label: 'ChatGPT' },
  { value: 'YOUTUBE', label: 'YouTube' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'STORE_DASHBOARD', label: 'Store dashboard' },
  { value: 'OTHER', label: 'Other' },
];

function normalizeToken(value) {
  return String(value || '').trim();
}

function isMeaningfulToken(value) {
  const token = normalizeToken(value).toLowerCase();
  return Boolean(token) && !['none', 'null', 'undefined', 'direct', '(none)', 'n/a'].includes(token);
}

function titleCase(value) {
  const text = normalizeToken(value);
  if (!text) return '';
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(text)) {
    return text.replace(/^www\./i, '');
  }
  return text
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function hostFromReferrer(referrer = '') {
  const value = normalizeToken(referrer);
  if (!value || value.toLowerCase() === 'direct') return '';
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return value.toLowerCase().replace(/^www\./, '');
  }
}

function matchPlatform(value) {
  const token = normalizeToken(value).toLowerCase();
  if (!token) return null;
  for (const rule of PLATFORM_RULES) {
    if (rule.pattern.test(token)) return rule;
  }
  return null;
}

function inferPlatformFromReferrer(referrer = '') {
  const host = hostFromReferrer(referrer);
  if (!host) return null;
  return matchPlatform(host);
}

function mediumLabel(medium = '') {
  const value = normalizeToken(medium).toLowerCase();
  if (!isMeaningfulToken(value)) return '';
  if (['paid', 'cpc', 'ppc', 'paid_social', 'paidsocial', 'cpm'].includes(value)) return 'Paid';
  if (value === 'organic') return 'Organic';
  if (value === 'social' || value === 'social-media') return 'Social';
  if (value === 'referral') return 'Referral';
  if (value === 'email') return 'Email';
  return titleCase(medium);
}

function campaignLabel(campaign = '') {
  const value = normalizeToken(campaign);
  if (!isMeaningfulToken(value)) return '';
  return value;
}

function buildAttributionTitle(attribution = {}) {
  const referrerHost = hostFromReferrer(attribution.utmReferrer);
  const lines = [
    ['Source', attribution.utmSource],
    ['Medium', attribution.utmMedium],
    ['Campaign', attribution.utmCampaign],
    ['Content', attribution.utmContent],
    ['Term', attribution.utmTerm],
    ['Referrer', referrerHost || (isMeaningfulToken(attribution.utmReferrer) ? attribution.utmReferrer : '')],
  ]
    .filter(([, value]) => isMeaningfulToken(value))
    .map(([label, value]) => `${label}: ${normalizeToken(value)}`);

  return lines.join('\n');
}

function resolveOrderTrafficSourceMeta(order = {}) {
  if (isManualStoreDashboardOrder(order)) {
    return {
      key: 'STORE_DASHBOARD',
      label: 'Store dashboard',
      detail: 'Manual order',
      className: 'bg-indigo-50 text-indigo-700',
      title: 'Created manually from the store dashboard',
    };
  }

  const attribution = order?.attribution && typeof order.attribution === 'object'
    ? order.attribution
    : {};

  const source = normalizeToken(attribution.utmSource);
  const medium = normalizeToken(attribution.utmMedium);
  const campaign = normalizeToken(attribution.utmCampaign);
  const referrer = normalizeToken(attribution.utmReferrer);
  const referrerPlatform = inferPlatformFromReferrer(referrer);
  const sourcePlatform = matchPlatform(source);

  let platform = sourcePlatform;
  if (sourcePlatform?.key === 'META' && referrerPlatform && ['INSTAGRAM', 'FACEBOOK'].includes(referrerPlatform.key)) {
    platform = referrerPlatform;
  }
  if (!platform) platform = referrerPlatform;

  const hasAttribution = [source, medium, campaign, referrer].some(isMeaningfulToken);

  if (!hasAttribution) {
    return {
      key: 'DIRECT',
      label: 'Direct',
      detail: null,
      className: 'bg-slate-100 text-slate-600',
      title: 'No campaign tag or external referrer was captured for this order',
    };
  }

  const label = platform?.label
    || (isMeaningfulToken(source) ? titleCase(source) : null)
    || (isMeaningfulToken(medium) ? titleCase(medium) : null)
    || 'Other';

  const detailParts = [];
  const mediumText = mediumLabel(medium) || (platform?.key === 'CHATGPT' ? 'Referral' : '');
  if (mediumText && mediumText.toLowerCase() !== label.toLowerCase()) detailParts.push(mediumText);
  const campaignText = campaignLabel(campaign);
  if (campaignText) detailParts.push(campaignText);

  return {
    key: platform?.key || 'OTHER',
    label,
    detail: detailParts.slice(0, 2).join(' · ') || null,
    className: platform?.className || 'bg-violet-50 text-violet-700',
    title: buildAttributionTitle(attribution) || label,
  };
}

/** Stable filter key for store orders dashboard (instagram, facebook, direct, etc.). */
export function getOrderTrafficSourceKey(order = {}) {
  return resolveOrderTrafficSourceMeta(order).key;
}

/**
 * Store dashboard display for where an order came from (UTM / referrer / social).
 */
export function getOrderTrafficSourceDisplay(order = {}) {
  const meta = resolveOrderTrafficSourceMeta(order);
  return {
    label: meta.label,
    detail: meta.detail,
    className: meta.className,
    title: meta.title,
  };
}

/** App checkout badge. Website orders return null. Direct traffic is a separate label. */
export function getOrderAppChannelDisplay(order = {}) {
  if (String(order?.clientChannel || '') !== 'app') return null;
  const platform = String(order?.clientPlatform || '');
  if (platform === 'android') {
    return {
      label: 'Android app',
      className: 'bg-emerald-50 text-emerald-800',
      title: 'Placed in the Android app',
    };
  }
  if (platform === 'ios') {
    return {
      label: 'iOS app',
      className: 'bg-emerald-50 text-emerald-800',
      title: 'Placed in the iOS app',
    };
  }
  return {
    label: 'App',
    className: 'bg-emerald-50 text-emerald-800',
    title: 'Placed in the app',
  };
}

export function hasMeaningfulOrderAttribution(attribution = {}) {
  return ['utmSource', 'utmMedium', 'utmCampaign', 'utmReferrer']
    .some((key) => isMeaningfulToken(attribution?.[key]));
}
