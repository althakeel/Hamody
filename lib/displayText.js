const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeHtmlEntities(value = '') {
  let text = String(value ?? '');
  if (!text || !text.includes('&')) {
    return text;
  }

  for (let pass = 0; pass < 4; pass += 1) {
    const next = text
      .replace(/&([a-zA-Z]+);/g, (match, name) => {
        const key = String(name || '').toLowerCase();
        return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : match;
      })
      .replace(/&#(\d+);/g, (_, code) => {
        const numeric = Number(code);
        return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : _;
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const numeric = parseInt(hex, 16);
        return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : _;
      });

    if (next === text) break;
    text = next;
  }

  return text;
}

export function repairUtf8Mojibake(value = '') {
  let text = String(value ?? '');
  if (!text) return text;

  for (let pass = 0; pass < 2; pass += 1) {
    if (!/[\u00C2\u00C3\u00E2\u00F0]/.test(text)) break;

    let latin1Only = true;
    for (let i = 0; i < text.length; i += 1) {
      if (text.charCodeAt(i) > 255) {
        latin1Only = false;
        break;
      }
    }
    if (!latin1Only) break;

    try {
      const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0));
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (!decoded || decoded === text) break;
      text = decoded;
    } catch {
      break;
    }
  }

  return text;
}

export function cleanDisplayText(value = '') {
  return decodeHtmlEntities(repairUtf8Mojibake(String(value ?? '')))
    // UTF-8 curly quotes/dashes misread as Latin-1 byte sequences (e.g. Womenâs)
    .replace(/\u00e2\u0080\u0099/g, "'")
    .replace(/\u00e2\u0080\u0098/g, "'")
    .replace(/\u00e2\u0080\u009c/g, '"')
    .replace(/\u00e2\u0080\u009d/g, '"')
    .replace(/\u00e2\u0080\u0093/g, '-')
    .replace(/\u00e2\u0080\u0094/g, '-')
    .replace(/\u00e2\u0080\u00a6/g, '...')
    .replace(/Ã¢â‚¬â„¢/g, "'")
    .replace(/Ã¢â‚¬Å"/g, '"')
    .replace(/Ã¢â‚¬/g, '')
    .replace(/â€™/g, "'")
    .replace(/â€˜/g, "'")
    .replace(/â€œ/g, '"')
    .replace(/â€/g, '"')
    .replace(/(\p{L})âs(\p{L}*)/gu, "$1's$2")
    .replace(/(\p{L})â(\p{L})/gu, "$1'$2")
    // Broken ampersand remnants from double HTML decoding (e.g. Sports &; Fitness)
    .replace(/&;/g, '&')
    .replace(/\u00C2\u00A0/g, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/\u00C2/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const PRODUCT_NAME_MAX_LENGTH = 250;
export const PRODUCT_CARD_NAME_MAX_LENGTH = 200;

export function limitProductName(name = '', maxLength = PRODUCT_NAME_MAX_LENGTH) {
  const text = String(name || '');
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength);
}

export function limitProductCardName(name = '', maxLength = PRODUCT_CARD_NAME_MAX_LENGTH) {
  const chars = Array.from(String(name || ''));
  if (chars.length <= maxLength) return chars.join('');
  return `${chars.slice(0, maxLength).join('').trimEnd()}…`;
}

export function getLocalizedProductName(product, language = 'en', fallback = '') {
  const record = product || {};
  const englishName = cleanDisplayText(record.name || record.title || fallback);
  if (language !== 'ar') return englishName;

  const arabicName = cleanDisplayText(record.nameAr || '');
  return arabicName || englishName;
}

function brandSafeDisplayText(value = '') {
  return cleanDisplayText(value)
    .replace(/\bStore\s*1920\b/gi, 'Hamody')
    .replace(/store1920\.com/gi, 'hamody.com');
}

export function sanitizeCategoryFields(record = {}) {
  if (!record || typeof record !== 'object') return record;

  return {
    ...record,
    name: cleanDisplayText(record.name),
    nameAr: cleanDisplayText(record.nameAr),
    description: brandSafeDisplayText(record.description),
    descriptionAr: brandSafeDisplayText(record.descriptionAr),
    metaTitle: brandSafeDisplayText(record.metaTitle),
    metaDescription: brandSafeDisplayText(record.metaDescription),
    parentName: cleanDisplayText(record.parentName),
  };
}

export function sanitizeCategoryTree(categories = []) {
  if (!Array.isArray(categories)) return [];

  return categories.map((category) => ({
    ...sanitizeCategoryFields(category),
    children: Array.isArray(category.children)
      ? sanitizeCategoryTree(category.children)
      : category.children,
  }));
}
