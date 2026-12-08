import Product from '@/models/Product'
import Category from '@/models/Category'

export const DEFAULT_PARTNER_IMPORT_BASE = 'https://www.store1920.com'
const PRODUCT_PAGE_SIZE = 100

export function normalizePartnerBaseUrl(value) {
  const raw = String(value || '').trim()
  if (!raw) return DEFAULT_PARTNER_IMPORT_BASE
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return DEFAULT_PARTNER_IMPORT_BASE
    return url.origin
  } catch {
    return DEFAULT_PARTNER_IMPORT_BASE
  }
}

export function resolvePartnerApiKey(savedKey = '') {
  const stored = String(savedKey || '').trim()
  if (stored) return { apiKey: stored, source: 'saved' }
  const envKey = String(process.env.PARTNER_IMPORT_API_KEY || '').trim()
  if (envKey) return { apiKey: envKey, source: 'environment' }
  return { apiKey: '', source: 'missing' }
}

function slugify(value = '') {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

async function uniqueSlug(Model, desired, currentId = '') {
  const base = slugify(desired) || 'item'
  let slug = base
  let suffix = 2
  while (suffix < 40) {
    const query = { slug }
    if (currentId) query._id = { $ne: currentId }
    const taken = await Model.exists(query)
    if (!taken) return slug
    slug = `${base}-${suffix}`.slice(0, 90)
    suffix += 1
  }
  return `${base}-${Date.now()}`.slice(0, 90)
}

function cleanText(value, max = 20000) {
  return String(value || '').trim().slice(0, max)
}

function cleanNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function imageList(value) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim()
      return String(item?.url || item?.src || '').trim()
    })
    .filter((url) => /^https?:\/\//i.test(url))
    .slice(0, 12)
}

export async function partnerGet(baseUrl, apiKey, pathname, params = {}) {
  const url = new URL(pathname, normalizePartnerBaseUrl(baseUrl))
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    url.searchParams.set(key, String(value))
  })

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'x-partner-key': apiKey,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
  })

  const text = await response.text()
  let body = {}
  try {
    body = text ? JSON.parse(text) : {}
  } catch {
    body = {}
  }

  if (!response.ok || body.ok === false) {
    const error = new Error(body.error || body.message || `Store1920 returned ${response.status}`)
    error.status = response.status
    error.code = body.code || ''
    throw error
  }

  return body
}

async function findCategory(storeId, sourceId, slug) {
  if (sourceId) {
    const bySource = await Category.findOne({ storeId: String(storeId), legacySourceId: sourceId })
    if (bySource) return bySource
  }
  if (slug) {
    return Category.findOne({ storeId: String(storeId), slug })
  }
  return null
}

export async function importPartnerCategories({ storeId, baseUrl, apiKey, activeOnly = true, ids = null }) {
  const body = await partnerGet(baseUrl, apiKey, '/api/partner/categories', activeOnly ? { active: 'true' } : {})
  const allRows = Array.isArray(body.categories) ? body.categories : []
  const wanted = Array.isArray(ids) ? new Set(ids.map((id) => cleanText(id, 80)).filter(Boolean)) : null
  const rows = wanted ? allRows.filter((row) => wanted.has(cleanText(row?.id, 80))) : allRows
  let created = 0
  let updated = 0
  const localBySource = new Map()

  for (const row of rows) {
    const sourceId = cleanText(row?.id, 80)
    const name = cleanText(row?.name, 180)
    if (!sourceId || !name) continue

    const existing = await findCategory(storeId, sourceId, slugify(row?.slug || name))
    const image = cleanText(row?.image, 500)
    const patch = {
      name,
      nameAr: cleanText(row?.nameAr, 180),
      description: cleanText(row?.description, 5000),
      descriptionAr: cleanText(row?.descriptionAr, 5000),
      isActive: row?.active !== false,
      sortOrder: Number.isFinite(Number(row?.sortOrder)) ? Number(row.sortOrder) : 0,
      storeId: String(storeId),
      legacySourceId: sourceId,
    }
    if (image) patch.image = image

    if (existing) {
      existing.set(patch)
      await existing.save()
      localBySource.set(sourceId, String(existing._id))
      updated += 1
    } else {
      const slug = await uniqueSlug(Category, row?.slug || name)
      const createdDoc = await Category.create({
        ...patch,
        slug,
        parentId: null,
        level: 1,
      })
      localBySource.set(sourceId, String(createdDoc._id))
      created += 1
    }
  }

  for (const row of rows) {
    const sourceId = cleanText(row?.id, 80)
    const parentSource = cleanText(row?.parentId, 80)
    const localId = localBySource.get(sourceId)
    if (!localId) continue
    let parentLocal = parentSource ? localBySource.get(parentSource) || null : null
    if (parentSource && !parentLocal) {
      const existingParent = await Category.findOne({ storeId: String(storeId), legacySourceId: parentSource }).select('_id').lean()
      parentLocal = existingParent?._id ? String(existingParent._id) : null
    }
    const level = Math.min(3, Math.max(1, Number(row?.level) || (parentLocal ? 2 : 1)))
    await Category.updateOne({ _id: localId }, { $set: { parentId: parentLocal, level } })
  }

  return { created, updated, count: rows.length }
}

