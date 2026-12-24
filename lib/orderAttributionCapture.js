const STORAGE_KEY = 'utm_data';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const EMPTY_TOKENS = new Set(['', 'none', 'null', 'undefined', 'direct', '(none)', 'n/a']);

const SITE_HOSTS = ['hamody.com', 'www.hamody.com', 'localhost'];

function clean(value) {
  return String(value || '').trim();
}

function isMeaningful(value) {
  return !EMPTY_TOKENS.has(clean(value).toLowerCase());
}

function hostnameOf(value) {
  const raw = clean(value);
  if (!raw) return '';
  try {
    return new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return raw.toLowerCase().replace(/^www\./, '');
  }
}

export function isSiteHost(hostname = '') {
  const host = clean(hostname).toLowerCase().replace(/^www\./, '');
  if (!host) return false;
  return SITE_HOSTS.some((site) => host === site.replace(/^www\./, '') || host.endsWith('.hamody.com'));
}

export function externalReferrerHost(referrer = '', currentHost = '') {
  const host = hostnameOf(referrer);
  if (!host || host === 'direct') return '';
  if (isSiteHost(host)) return '';
  const current = clean(currentHost).toLowerCase().replace(/^www\./, '');
  if (current && host === current) return '';
  return host;
}

function referrerSource(host) {
  if (!host) return null;
  if (/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/.test(host)) {
    return { source: 'chatgpt', medium: 'referral' };
  }
  if (/(^|\.)google\./.test(host) || host === 'google.com') {
    return { source: 'google', medium: 'organic' };
  }
  if (/(^|\.)bing\.com$/.test(host)) return { source: 'bing', medium: 'organic' };
  if (/(^|\.)yahoo\./.test(host)) return { source: 'yahoo', medium: 'organic' };
  if (/(^|\.)duckduckgo\.com$/.test(host)) return { source: 'duckduckgo', medium: 'organic' };
  if (/(^|\.)instagram\.com$/.test(host)) return { source: 'instagram', medium: 'social' };
  if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/.test(host)) {
    return { source: 'facebook', medium: 'social' };
  }
  if (/(^|\.)tiktok\.com$/.test(host)) return { source: 'tiktok', medium: 'social' };
  if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(host)) return { source: 'youtube', medium: 'social' };
  if (/(^|\.)snapchat\.com$/.test(host)) return { source: 'snapchat', medium: 'social' };
  if (/(^|\.)pinterest\./.test(host)) return { source: 'pinterest', medium: 'social' };
  if (host === 't.co' || /(^|\.)twitter\.com$|(^|\.)x\.com$/.test(host)) {
    return { source: 'x', medium: 'social' };
  }
  if (/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/.test(host)) return { source: 'whatsapp', medium: 'social' };
  return { source: host, medium: 'referral' };
}

function clickIdSource(params) {
  if (params.get('ttclid')) return { source: 'tiktok', medium: 'paid' };
  if (params.get('gclid') || params.get('gbraid') || params.get('wbraid')) {
    return { source: 'google', medium: 'cpc' };
  }
  if (params.get('fbclid')) return { source: 'facebook', medium: 'paid' };
  if (params.get('msclkid')) return { source: 'bing', medium: 'cpc' };
  return null;
}

export function readAttributionFromEnvironment({
  search = '',
  referrer = '',
  host = '',
  href = '',
  now = Date.now(),
} = {}) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const click = clickIdSource(params);
  const referrerHost = externalReferrerHost(referrer, host);
  const fromReferrer = referrerSource(referrerHost);

  const utmSource = clean(params.get('utm_source'));
  const utmMedium = clean(params.get('utm_medium'));
  const utmCampaign = clean(params.get('utm_campaign'));
  const hasUtm = Boolean(utmSource || utmMedium || utmCampaign);

  let source = utmSource;
  let medium = utmMedium;
  if (!source && click) {
    source = click.source;
    medium = medium || click.medium;
  }
  if (!source && fromReferrer) {
    source = fromReferrer.source;
    medium = medium || fromReferrer.medium;
  }

  if (!source && !hasUtm && !click && !fromReferrer) {
    return null;
  }

  return {
    source: source || click?.source || fromReferrer?.source || 'referral',
    medium: medium || click?.medium || fromReferrer?.medium || 'referral',
    campaign: utmCampaign || null,
    content: clean(params.get('utm_content')) || null,
    id: clean(params.get('utm_id')) || null,
    term: clean(params.get('utm_term')) || null,
    fbclid: clean(params.get('fbclid')) || null,
    ttclid: clean(params.get('ttclid')) || null,
    gclid: clean(params.get('gclid')) || null,
    referrer: referrerHost ? clean(referrer) : (clean(referrer) || null),
    landingUrl: clean(href) || null,
    timestamp: new Date(now).toISOString(),
    capturedAt: now,
  };
}

function storedIsFresh(stored, now = Date.now()) {
  if (!stored || typeof stored !== 'object') return false;
  const capturedAt = Number(stored.capturedAt || Date.parse(stored.timestamp || '') || 0);
  if (!capturedAt) return isMeaningful(stored.source);
  return now - capturedAt <= MAX_AGE_MS && isMeaningful(stored.source);
}

export function mergeAttribution(stored, incoming, now = Date.now()) {
  const freshStored = storedIsFresh(stored, now) ? stored : null;
  if (!incoming) return freshStored;
  if (!freshStored) return incoming;

  const incomingCampaign = isMeaningful(incoming.source) || isMeaningful(incoming.campaign) || incoming.ttclid || incoming.gclid || incoming.fbclid;
  if (incomingCampaign) return { ...freshStored, ...incoming };
  return freshStored;
}

export function attributionToOrderFields(record = {}) {
  if (!record || !isMeaningful(record.source)) {
    return {
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmTerm: null,
      utmId: null,
      utmReferrer: null,
    };
  }

  return {
    utmSource: clean(record.source) || null,
    utmMedium: clean(record.medium) || null,
    utmCampaign: isMeaningful(record.campaign) ? clean(record.campaign) : null,
    utmContent: clean(record.content) || null,
    utmTerm: clean(record.term) || null,
    utmId: clean(record.id) || null,
    utmReferrer: clean(record.referrer) || null,
  };
}

function readStored() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function captureAndPersistAttribution() {
  if (typeof window === 'undefined') return null;
  if (/^\/(store|admin)(\/|$)/.test(window.location.pathname)) return readStored();

  const incoming = readAttributionFromEnvironment({
    search: window.location.search,
    referrer: document.referrer,
    host: window.location.hostname,
    href: window.location.href,
  });
  const merged = mergeAttribution(readStored(), incoming);
  if (merged) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage failures.
    }
  }
  return merged;
}

export function readCapturedOrderAttribution() {
  const captured = captureAndPersistAttribution() || readStored();
  return attributionToOrderFields(captured || {});
}
