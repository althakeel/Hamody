const PRIVATE_UPLOAD_HOSTS = new Set([
  'hamody-uploads.s3.ap-south-1.amazonaws.com',
  'hamody-uploads.s3.amazonaws.com',
]);

function uploadKeyFromUrl(url = '') {
  try {
    const parsed = new URL(String(url || '').trim());
    if (!PRIVATE_UPLOAD_HOSTS.has(parsed.hostname)) return '';
    return decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  } catch {
    return '';
  }
}

/** Browser-loadable path for uploads on the private hamody-uploads bucket. */
export function readableUploadUrl(url = '') {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('/')) return raw;
  const key = uploadKeyFromUrl(raw);
  if (!key || key.includes('..')) return raw;
  if (!/^(brands|uploads|products|categories)\//.test(key)) return raw;
  const fileName = key.split('/').pop() || '';
  const hasImageExt = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(fileName);
  const extensionless = Boolean(fileName) && !fileName.includes('.');
  if (!hasImageExt && !extensionless) return raw;
  const path = `/api/media/${key.split('/').map((part) => encodeURIComponent(part)).join('/')}`;
  return key.startsWith('brands/navbar-logo') ? `${path}?v=2` : path;
}

/** Absolute https link for email clients, which cannot load the private bucket or relative paths. */
export function emailUploadUrl(url = '', base = 'https://www.hamody.com') {
  const readable = readableUploadUrl(url);
  if (!readable.startsWith('/api/media/')) return readable;
  return `${String(base || 'https://www.hamody.com').replace(/\/+$/, '')}${readable}`;
}
