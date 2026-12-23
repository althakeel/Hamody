import { decodeHtmlEntities, repairUtf8Mojibake } from '@/lib/displayText';

const BLOCK_TAG_PATTERN = /<(?:p|div|ul|ol|h[1-6]|table|br|section|article)\b/i;
const SECTION_PATTERN = /(?:📏|📌|✅)?\s*(Specifications|Applications|Features|Details)\s*:/gi;
const ITEM_SPLIT_PATTERN = /\s*(?:🔹|✔|✓|✅|▪|•)\s*/;
const FEATURE_SPLIT_PATTERN = /\s*(?:🌞|☀️|💧|🧵|🏕️|🏕|⚡|🎒|📦|⭐)\s*/;
const TRAILING_LABELS = [
  'Packaging dimensions',
  'Capacity',
  'Weight',
  'Colour',
  'Color',
  'Material',
  'Brand',
];

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanChunk(value = '') {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function splitMarkedItems(value = '') {
  return String(value || '')
    .split(ITEM_SPLIT_PATTERN)
    .map(cleanChunk)
    .filter(Boolean);
}

function renderList(items = []) {
  if (!items.length) return '';
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function extractTrailingSpecs(value = '') {
  const text = cleanChunk(value);
  if (!text) return { body: '', specs: [] };

  const labelPattern = new RegExp(`\\b(${TRAILING_LABELS.join('|')})\\b`, 'gi');
  const matches = [...text.matchAll(labelPattern)];
  if (matches.length < 2) return { body: text, specs: [] };

  const firstIndex = matches[0].index ?? 0;
  const body = cleanChunk(text.slice(0, firstIndex));
  const specs = [];

  matches.forEach((match, index) => {
    const label = match[1];
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? text.length) : text.length;
    const specValue = cleanChunk(text.slice(start, end));
    if (label && specValue) specs.push([label, specValue]);
  });

  return { body, specs };
}

function renderSpecs(specs = []) {
  if (!specs.length) return '';
  return `<ul>${specs.map(([label, specValue]) => (
    `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(specValue)}</li>`
  )).join('')}</ul>`;
}

function splitFeatureItems(value = '') {
  return String(value || '')
    .split(FEATURE_SPLIT_PATTERN)
    .map(cleanChunk)
    .filter(Boolean);
}

function formatSectionBody(body = '') {
  const markedItems = splitMarkedItems(body);
  if (markedItems.length > 1) {
    const featureItems = splitFeatureItems(markedItems[markedItems.length - 1]);
    if (featureItems.length > 1) {
      markedItems[markedItems.length - 1] = featureItems[0];
      return `${renderList(markedItems)}${renderList(featureItems.slice(1))}`;
    }
    return renderList(markedItems);
  }

  const featureItems = splitFeatureItems(body);
  if (featureItems.length > 1) return renderList(featureItems);

  const text = cleanChunk(body);
  return text ? `<p>${escapeHtml(text)}</p>` : '';
}

export function formatProductDescriptionHtml(value = '') {
  const repaired = decodeHtmlEntities(repairUtf8Mojibake(String(value ?? ''))).trim();
  if (!repaired) return '';
  if (BLOCK_TAG_PATTERN.test(repaired)) return repaired;

  const sections = [];
  SECTION_PATTERN.lastIndex = 0;
  let match = SECTION_PATTERN.exec(repaired);

  if (!match) {
    const paragraphs = repaired
      .split(/\n{2,}/)
      .map(cleanChunk)
      .filter(Boolean);
    if (paragraphs.length > 1) {
      return paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
    }
    const { body, specs } = extractTrailingSpecs(repaired);
    return `${body ? `<p>${escapeHtml(body)}</p>` : ''}${renderSpecs(specs)}`;
  }

  const intro = cleanChunk(repaired.slice(0, match.index));
  if (intro) sections.push(`<p>${escapeHtml(intro)}</p>`);

  while (match) {
    const title = match[1];
    const bodyStart = match.index + match[0].length;
    const next = SECTION_PATTERN.exec(repaired);
    const bodyEnd = next ? next.index : repaired.length;
    let body = repaired.slice(bodyStart, bodyEnd);

    if (!next) {
      const extracted = extractTrailingSpecs(body);
      body = extracted.body;
      sections.push(`<h3>${escapeHtml(title)}</h3>`);
      sections.push(formatSectionBody(body));
      sections.push(renderSpecs(extracted.specs));
      break;
    }

    sections.push(`<h3>${escapeHtml(title)}</h3>`);
    sections.push(formatSectionBody(body));
    match = next;
  }

  return sections.filter(Boolean).join('');
}