async function categoryIdMap(storeId, rows = []) {
  const sourceIds = rows.map((row) => cleanText(row?.id, 80)).filter(Boolean)
  if (!sourceIds.length) return new Map()
  const found = await Category.find({ storeId: String(storeId), legacySourceId: { $in: sourceIds } })
    .select('_id legacySourceId')
    .lean()
  return new Map(found.map((row) => [String(row.legacySourceId), String(row._id)]))
}

async function findProduct(storeId, sourceId, sku) {
  if (sourceId) {
    const bySource = await Product.findOne({ storeId: String(storeId), legacySourceId: sourceId })
    if (bySource) return bySource
  }
  if (sku) {
    return Product.findOne({ storeId: String(storeId), sku })
  }
  return null
}

function productPatch(storeId, item, categoryIds) {
  const sourceId = cleanText(item?.store1920Id || item?.id, 80)
  const sale = cleanNumber(item?.salePrice)
  const list = cleanNumber(item?.listPrice)
  const price = sale ?? list
  const compare = list ?? sale
  const images = imageList(item?.images)
  const categoryList = Array.isArray(item?.categories) ? item.categories : []
  const mappedCategories = categoryList
    .map((row) => categoryIds.get(cleanText(row?.id, 80)))
    .filter(Boolean)

  const patch = {
    name: cleanText(item?.name, 240),
    nameAr: cleanText(item?.nameAr, 240),
    brand: cleanText(item?.brand, 120),
    brandAr: cleanText(item?.brandAr, 120),
    shortDescription: cleanText(item?.shortDescription, 2000),
    shortDescriptionAr: cleanText(item?.shortDescriptionAr, 2000),
    description: cleanText(item?.description, 20000),
    descriptionAr: cleanText(item?.descriptionAr, 20000),
    sku: cleanText(item?.sku, 80),
    price,
    AED: compare,
    inStock: item?.inStock !== false,
    stockQuantity: Math.max(0, Math.round(cleanNumber(item?.stockQuantity) || 0)),
    published: item?.published !== false,
    hsCode: cleanText(item?.hsCode, 40),
    originCountry: cleanText(item?.originCountry, 8),
    shippingWeightKg: Math.max(0, cleanNumber(item?.shipping?.weightKg) || 0),
    tags: Array.isArray(item?.tags) ? item.tags.map((tag) => cleanText(tag, 60)).filter(Boolean).slice(0, 30) : [],
    seoTitle: cleanText(item?.seo?.title, 180),
    seoDescription: cleanText(item?.seo?.description, 320),
    seoKeywords: Array.isArray(item?.seo?.keywords)
      ? item.seo.keywords.map((word) => cleanText(word, 60)).filter(Boolean).slice(0, 20)
      : [],
    storeId: String(storeId),
    legacySourceId: sourceId,
    stockUpdatedAt: new Date(),
  }

  if (mappedCategories.length) {
    patch.category = mappedCategories[0]
    patch.categories = mappedCategories
  }
  if (images.length) {
    patch.images = images
    patch.externalImages = images
  }
  if (
    item?.attributes
    && typeof item.attributes === 'object'
    && !Array.isArray(item.attributes)
    && Object.keys(item.attributes).length
  ) {
    patch.attributes = item.attributes
  }
  if (Array.isArray(item?.variants) && item.variants.length) {
    patch.variants = item.variants
    patch.hasVariants = true
  }
  if (Array.isArray(item?.specTable?.rows) && item.specTable.rows.length) {
    patch.specTableEnabled = true
    patch.specTableColumns = Array.isArray(item.specTable.columns) && item.specTable.columns.length
      ? item.specTable.columns.map((column) => cleanText(column, 80)).slice(0, 8)
      : ['Property', 'Value']
    patch.specTableRows = item.specTable.rows
  }

  return patch
}

