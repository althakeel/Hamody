import { NextResponse } from 'next/server';
import { readUploadObject } from '@/lib/storage';

const MEDIA_CACHE_MAX = 400;
const mediaCache = new Map();
const mediaInflight = new Map();

function rememberMedia(key, file) {
  if (mediaCache.has(key)) mediaCache.delete(key);
  mediaCache.set(key, file);
  while (mediaCache.size > MEDIA_CACHE_MAX) {
    const oldest = mediaCache.keys().next().value;
    mediaCache.delete(oldest);
  }
  return file;
}

function loadMedia(key) {
  const cached = mediaCache.get(key);
  if (cached) {
    mediaCache.delete(key);
    mediaCache.set(key, cached);
    return Promise.resolve(cached);
  }
  const pending = mediaInflight.get(key);
  if (pending) return pending;
  const job = readUploadObject(key)
    .then((file) => rememberMedia(key, file))
    .finally(() => {
      mediaInflight.delete(key);
    });
  mediaInflight.set(key, job);
  return job;
}

async function navbarLogoBytes(bytes) {
  const sharp = (await import('sharp')).default;
  const meta = await sharp(bytes, { failOn: 'none' }).metadata();
  if (!meta.height || meta.height <= 240) return bytes;
  // Pre-size for a 52px navbar slot at 4x so the browser is not shrinking a huge file into gray strokes.
  return sharp(bytes, { failOn: 'none' })
    .resize({ height: 208, withoutEnlargement: true, kernel: 'lanczos3', fit: 'inside' })
    .sharpen({ sigma: 0.8 })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const BRAND_LOGO_HEIGHT = 256;
const logoCache = new Map();

async function brandLogoBytes(key, bytes) {
  const cacheKey = `${key}:v2`;
  const cached = logoCache.get(cacheKey);
  if (cached) return cached;
  const sharp = (await import('sharp')).default;
  const base = sharp(bytes, { failOn: 'none' }).rotate().flatten({ background: '#ffffff' });
  let trimmed = bytes;
  try {
    trimmed = await base.clone().trim({ background: '#ffffff', threshold: 18 }).toBuffer();
  } catch {
    trimmed = await base.toBuffer();
  }
  const output = await sharp(trimmed, { failOn: 'none' })
    .resize({
      height: BRAND_LOGO_HEIGHT,
      width: 640,
      fit: 'inside',
      withoutEnlargement: true,
      kernel: 'lanczos3',
    })
    .sharpen({ sigma: 0.5 })
    .png({ compressionLevel: 9 })
    .toBuffer();
  logoCache.set(cacheKey, output);
  return output;
}

function isDocumentNavigation(request) {
  const dest = String(request.headers.get('sec-fetch-dest') || '').toLowerCase();
  if (dest === 'document' || dest === 'iframe') return true;
  if (dest) return false;
  return String(request.headers.get('accept') || '').toLowerCase().trimStart().startsWith('text/html');
}

function imageViewerHtml(src) {
  const safeSrc = String(src)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Hamody</title><style>html,body{margin:0;height:100%;background:#fff}body{display:flex;align-items:center;justify-content:center}img{max-width:100%;max-height:100%;object-fit:contain;background:#fff}</style></head><body><img src="${safeSrc}" alt=""></body></html>`;
}

export async function GET(request, { params }) {
  try {
    const { key: parts } = await params;
    const key = (Array.isArray(parts) ? parts : []).map((part) => decodeURIComponent(part)).join('/');
    if (isDocumentNavigation(request)) {
      const viewerParams = new URLSearchParams();
      if (new URL(request.url).searchParams.get('logo') === '2') viewerParams.set('logo', '2');
      const query = viewerParams.toString();
      const src = `/api/media/${key.split('/').map((part) => encodeURIComponent(part)).join('/')}${query ? `?${query}` : ''}`;
      return new NextResponse(imageViewerHtml(src), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          Vary: 'Sec-Fetch-Dest',
        },
      });
    }
    const file = await loadMedia(key);
    const logo = new URL(request.url).searchParams.get('logo') === '2';
    const isNavbarLogo = key.startsWith('brands/navbar-logo');
    const bytes = isNavbarLogo
      ? await navbarLogoBytes(file.bytes)
      : logo
        ? await brandLogoBytes(key, file.bytes)
        : file.bytes;
    const fileName = key.split('/').pop() || '';
    const hasImageExt = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(fileName);
    const storedType = String(file.contentType || '').toLowerCase();
    if (!hasImageExt && !storedType.startsWith('image/')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const contentType = isNavbarLogo || logo ? 'image/png' : (file.contentType || 'application/octet-stream');
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': String(bytes.length),
        Vary: 'Sec-Fetch-Dest',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}
