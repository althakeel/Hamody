import { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import connectDB from '@/lib/mongodb'
import StorePreference from '@/models/StorePreference'
import authSeller from '@/middlewares/authSeller'
import {
  DEFAULT_PARTNER_IMPORT_BASE,
  importPartnerCategories,
  importPartnerProductPage,
  importSelectedPartnerProducts,
  normalizePartnerBaseUrl,
  partnerGet,
  previewPartnerCategories,
  previewPartnerProduct,
  previewLatestPartnerProducts,
  previewPartnerProducts,
  previewPartnerSkus,
  previewProductsForCategories,
  resolvePartnerApiKey,
} from '@/lib/partnerWebsiteImport'

export const runtime = 'nodejs'
export const maxDuration = 60

function resolveStoreObjectId(storeId) {
  const value = String(storeId || '').trim()
  if (!value || !mongoose.Types.ObjectId.isValid(value)) return value
  return new mongoose.Types.ObjectId(value)
}

async function getUserIdFromRequest(request) {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  const idToken = authHeader.split(' ')[1]
  const { getAuth } = await import('firebase-admin/auth')
  const { initializeApp, getApps } = await import('firebase-admin/app')
  if (getApps().length === 0) initializeApp()
  try {
    const decoded = await getAuth().verifyIdToken(idToken)
    return decoded.uid
  } catch {
    return null
  }
}

async function requireStore(request) {
  const userId = await getUserIdFromRequest(request)
  if (!userId) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const storeId = await authSeller(userId)
  if (!storeId) return { error: NextResponse.json({ error: 'Seller access required' }, { status: 403 }) }
  await connectDB()
  return { storeId, storeObjectId: resolveStoreObjectId(storeId) }
}

function publicSettings(preference) {
  const saved = preference?.partnerImport || {}
  const resolved = resolvePartnerApiKey(saved.apiKey)
  const savedKey = String(saved.apiKey || '').trim()
  return {
    baseUrl: normalizePartnerBaseUrl(saved.baseUrl || DEFAULT_PARTNER_IMPORT_BASE),
    keyConfigured: Boolean(resolved.apiKey),
    keySource: resolved.source,
    keyLast4: resolved.source === 'saved' ? savedKey.slice(-4) : '',
    lastCategorySyncAt: saved.lastCategorySyncAt || null,
    lastProductSyncAt: saved.lastProductSyncAt || null,
    lastSummary: saved.lastSummary || '',
  }
}

async function loadPreference(storeObjectId) {
  return StorePreference.findOne({ storeId: storeObjectId })
}

function partnerError(error) {
  const status = Number(error?.status) || 502
  return NextResponse.json(
    { error: error?.message || 'Partner import failed', code: error?.code || '' },
    { status: status === 401 || status === 503 ? status : 502 },
  )
}

export async function GET(request) {
  try {
    const access = await requireStore(request)
    if (access.error) return access.error
    const preference = await loadPreference(access.storeObjectId)
    return NextResponse.json(publicSettings(preference))
  } catch (error) {
    console.error('[partner-import] GET', error)
    return NextResponse.json({ error: 'Could not load partner import settings' }, { status: 500 })
  }
}

export async function PUT(request) {
  try {
    const access = await requireStore(request)
    if (access.error) return access.error
    const body = await request.json().catch(() => ({}))
    const baseUrl = normalizePartnerBaseUrl(body.baseUrl)
    const update = { 'partnerImport.baseUrl': baseUrl }
    if (body.clearKey) update['partnerImport.apiKey'] = ''
    else if (String(body.apiKey || '').trim()) update['partnerImport.apiKey'] = String(body.apiKey).trim()

    const preference = await StorePreference.findOneAndUpdate(
      { storeId: access.storeObjectId },
      { $set: update },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
    return NextResponse.json(publicSettings(preference))
  } catch (error) {
    console.error('[partner-import] PUT', error)
    return NextResponse.json({ error: 'Could not save partner import settings' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const access = await requireStore(request)
    if (access.error) return access.error
    const preference = await loadPreference(access.storeObjectId)
    const saved = preference?.partnerImport || {}
    const resolved = resolvePartnerApiKey(saved.apiKey)
    if (!resolved.apiKey) {
      return NextResponse.json({ error: 'Add the Store1920 partner key first.' }, { status: 400 })
    }

    const body = await request.json().catch(() => ({}))
    const baseUrl = normalizePartnerBaseUrl(saved.baseUrl || body.baseUrl)
    const action = String(body.action || '').trim()

    if (action === 'test') {
      const result = await partnerGet(baseUrl, resolved.apiKey, '/api/partner/products', { limit: 1, published: 'true' })
      return NextResponse.json({ ok: true, count: Number(result.count) || 0 })
    }

    if (action === 'categories') {
      const ids = Array.isArray(body.ids) ? body.ids.map((id) => String(id || '').trim()).filter(Boolean) : []
      if (!ids.length) {
        return NextResponse.json({ error: 'Select at least one category.' }, { status: 400 })
      }
      const result = await importPartnerCategories({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        activeOnly: body.activeOnly !== false,
        ids,
      })
      const summary = `Categories: ${result.created} new, ${result.updated} updated.`
      await StorePreference.updateOne(
        { storeId: access.storeObjectId },
        { $set: { 'partnerImport.lastCategorySyncAt': new Date(), 'partnerImport.lastSummary': summary } },
      )
      return NextResponse.json({ ok: true, ...result, summary })
    }

    if (action === 'preview-categories') {
      const result = await previewPartnerCategories({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        activeOnly: body.activeOnly !== false,
      })
      return NextResponse.json({ ok: true, ...result })
    }

    if (action === 'preview-product') {
      const product = await previewPartnerProduct({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        id: body.id || body.sku || body.slug,
      })
      return NextResponse.json({ ok: true, product })
    }

    if (action === 'preview-products') {
      const skus = Array.isArray(body.skus)
        ? body.skus.map((sku) => String(sku || '').trim()).filter(Boolean)
        : []
      if (skus.length) {
        const result = await previewPartnerSkus({
          storeId: access.storeId,
          baseUrl,
          apiKey: resolved.apiKey,
          skus,
        })
        return NextResponse.json({ ok: true, ...result })
      }
      if (body.latest) {
        const result = await previewLatestPartnerProducts({
          storeId: access.storeId,
          baseUrl,
          apiKey: resolved.apiKey,
          cursor: String(body.cursor || '').trim(),
          published: body.published !== false,
          limit: body.limit,
          sort: body.sort,
        })
        return NextResponse.json({ ok: true, ...result })
      }
      const categoryIds = Array.isArray(body.categoryIds)
        ? body.categoryIds.map((id) => String(id || '').trim()).filter(Boolean)
        : []
      if (categoryIds.length) {
        const result = await previewProductsForCategories({
          storeId: access.storeId,
          baseUrl,
          apiKey: resolved.apiKey,
          categoryIds,
          cursors: body.cursors && typeof body.cursors === 'object' ? body.cursors : {},
          published: body.published !== false,
          query: String(body.query || '').trim(),
          updatedSince: String(body.updatedSince || '').trim(),
          limit: body.limit,
          sort: body.sort,
        })
        return NextResponse.json({ ok: true, ...result })
      }
      const result = await previewPartnerProducts({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        cursor: String(body.cursor || '').trim(),
        published: body.published !== false,
        query: String(body.query || '').trim(),
        updatedSince: String(body.updatedSince || '').trim(),
      })
      return NextResponse.json({ ok: true, ...result })
    }

    if (action === 'products-selected') {
      const ids = Array.isArray(body.ids) ? body.ids.map((id) => String(id || '').trim()).filter(Boolean) : []
      if (!ids.length) {
        return NextResponse.json({ error: 'Select at least one product.' }, { status: 400 })
      }
      const result = await importSelectedPartnerProducts({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        ids,
      })
      const summary = `Products: ${result.created} new, ${result.updated} updated, ${result.skipped} skipped.`
      await StorePreference.updateOne(
        { storeId: access.storeObjectId },
        { $set: { 'partnerImport.lastProductSyncAt': new Date(), 'partnerImport.lastSummary': summary } },
      )
      return NextResponse.json({ ok: true, ...result, summary })
    }

    if (action === 'products') {
      const result = await importPartnerProductPage({
        storeId: access.storeId,
        baseUrl,
        apiKey: resolved.apiKey,
        cursor: String(body.cursor || '').trim(),
        published: body.published !== false,
        updatedSince: String(body.updatedSince || '').trim(),
      })
      if (!result.nextCursor) {
        const summary = 'Product import finished.'
        await StorePreference.updateOne(
          { storeId: access.storeObjectId },
          { $set: { 'partnerImport.lastProductSyncAt': new Date(), 'partnerImport.lastSummary': summary } },
        )
      }
      return NextResponse.json({ ok: true, ...result })
    }

    return NextResponse.json({ error: 'Unknown import action' }, { status: 400 })
  } catch (error) {
    console.error('[partner-import] POST', error?.code || error?.message || error)
    return partnerError(error)
  }
}
