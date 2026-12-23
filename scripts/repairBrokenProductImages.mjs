import mongoose from 'mongoose';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import connectDB from '/Users/althakeel/Desktop/Hamody/lib/mongodb.js';
import Product from '/Users/althakeel/Desktop/Hamody/models/Product.js';
import { uploadToS3 } from '/Users/althakeel/Desktop/Hamody/lib/storage.js';
import { invalidateCategoryPageCaches } from '/Users/althakeel/Desktop/Hamody/lib/categoryPageData.js';

const client = new S3Client({
  region: process.env.AWS_REGION || 'ap-south-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const IMAGE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'image/jpeg,image/png,image/webp,image/gif,image/*,*/*;q=0.8',
};

const REAL_KINDS = new Set(['jpeg', 'png', 'gif', 'webp', 'image-other']);

function parseUrl(url = '') {
  try { return new URL(String(url || '').trim()); } catch { return null; }
}

function kindFromBytes(buf, contentType = '') {
  const type = String(contentType || '').toLowerCase();
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length >= 6 && buf.slice(0, 3).toString() === 'GIF') return 'gif';
  if (buf.length >= 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  const head = buf.slice(0, 64).toString('utf8').trim().toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html') || type.includes('text/html')) return 'html';
  if (type.startsWith('image/')) return 'image-other';
  return 'unknown';
}

function extForKind(kind) {
  if (kind === 'png') return 'png';
  if (kind === 'webp') return 'webp';
  if (kind === 'gif') return 'gif';
  return 'jpg';
}

function mimeForKind(kind) {
  if (kind === 'png') return 'image/png';
  if (kind === 'webp') return 'image/webp';
  if (kind === 'gif') return 'image/gif';
  return 'image/jpeg';
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length || 1) }, run));
  return results;
}

async function readHamody(url, range = false) {
  const parsed = parseUrl(url);
  const key = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  const out = await client.send(new GetObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET,
    Key: key,
    ...(range ? { Range: 'bytes=0-63' } : {}),
  }));
  return {
    buffer: Buffer.from(await out.Body.transformToByteArray()),
    contentType: out.ContentType || '',
  };
}

async function fetchBytes(url, range = false) {
  const headers = { ...IMAGE_HEADERS };
  if (range) headers.Range = 'bytes=0-63';
  const res = await fetch(url, { headers, redirect: 'follow' });
  const buffer = Buffer.from(await res.arrayBuffer());
  return { ok: res.ok || res.status === 206, status: res.status, buffer, contentType: res.headers.get('content-type') || '' };
}

async function inspectUrl(url) {
  const parsed = parseUrl(url);
  if (!parsed) return { kind: 'bad-url' };
  try {
    if (parsed.hostname.includes('hamody-uploads')) {
      const file = await readHamody(url, true);
      return { kind: kindFromBytes(file.buffer, file.contentType) };
    }
    const file = await fetchBytes(url, true);
    if (!file.ok) return { kind: `http-${file.status}` };
    return { kind: kindFromBytes(file.buffer, file.contentType) };
  } catch (error) {
    return { kind: 'error', error: error.name || error.message };
  }
}

function extractImageCandidates(html = '', baseUrl = '') {
  const text = String(html || '');
  const found = [];
  const add = (value) => {
    const raw = String(value || '').trim().replace(/&amp;/g, '&');
    if (!raw) return;
    try {
      const abs = new URL(raw, baseUrl || undefined).toString();
      if (!found.includes(abs)) found.push(abs);
    } catch {}
  };
  for (const match of text.matchAll(/property=["']og:image["'][^>]*content=["']([^"']+)["']/gi)) add(match[1]);
  for (const match of text.matchAll(/content=["']([^"']+)["'][^>]*property=["']og:image["']/gi)) add(match[1]);
  for (const match of text.matchAll(/name=["']twitter:image["'][^>]*content=["']([^"']+)["']/gi)) add(match[1]);
  for (const match of text.matchAll(/https?:\/\/i\.postimg\.cc\/[^"'\\\s>]+/gi)) add(match[0]);
  for (const match of text.matchAll(/https?:\/\/[^"'\\\s>]+\.(?:jpe?g|png|webp|gif)(?:\?[^"'\\\s>]*)?/gi)) add(match[0]);
  return found;
}

async function recoverFromUrl(url, depth = 0) {
  if (!url || depth > 2) return null;
  const parsed = parseUrl(url);
  if (!parsed) return null;

  let buffer;
  let contentType = '';
  try {
    if (parsed.hostname.includes('hamody-uploads')) {
      const file = await readHamody(url, false);
      buffer = file.buffer;
      contentType = file.contentType;
    } else {
      const file = await fetchBytes(url, false);
      if (!file.ok) return null;
      buffer = file.buffer;
      contentType = file.contentType;
    }
  } catch {
    return null;
  }

  const kind = kindFromBytes(buffer, contentType);
  if (REAL_KINDS.has(kind) && buffer.length > 1000) {
    return { buffer, kind, source: url };
  }

  if (kind === 'html') {
    const html = buffer.toString('utf8');
    for (const candidate of extractImageCandidates(html, url)) {
      if (candidate === url) continue;
      const recovered = await recoverFromUrl(candidate, depth + 1);
      if (recovered) return recovered;
    }
  }
  return null;
}

await connectDB();
const products = await Product.find({ published: { $ne: false } })
  .select('_id name slug images externalImages')
  .lean();

const uniqueUrls = [...new Set(products.flatMap((product) => (product.images || []).filter(Boolean)))];
const inspections = await mapPool(uniqueUrls, 24, async (url) => ({ url, ...(await inspectUrl(url)) }));
const byUrl = new Map(inspections.map((item) => [item.url, item]));

const broken = products.filter((product) => {
  const images = (product.images || []).filter(Boolean);
  if (!images.length) return true;
  return !images.some((url) => REAL_KINDS.has(byUrl.get(url)?.kind));
});

console.log(JSON.stringify({ published: products.length, broken: broken.length }));

const repaired = [];
const drafted = [];
const failed = [];

for (const product of broken) {
  try {
    const recovered = [];
    for (const url of [...(product.images || []), ...(product.externalImages || [])]) {
      const result = await recoverFromUrl(url);
      if (result) recovered.push(result);
      if (recovered.length) break;
    }

    if (!recovered.length) {
      await Product.updateOne({ _id: product._id }, { $set: { published: false } });
      drafted.push({ id: String(product._id), name: product.name });
      console.log('DRAFT', product.name);
      continue;
    }

    const uploaded = [];
    for (let index = 0; index < recovered.length; index += 1) {
      const item = recovered[index];
      const fileName = `${String(product.slug || product._id).slice(0, 80)}-repaired-${index + 1}-${Date.now()}.${extForKind(item.kind)}`;
      const upload = await uploadToS3({
        buffer: item.buffer,
        fileName,
        folder: 'products',
        contentType: mimeForKind(item.kind),
      });
      uploaded.push(upload.url);
    }

    await Product.updateOne(
      { _id: product._id },
      { $set: { images: uploaded } },
    );
    repaired.push({ id: String(product._id), name: product.name, source: recovered[0].source });
    console.log('FIXED', product.name);
  } catch (error) {
    failed.push({ id: String(product._id), name: product.name, error: error.message });
    console.log('FAIL', product.name, error.message);
  }
}

invalidateCategoryPageCaches();
console.log(JSON.stringify({
  repaired: repaired.length,
  drafted: drafted.length,
  failed: failed.length,
  drafted,
  failed,
  repairedNames: repaired.map((item) => item.name),
}, null, 2));
await mongoose.disconnect();