async function upsertPartnerProduct(storeId, item) {
  const sourceId = cleanText(item?.store1920Id || item?.id, 80)
  const sku = cleanText(item?.sku, 80)
  const name = cleanText(item?.name, 240)
  const price = cleanNumber(item?.salePrice) ?? cleanNumber(item?.listPrice)
  if (!name || price == null || (!sourceId && !sku)) return 'skipped'

  const categoryIds = await categoryIdMap(storeId, item?.categories)
  const patch = productPatch(storeId, item, categoryIds)
  const existing = await findProduct(storeId, sourceId, sku)

  if (existing) {
    const keepWhenEmpty = [
      'nameAr', 'brand', 'brandAr', 'shortDescription', 'shortDescriptionAr',
      'description', 'descriptionAr', 'hsCode', 'originCountry', 'seoTitle', 'seoDescription',
    ]
    keepWhenEmpty.forEach((key) => {
      if (!patch[key]) delete patch[key]
    })
    if (!patch.tags?.length) delete patch.tags
    if (!patch.seoKeywords?.length) delete patch.seoKeywords
    if (!patch.images?.length) {
      delete patch.images
      delete patch.externalImages
    }
    if (!patch.shippingWeightKg) delete patch.shippingWeightKg
    existing.set(patch)
    if (!existing.slug) existing.slug = await uniqueSlug(Product, item?.slug || sku || name, existing._id)
    await existing.save()
    return 'updated'
  }

  const slug = await uniqueSlug(Product, item?.slug || sku || name)
  await Product.create({ ...patch, slug })
  return 'created'
}

function countUpsert(result, totals) {
  if (result === 'created') totals.created += 1
  else if (result === 'updated') totals.updated += 1
  else totals.skipped += 1
}

export async function importPartnerProductPage({
  storeId,
  baseUrl,
  apiKey,
  cursor = '',
  published = true,
  updatedSince = '',
}) {
  const body = await partnerGet(baseUrl, apiKey, '/api/partner/products', {
    limit: PRODUCT_PAGE_SIZE,
    cursor: cursor || undefined,
    published: published ? 'true' : 'false',
    updatedSince: updatedSince || undefined,
  })
  const rows = Array.isArray(body.products) ? body.products : []
  const totals = { created: 0, updated: 0, skipped: 0 }

  for (const item of rows) {
    countUpsert(await upsertPartnerProduct(storeId, item), totals)
  }

  return {
    ...totals,
    count: Number(body.count) || rows.length,
    nextCursor: body.nextCursor || null,
  }
}

export async function importSelectedPartnerProducts({ storeId, baseUrl, apiKey, ids = [] }) {
  const lookups = [...new Set(ids.map((id) => cleanText(id, 160)).filter(Boolean))].slice(0, 10)
  const totals = { created: 0, updated: 0, skipped: 0 }

  for (const lookup of lookups) {
    try {
      const body = await partnerGet(baseUrl, apiKey, `/api/partner/products/${encodeURIComponent(lookup)}`)
      countUpsert(await upsertPartnerProduct(storeId, body.product || body), totals)
    } catch {
      totals.skipped += 1
    }
  }

  return { ...totals, count: lookups.length }
}

