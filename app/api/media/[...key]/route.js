import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readUploadObject } from '@/lib/storage';

let sharpLoader = null;

async function loadSharp() {
  if (sharpLoader === null) {
    try {
      const nodeModule = await import('node:module');
      const makeRequire = nodeModule.createRequire || nodeModule.default?.createRequire;
      const req = makeRequire(path.join(process.cwd(), 'package.json'));
      const nested = path.join(process.cwd(), 'node_modules', 'next', 'node_modules', 'sharp');
      try {
        sharpLoader = req(nested);
      } catch {
        sharpLoader = req('sharp');
      }
    } catch (error) {
      console.warn('[api/media] sharp unavailable:', error?.message || error);
      sharpLoader = false;
    }
  }
  return sharpLoader || null;
}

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

const DISK_CACHE_DIR = path.join(process.cwd(), '.cache', 'media');

function diskCachePath(kind, key) {
  const hash = createHash('sha1').update(key).digest('hex');
  return path.join(DISK_CACHE_DIR, kind, hash);
}

function contentTypeFromKey(key, fallback = 'application/octet-stream') {
  const ext = String(key || '').split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'avif') return 'image/avif';
  return fallback;
}

async function readDiskBytes(file) {
  try {
    return await readFile(file);
  } catch {
    return null;
  }
}

async function writeDiskBytes(file, bytes) {
  try {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temp, bytes);
    try {
      await rename(temp, file);
    } catch {
      await writeFile(file, bytes);
      await unlink(temp).catch(() => {});
    }
  } catch (error) {
    console.warn('[api/media] disk cache write skipped:', error?.message || error);
  }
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
  const job = (async () => {
    const diskFile = diskCachePath('orig', key);
    const diskBytes = await readDiskBytes(diskFile);
    if (diskBytes?.length) {
      return rememberMedia(key, {
        bytes: diskBytes,
        contentType: contentTypeFromKey(key),
      });
    }
    const file = await readUploadObject(key);
    rememberMedia(key, file);
    writeDiskBytes(diskFile, file.bytes);
    return file;
  })().finally(() => {
    mediaInflight.delete(key);
  });
  mediaInflight.set(key, job);
  return job;
}

async function navbarLogoBytes(bytes) {
  const sharp = await loadSharp();
  if (!sharp) return bytes;
  try {
    const meta = await sharp(bytes, { failOn: 'none' }).metadata();
    if (!meta.height || meta.height <= 240) return bytes;
    // Pre-size for a 52px navbar slot at 4x so the browser is not shrinking a huge file into gray strokes.
    return sharp(bytes, { failOn: 'none' })
      .resize({ height: 208, withoutEnlargement: true, kernel: 'lanczos3', fit: 'inside' })
      .sharpen({ sigma: 0.8 })
      .png({ compressionLevel: 9 })
      .toBuffer();
  } catch (error) {
    console.warn('[api/media] navbar logo resize skipped:', error?.message || error);
    return bytes;
  }
}

const BRAND_LOGO_HEIGHT = 192;
const logoCache = new Map();
const CARD_WIDTHS = new Set([256, 384, 512, 768, 1280]);
const cardCache = new Map();

function rememberCard(cacheKey, resized) {
  cardCache.set(cacheKey, resized);
  while (cardCache.size > 300) {
    const oldest = cardCache.keys().next().value;
    cardCache.delete(oldest);
  }
  return resized;
}

async function readCachedCard(key, width) {
  const cacheKey = `${key}:w${width}`;
  const cached = cardCache.get(cacheKey);
  if (cached) return cached;
  const diskBytes = await readDiskBytes(diskCachePath(`w${width}`, key));
  if (diskBytes?.length) {
    return rememberCard(cacheKey, { bytes: diskBytes, resized: true });
  }
  return null;
}

async function cardImageBytes(key, bytes, width) {
  const cached = await readCachedCard(key, width);
  if (cached) return cached;
  const sharp = await loadSharp();
  if (!sharp) return { bytes, resized: false };
  try {
    const output = await sharp(bytes, { failOn: 'none', animated: false })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: width >= 1280 ? 76 : 70 })
      .toBuffer();
    const resized = rememberCard(`${key}:w${width}`, { bytes: output, resized: true });
    writeDiskBytes(diskCachePath(`w${width}`, key), output);
    return resized;
  } catch (error) {
    console.warn('[api/media] card resize skipped:', error?.message || error);
    return { bytes, resized: false };
  }
}

async function brandLogoBytes(key, bytes) {
  const cacheKey = `${key}:v3`;
  const cached = logoCache.get(cacheKey);
  if (cached) return cached;
  const sharp = await loadSharp();
  if (!sharp) return bytes;
  try {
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
        width: 192,
        fit: 'inside',
        withoutEnlargement: true,
        kernel: 'lanczos3',
      })
      .sharpen({ sigma: 0.5 })
      .png({ compressionLevel: 9 })
      .toBuffer();
    logoCache.set(cacheKey, output);
    return output;
  } catch (error) {
    console.warn('[api/media] brand logo resize skipped:', error?.message || error);
    return bytes;
  }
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
      const logoParam = new URL(request.url).searchParams.get('logo');
      if (logoParam === '2' || logoParam === '3') viewerParams.set('logo', logoParam);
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
    const searchParams = new URL(request.url).searchParams;
    const logo = searchParams.get('logo') === '2' || searchParams.get('logo') === '3';
    const requestedWidth = Number(searchParams.get('w'));
    const cardWidth = (key.startsWith('products/') || key.startsWith('categories/')) && CARD_WIDTHS.has(requestedWidth)
      ? requestedWidth
      : 0;
    const isNavbarLogo = key.startsWith('brands/navbar-logo');
    const cachedCard = !isNavbarLogo && !logo && cardWidth
      ? await readCachedCard(key, cardWidth)
      : null;
    if (cachedCard) {
      return new NextResponse(cachedCard.bytes, {
        status: 200,
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Length': String(cachedCard.bytes.length),
          Vary: 'Sec-Fetch-Dest',
        },
      });
    }
    const file = await loadMedia(key);
    const cardResult = !isNavbarLogo && !logo && cardWidth
      ? await cardImageBytes(key, file.bytes, cardWidth)
      : null;
    const bytes = isNavbarLogo
      ? await navbarLogoBytes(file.bytes)
      : logo
        ? await brandLogoBytes(key, file.bytes)
        : cardResult
          ? cardResult.bytes
          : file.bytes;
    const fileName = key.split('/').pop() || '';
    const hasImageExt = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(fileName);
    const storedType = String(file.contentType || '').toLowerCase();
    if (!hasImageExt && !storedType.startsWith('image/')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const resizedCard = Boolean(cardResult?.resized);
    const contentType = isNavbarLogo || logo
      ? 'image/png'
      : resizedCard
        ? 'image/webp'
        : (file.contentType || 'application/octet-stream');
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