function firstImage(item) {
  const images = imageList(item?.images)
  if (images[0]) return images[0]
  const direct = cleanText(item?.imageUrl || item?.image, 500)
  return /^https?:\/\//i.test(direct) ? direct : ''
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function specLines(item) {
  const rows = Array.isArray(item?.specTableRows)
    ? item.specTableRows
    : Array.isArray(item?.specTable?.rows)
      ? item.specTable.rows
      : []
  return rows.slice(0, 8).map((row) => {
    if (Array.isArray(row)) return row.map((cell) => cleanText(cell, 80)).filter(Boolean).join(' — ')
    if (row && typeof row === 'object') {
      return Object.values(row).map((cell) => cleanText(cell, 80)).filter(Boolean).join(' — ')
    }
    return cleanText(row, 160)
  }).filter(Boolean)
}

export function toCategoryPreview(row) {
  return {
    id: cleanText(row?.id, 80),
    name: cleanText(row?.name, 180),
    nameAr: cleanText(row?.nameAr, 180),
    slug: cleanText(row?.slug, 120),
    image: firstImage(row),
    description: stripHtml(row?.description).slice(0, 800),
    descriptionAr: stripHtml(row?.descriptionAr).slice(0, 800),
    parentId: cleanText(row?.parentId, 80),
    level: Math.min(3, Math.max(1, Number(row?.level) || 1)),
    active: row?.active !== false,
  }
}

export function toProductPreview(item) {
  const categories = (Array.isArray(item?.categories) ? item.categories : [])
    .map((row) => ({
      id: cleanText(row?.id, 80),
      name: cleanText(row?.name, 120),
    }))
    .filter((row) => row.id || row.name)
  const productUrl = cleanText(item?.productUrl, 500)
  return {
    id: cleanText(item?.store1920Id || item?.id, 80),
    sku: cleanText(item?.sku, 80),
    slug: cleanText(item?.slug, 160),
    name: cleanText(item?.name, 240),
    nameAr: cleanText(item?.nameAr, 240),
    brand: cleanText(item?.brand, 120),
    shortDescription: cleanText(item?.shortDescription, 500),
    currency: 'AED',
    listPrice: cleanNumber(item?.listPrice),
    salePrice: cleanNumber(item?.salePrice),
    inStock: item?.inStock !== false,
    stockQuantity: Math.max(0, Math.round(cleanNumber(item?.stockQuantity) || 0)),
    published: item?.published !== false,
    image: firstImage(item),
    categories,
    productUrl: /^https?:\/\//i.test(productUrl) ? productUrl : '',
    createdAt: cleanText(item?.createdAt, 40),
    updatedAt: cleanText(item?.updatedAt, 40),
  }
}

function newestFirst(products = []) {
  return [...products].sort((a, b) => {
    const aTime = Date.parse(a?.createdAt || a?.updatedAt || '') || 0
    const bTime = Date.parse(b?.createdAt || b?.updatedAt || '') || 0
    return bTime - aTime
  })
}

export function normalizePartnerPageSize(value) {
  const number = Number(value)
  if (number === 50 || number === 100) return number
  return 20
}

export function normalizePartnerSort(value) {
  return value === 'oldest' ? 'oldest' : 'newest'
}

export function sortPartnerProducts(products = [], sort = 'newest') {
  const ordered = newestFirst(products)
  return normalizePartnerSort(sort) === 'oldest' ? ordered.reverse() : ordered
}

export async function previewPartnerCategories({ storeId, baseUrl, apiKey, activeOnly = true }) {
  const body = await partnerGet(baseUrl, apiKey, '/api/partner/categories', activeOnly ? { active: 'true' } : {})
  const rows = (Array.isArray(body.categories) ? body.categories : []).slice(0, 500).map(toCategoryPreview)
  const ids = rows.map((row) => row.id).filter(Boolean)
  const existing = ids.length
    ? await Category.find({ storeId: String(storeId), legacySourceId: { $in: ids } }).select('legacySourceId').lean()
    : []
  const existingIds = new Set(existing.map((row) => String(row.legacySourceId)))
  const nameById = new Map(rows.map((row) => [row.id, row.name]))

  return {
    count: Number(body.count) || rows.length,
    categories: rows.map((row) => ({
      ...row,
      parentName: row.parentId ? nameById.get(row.parentId) || '' : '',
      status: existingIds.has(row.id) ? 'in-store' : 'new',
    })),
  }
}

export async function previewPartnerProducts({
  storeId,
  baseUrl,
  apiKey,
  cursor = '',
  published = true,
  query = '',
  updatedSince = '',
  category = '',
  limit = 24,
}) {
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 24))
  const body = await partnerGet(baseUrl, apiKey, '/api/partner/products', {
    limit: pageSize,
    cursor: cursor || undefined,
    published: published ? 'true' : 'false',
    q: cleanText(query, 80) || undefined,
    updatedSince: updatedSince || undefined,
    category: cleanText(category, 80) || undefined,
  })
  const rows = (Array.isArray(body.products) ? body.products : []).map(toProductPreview)
  const ids = rows.map((row) => row.id).filter(Boolean)
  const skus = rows.map((row) => row.sku).filter(Boolean)
  const or = []
  if (ids.length) or.push({ legacySourceId: { $in: ids } })
  if (skus.length) or.push({ sku: { $in: skus } })
  const existing = or.length
    ? await Product.find({ storeId: String(storeId), $or: or }).select('legacySourceId sku').lean()
    : []
  const existingIds = new Set(existing.map((row) => String(row.legacySourceId || '')))
  const existingSkus = new Set(existing.map((row) => String(row.sku || '')))

  return {
    count: Number(body.count) || rows.length,
    nextCursor: body.nextCursor || null,
    products: rows.map((row) => ({
      ...row,
      status: existingIds.has(row.id) || (row.sku && existingSkus.has(row.sku)) ? 'in-store' : 'new',
    })),
  }
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length)
  let index = 0
  const run = async () => {
    while (index < items.length) {
      const current = index
      index += 1
      results[current] = await worker(items[current])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
  return results
}

export async function previewProductsForCategories({
  storeId,
  baseUrl,
  apiKey,
  categoryIds = [],
  cursors = {},
  published = true,
  query = '',
  updatedSince = '',
  limit = 20,
  sort = 'newest',
}) {
  const pageSize = normalizePartnerPageSize(limit)
  const ids = [...new Set(categoryIds.map((id) => cleanText(id, 80)).filter(Boolean))].slice(0, 40)
  const continuing = cursors && typeof cursors === 'object' && Object.keys(cursors).length > 0
  const targets = continuing ? ids.filter((id) => cursors[id]) : ids
  const pages = await mapPool(targets, 4, (categoryId) => previewPartnerProducts({
    storeId,
    baseUrl,
    apiKey,
    category: categoryId,
    cursor: continuing ? cursors[categoryId] : '',
    published,
    query,
    updatedSince,
    limit: pageSize,
  }))
  const products = []
  const seen = new Set()
  const nextCursors = {}
  pages.forEach((page, index) => {
    const categoryId = targets[index]
    for (const product of page?.products || []) {
      const key = product.id || product.sku
      if (!key || seen.has(key)) continue
      seen.add(key)
      products.push(product)
    }
    if (page?.nextCursor) nextCursors[categoryId] = page.nextCursor
  })
  return {
    products: sortPartnerProducts(products, sort),
    nextCursors,
    nextCursor: Object.keys(nextCursors).length ? 'more' : null,
    count: products.length,
  }
}

async function productStoreStatus(storeId, preview) {
  const or = []
  if (preview.id) or.push({ legacySourceId: preview.id })
  if (preview.sku) or.push({ sku: preview.sku })
  if (!or.length) return 'new'
  const existing = await Product.findOne({ storeId: String(storeId), $or: or }).select('_id').lean()
  return existing ? 'in-store' : 'new'
}

export async function previewPartnerProduct({ storeId, baseUrl, apiKey, id }) {
  const lookup = cleanText(id, 160)
  if (!lookup) {
    const error = new Error('Choose a product to preview')
    error.status = 400
    throw error
  }
  const body = await partnerGet(baseUrl, apiKey, `/api/partner/products/${encodeURIComponent(lookup)}`)
  const item = body.product || body
  const preview = toProductPreview(item)
  const images = imageList(item?.images)
  if (!images.length && preview.image) images.push(preview.image)
  const detailed = {
    ...preview,
    images,
    brandAr: cleanText(item?.brandAr, 120),
    shortDescriptionAr: cleanText(item?.shortDescriptionAr, 500),
    description: stripHtml(item?.description).slice(0, 2000),
    descriptionAr: stripHtml(item?.descriptionAr).slice(0, 2000),
    specs: specLines(item),
    weightKg: cleanNumber(item?.shippingWeightKg ?? item?.shipping?.weightKg),
    lengthCm: cleanNumber(item?.lengthCm),
    widthCm: cleanNumber(item?.widthCm),
    heightCm: cleanNumber(item?.heightCm),
  }
  detailed.status = await productStoreStatus(storeId, detailed)
  return detailed
}

export async function previewLatestPartnerProducts({
  storeId,
  baseUrl,
  apiKey,
  cursor = '',
  published = true,
  limit = 20,
  sort = 'newest',
}) {
  const page = await previewPartnerProducts({
    storeId,
    baseUrl,
    apiKey,
    cursor,
    published,
    limit: normalizePartnerPageSize(limit),
  })
  return {
    ...page,
    products: sortPartnerProducts(page.products, sort),
  }
}

export async function previewPartnerSkus({ storeId, baseUrl, apiKey, skus = [] }) {
  const list = [...new Set(skus.map((sku) => cleanText(sku, 80)).filter(Boolean))].slice(0, 40)
  const missing = []
  const found = await mapPool(list, 4, async (sku) => {
    try {
      const body = await partnerGet(baseUrl, apiKey, `/api/partner/products/${encodeURIComponent(sku)}`)
      const preview = toProductPreview(body.product || body)
      if (!preview.id && !preview.sku) {
        missing.push(sku)
        return null
      }
      if (!preview.sku) preview.sku = sku
      preview.status = await productStoreStatus(storeId, preview)
      return preview
    } catch {
      missing.push(sku)
      return null
    }
  })
  return {
    products: found.filter(Boolean),
    missing,
    count: found.filter(Boolean).length,
  }
}
