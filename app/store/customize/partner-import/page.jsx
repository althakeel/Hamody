'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { ArrowRightLeft, Eye, Loader2, Save, X } from 'lucide-react'
import { useAuth } from '@/lib/useAuth'

function formatWhen(value) {
  if (!value) return 'Not imported yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not imported yet'
  return date.toLocaleString('en-GB', { hour12: false })
}

function formatMoney(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return ''
  return `AED ${amount.toLocaleString('en-AE', { maximumFractionDigits: 2 })}`
}

function statusLabel(status) {
  return status === 'in-store' ? 'Already in store' : 'New'
}

function PreviewImage({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return <div className={`flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-400 ${className}`}>No photo</div>
  }
  return (
    <img
      src={src}
      alt={alt || ''}
      className={`h-full w-full object-cover ${className}`}
      onError={() => setFailed(true)}
    />
  )
}

function formatDay(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB')
}

function parseSkus(value) {
  return [...new Set(String(value || '').split(/[\s,;]+/).map((sku) => sku.trim()).filter(Boolean))].slice(0, 40)
}

function productKey(item) {
  return item?.sku || item?.id || ''
}

function orderRows(rows, sort) {
  return [...rows].sort((a, b) => {
    const aTime = Date.parse(a.createdAt || a.updatedAt || '') || 0
    const bTime = Date.parse(b.createdAt || b.updatedAt || '') || 0
    return sort === 'oldest' ? aTime - bTime : bTime - aTime
  })
}

function NameRow({ name, detail, checked, onToggle, onPreview }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-b-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        aria-label={`Select ${name}`}
        className="h-4 w-4 shrink-0"
      />
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
        {name}
        {detail ? <span className="ms-2 text-xs font-normal text-slate-500">{detail}</span> : null}
      </span>
      <button
        type="button"
        onClick={onPreview}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
      >
        <Eye size={14} />
        Preview
      </button>
    </div>
  )
}

export default function PartnerImportPage() {
  const { getToken } = useAuth()
  const loadedRef = useRef(false)
  const productRequestRef = useRef(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [importingCategories, setImportingCategories] = useState(false)
  const [importingProducts, setImportingProducts] = useState(false)
  const [baseUrl, setBaseUrl] = useState('https://www.store1920.com')
  const [apiKey, setApiKey] = useState('')
  const [keyConfigured, setKeyConfigured] = useState(false)
  const [keySource, setKeySource] = useState('missing')
  const [keyLast4, setKeyLast4] = useState('')
  const [lastCategorySyncAt, setLastCategorySyncAt] = useState(null)
  const [lastProductSyncAt, setLastProductSyncAt] = useState(null)
  const [activeOnly, setActiveOnly] = useState(true)
  const [publishedOnly, setPublishedOnly] = useState(true)
  const [incremental, setIncremental] = useState(false)
  const [progress, setProgress] = useState('')
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [productsLoading, setProductsLoading] = useState(false)
  const [previewQuery, setPreviewQuery] = useState('')
  const [categoryPreview, setCategoryPreview] = useState([])
  const [productPreview, setProductPreview] = useState([])
  const [productNextCursor, setProductNextCursor] = useState('')
  const [selected, setSelected] = useState(null)
  const [activeImage, setActiveImage] = useState('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([])
  const [selectedProductIds, setSelectedProductIds] = useState([])
  const [categoryCursors, setCategoryCursors] = useState({})
  const [productListMode, setProductListMode] = useState('category')
  const [productSort, setProductSort] = useState('newest')
  const [pageSize, setPageSize] = useState(20)
  const [skuText, setSkuText] = useState('')
  const [missingSkus, setMissingSkus] = useState([])

  const applySettings = (data) => {
    setBaseUrl(data?.baseUrl || 'https://www.store1920.com')
    setKeyConfigured(Boolean(data?.keyConfigured))
    setKeySource(data?.keySource || 'missing')
    setKeyLast4(data?.keyLast4 || '')
    setLastCategorySyncAt(data?.lastCategorySyncAt || null)
    setLastProductSyncAt(data?.lastProductSyncAt || null)
    setApiKey('')
  }

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true)
      const token = await getToken()
      const { data } = await axios.get('/api/store/partner-import', {
        headers: { Authorization: `Bearer ${token}` },
      })
      applySettings(data)
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Could not load partner import')
    } finally {
      setLoading(false)
    }
  }, [getToken])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const authHeaders = useCallback(async () => {
    const token = await getToken()
    return { Authorization: `Bearer ${token}` }
  }, [getToken])

  const loadCategories = useCallback(async (nextActiveOnly = activeOnly) => {
    try {
      setCategoriesLoading(true)
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'preview-categories', activeOnly: nextActiveOnly },
        { headers: await authHeaders() },
      )
      setCategoryPreview(Array.isArray(data.categories) ? data.categories : [])
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Could not load categories')
    } finally {
      setCategoriesLoading(false)
    }
  }, [activeOnly, authHeaders])

  const categoryScope = useCallback((ids) => {
    const selected = new Set(ids.filter(Boolean))
    if (!selected.size) return []
    const children = new Map()
    categoryPreview.forEach((item) => {
      if (!item.parentId || !item.id) return
      const list = children.get(item.parentId) || []
      list.push(item.id)
      children.set(item.parentId, list)
    })
    const scope = []
    const seen = new Set()
    const stack = [...selected]
    while (stack.length) {
      const id = stack.pop()
      if (!id || seen.has(id)) continue
      seen.add(id)
      scope.push(id)
      ;(children.get(id) || []).forEach((child) => stack.push(child))
    }
    return scope
  }, [categoryPreview])

  const loadProducts = useCallback(async ({
    append = false,
    published = publishedOnly,
    query = previewQuery,
    since = incremental ? lastProductSyncAt : '',
    categoryIds = [],
    cursors = {},
    selectLoaded = false,
    limit = pageSize,
    sort = productSort,
  } = {}) => {
    if (!categoryIds.length) {
      productRequestRef.current += 1
      setProductPreview([])
      setSelectedProductIds([])
      setCategoryCursors({})
      setProductNextCursor('')
      return
    }
    const requestId = productRequestRef.current + 1
    productRequestRef.current = requestId
    try {
      setProductsLoading(true)
      const { data } = await axios.post(
        '/api/store/partner-import',
        {
          action: 'preview-products',
          categoryIds,
          cursors: append ? cursors : {},
          published,
          query,
          updatedSince: since || '',
          limit,
          sort,
        },
        { headers: await authHeaders() },
      )
      if (requestId !== productRequestRef.current) return
      const rows = Array.isArray(data.products) ? data.products : []
      const rowIds = rows.map(productKey).filter(Boolean)
      setProductPreview((current) => orderRows(append ? [...current, ...rows] : rows, sort))
      setCategoryCursors(data.nextCursors || {})
      setProductNextCursor(data.nextCursor || '')
      if (selectLoaded) {
        setSelectedProductIds((current) => (append ? [...new Set([...current, ...rowIds])] : rowIds))
      }
    } catch (error) {
      if (requestId === productRequestRef.current) {
        toast.error(error?.response?.data?.error || 'Could not load products')
      }
    } finally {
      if (requestId === productRequestRef.current) setProductsLoading(false)
    }
  }, [authHeaders, incremental, lastProductSyncAt, pageSize, previewQuery, productSort, publishedOnly])

  const showCategoryProducts = useCallback((ids) => {
    setProductListMode('category')
    setMissingSkus([])
    const scope = categoryScope(ids)
    loadProducts({ categoryIds: scope, selectLoaded: true })
  }, [categoryScope, loadProducts])

  const loadLatestProducts = useCallback(async ({ append = false, cursor = '', published = publishedOnly, limit = pageSize, sort = productSort } = {}) => {
    const requestId = productRequestRef.current + 1
    productRequestRef.current = requestId
    setProductListMode('latest')
    setMissingSkus([])
    try {
      setProductsLoading(true)
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'preview-products', latest: true, cursor, published, limit, sort },
        { headers: await authHeaders() },
      )
      if (requestId !== productRequestRef.current) return
      const rows = Array.isArray(data.products) ? data.products : []
      const rowIds = rows.map(productKey).filter(Boolean)
      setProductPreview((current) => orderRows(append ? [...current, ...rows] : rows, sort))
      setProductNextCursor(data.nextCursor || '')
      setCategoryCursors({})
      setSelectedProductIds((current) => (append ? [...new Set([...current, ...rowIds])] : rowIds))
    } catch (error) {
      if (requestId === productRequestRef.current) {
        toast.error(error?.response?.data?.error || 'Could not load the latest products')
      }
    } finally {
      if (requestId === productRequestRef.current) setProductsLoading(false)
    }
  }, [authHeaders, pageSize, productSort, publishedOnly])

  const loadSkuProducts = useCallback(async (raw) => {
    const skus = parseSkus(raw)
    if (!skus.length) {
      toast.error('Enter at least one SKU')
      return
    }
    const requestId = productRequestRef.current + 1
    productRequestRef.current = requestId
    setProductListMode('sku')
    try {
      setProductsLoading(true)
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'preview-products', skus },
        { headers: await authHeaders() },
      )
      if (requestId !== productRequestRef.current) return
      const rows = Array.isArray(data.products) ? data.products : []
      setProductPreview(orderRows(rows, productSort))
      setMissingSkus(Array.isArray(data.missing) ? data.missing : [])
      setProductNextCursor('')
      setCategoryCursors({})
      setSelectedProductIds(rows.map(productKey).filter(Boolean))
    } catch (error) {
      if (requestId === productRequestRef.current) {
        toast.error(error?.response?.data?.error || 'Could not find those SKUs')
      }
    } finally {
      if (requestId === productRequestRef.current) setProductsLoading(false)
    }
  }, [authHeaders, productSort])

  useEffect(() => {
    if (loading || !keyConfigured || loadedRef.current) return
    loadedRef.current = true
    loadCategories(true)
  }, [keyConfigured, loadCategories, loading])

  const saveSettings = async (event) => {
    event.preventDefault()
    try {
      setSaving(true)
      const { data } = await axios.put(
        '/api/store/partner-import',
        { baseUrl, apiKey },
        { headers: await authHeaders() },
      )
      applySettings(data)
      toast.success('Partner import settings saved')
      if (data?.keyConfigured) {
        loadedRef.current = true
        loadCategories(activeOnly)
      }
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Could not save settings')
    } finally {
      setSaving(false)
    }
  }

  const clearKey = async () => {
    try {
      setSaving(true)
      const { data } = await axios.put(
        '/api/store/partner-import',
        { baseUrl, clearKey: true },
        { headers: await authHeaders() },
      )
      applySettings(data)
      setCategoryPreview([])
      setProductPreview([])
      toast.success('Saved partner key removed')
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Could not remove the key')
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    try {
      setTesting(true)
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'test' },
        { headers: await authHeaders() },
      )
      toast.success(`Connected. Store1920 returned ${data.count || 0} published products in the first check.`)
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Connection failed')
    } finally {
      setTesting(false)
    }
  }

  const toggleId = (current, id) => (
    current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  )

  const importCategories = async () => {
    if (!selectedCategoryIds.length) {
      toast.error('Select at least one category')
      return
    }
    try {
      setImportingCategories(true)
      setProgress('Importing selected categories…')
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'categories', activeOnly, ids: selectedCategoryIds },
        { headers: await authHeaders() },
      )
      setLastCategorySyncAt(new Date().toISOString())
      setProgress(data.summary || 'Categories imported.')
      toast.success(data.summary || 'Categories imported')
      loadCategories(activeOnly)
    } catch (error) {
      setProgress('')
      toast.error(error?.response?.data?.error || 'Category import failed')
    } finally {
      setImportingCategories(false)
    }
  }

  const importProducts = async () => {
    if (!selectedProductIds.length) {
      toast.error('Select at least one product')
      return
    }
    const categoryIds = productListMode === 'category'
      ? categoryScope(selectedCategoryIds)
      : [...new Set(
        productPreview
          .filter((item) => selectedProductIds.includes(productKey(item)))
          .flatMap((item) => (item.categories || []).map((row) => row.id))
          .filter(Boolean),
      )]
    try {
      setImportingProducts(true)
      let categoryResult = { data: { created: 0, updated: 0 } }
      if (categoryIds.length) {
        setProgress('Importing categories for the selected products…')
        categoryResult = await axios.post(
          '/api/store/partner-import',
          { action: 'categories', activeOnly, ids: categoryIds },
          { headers: await authHeaders() },
        )
        setLastCategorySyncAt(new Date().toISOString())
      }
      const totals = { created: 0, updated: 0, skipped: 0 }
      for (let index = 0; index < selectedProductIds.length; index += 10) {
        const ids = selectedProductIds.slice(index, index + 10)
        setProgress(`Importing selected products ${Math.min(index + ids.length, selectedProductIds.length)} of ${selectedProductIds.length}…`)
        const { data } = await axios.post(
          '/api/store/partner-import',
          { action: 'products-selected', ids },
          { headers: await authHeaders() },
        )
        totals.created += data.created || 0
        totals.updated += data.updated || 0
        totals.skipped += data.skipped || 0
      }
      const summary = `Categories: ${categoryResult.data?.created || 0} new, ${categoryResult.data?.updated || 0} updated. Products: ${totals.created} new, ${totals.updated} updated, ${totals.skipped} skipped.`
      setLastProductSyncAt(new Date().toISOString())
      setProgress(summary)
      toast.success(summary)
      if (productListMode === 'latest') loadLatestProducts()
      else if (productListMode === 'sku') loadSkuProducts(skuText)
      else showCategoryProducts(selectedCategoryIds)
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Product import failed')
    } finally {
      setImportingProducts(false)
    }
  }

  const openCategory = (item) => {
    setActiveImage(item.image || '')
    setSelected({ kind: 'category', item })
  }

  const openProduct = async (item) => {
    const images = item.images?.length ? item.images : [item.image].filter(Boolean)
    setActiveImage(images[0] || '')
    setSelected({ kind: 'product', item: { ...item, images }, loading: true })
    try {
      const { data } = await axios.post(
        '/api/store/partner-import',
        { action: 'preview-product', id: item.sku || item.slug || item.id },
        { headers: await authHeaders() },
      )
      const product = data.product || item
      const gallery = product.images?.length ? product.images : images
      setActiveImage(gallery[0] || '')
      setSelected({ kind: 'product', item: { ...item, ...product, images: gallery }, loading: false })
    } catch (error) {
      setSelected({ kind: 'product', item: { ...item, images }, loading: false })
      toast.error(error?.response?.data?.error || 'Could not open this product')
    }
  }

  const keyLabel = keySource === 'saved'
    ? `Saved key ending in ${keyLast4}`
    : keySource === 'environment'
      ? 'Using the server environment key'
      : 'No key saved yet'

  const busy = saving || testing || importingCategories || importingProducts
  const selectedImages = [...new Set(
    (selected?.item?.images?.length ? selected.item.images : [selected?.item?.image]).filter(Boolean),
  )]

  return (
    <div dir="ltr" lang="en" className="mx-auto max-w-6xl space-y-6 p-4 text-left sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <ArrowRightLeft size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Partner import</h1>
          <p className="mt-1 text-sm text-slate-600">
            Categories and products are listed by name. Tick one or many, use Preview for the full details, then import the selection. The partner key stays on the server.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          <Loader2 className="animate-spin" size={16} />
          Loading settings
        </div>
      ) : (
        <>
          <form onSubmit={saveSettings} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Connection</h2>
              <p className="mt-1 text-sm text-slate-500">{keyLabel}</p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Store1920 address
              <input
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                placeholder="https://www.store1920.com"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Partner key
              <input
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                autoComplete="off"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                placeholder={keyConfigured ? 'Leave blank to keep the saved key' : 'Paste the partner key'}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                Save
              </button>
              <button
                type="button"
                onClick={testConnection}
                disabled={busy || !keyConfigured}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                {testing ? 'Testing…' : 'Test connection'}
              </button>
              {keySource === 'saved' ? (
                <button type="button" onClick={clearKey} disabled={busy} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-500 disabled:opacity-60">
                  Remove saved key
                </button>
              ) : null}
            </div>
          </form>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Categories</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Tick a category to list its products below. Preview opens the full category.
                </p>
              </div>
              <button
                type="button"
                onClick={importCategories}
                disabled={busy || !keyConfigured || selectedCategoryIds.length === 0}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {importingCategories ? 'Importing categories…' : `Import selected (${selectedCategoryIds.length})`}
              </button>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={activeOnly}
                onChange={(event) => {
                  const next = event.target.checked
                  setActiveOnly(next)
                  if (keyConfigured) loadCategories(next)
                }}
              />
              Active categories only
            </label>
            <p className="text-sm text-slate-500">Last category import: {formatWhen(lastCategorySyncAt)}</p>
            {categoriesLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="animate-spin" size={16} />
                Loading categories
              </div>
            ) : null}
            {!keyConfigured ? (
              <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">Save the partner key to see categories.</p>
            ) : null}
            {keyConfigured && !categoriesLoading && categoryPreview.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">No categories came back from Store1920.</p>
            ) : null}
            {categoryPreview.length ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <label className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={categoryPreview.every((item) => selectedCategoryIds.includes(item.id))}
                    onChange={() => {
                      const ids = categoryPreview.map((item) => item.id).filter(Boolean)
                      const allOn = ids.every((id) => selectedCategoryIds.includes(id))
                      const next = allOn
                        ? selectedCategoryIds.filter((id) => !ids.includes(id))
                        : [...new Set([...selectedCategoryIds, ...ids])]
                      setSelectedCategoryIds(next)
                      showCategoryProducts(next)
                    }}
                  />
                  Select all categories
                </label>
                <div className="max-h-[420px] overflow-y-auto">
                  {categoryPreview.map((item) => (
                    <NameRow
                      key={item.id || item.slug}
                      name={item.name}
                      checked={selectedCategoryIds.includes(item.id)}
                      onToggle={() => {
                        const next = toggleId(selectedCategoryIds, item.id)
                        setSelectedCategoryIds(next)
                        showCategoryProducts(next)
                      }}
                      onPreview={() => openCategory(item)}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Products</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Choose latest products, look up SKUs, or tick a category. Untick any product you want to leave out, then import.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => loadLatestProducts()}
                  disabled={busy || productsLoading || !keyConfigured}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
                >
                  Latest products
                </button>
                <button
                  type="button"
                  onClick={importProducts}
                  disabled={busy || !keyConfigured || selectedProductIds.length === 0}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {importingProducts ? 'Importing…' : `Import selected (${selectedProductIds.length})`}
                </button>
              </div>
            </div>
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault()
                loadSkuProducts(skuText)
              }}
            >
              <label className="block text-sm font-medium text-slate-700">
                Import by SKU
                <textarea
                  value={skuText}
                  onChange={(event) => setSkuText(event.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                  placeholder="One SKU per line, or separate them with commas"
                />
              </label>
              <button
                type="submit"
                disabled={busy || productsLoading || !keyConfigured}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                Show SKUs
              </button>
            </form>
            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={publishedOnly}
                  onChange={(event) => {
                    const next = event.target.checked
                    setPublishedOnly(next)
                    if (!keyConfigured) return
                    if (productListMode === 'latest') {
                      loadLatestProducts({ published: next })
                      return
                    }
                    if (selectedCategoryIds.length) {
                      loadProducts({ published: next, categoryIds: categoryScope(selectedCategoryIds), selectLoaded: true })
                    }
                  }}
                />
                Published products only
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={incremental}
                  onChange={(event) => {
                    const next = event.target.checked
                    setIncremental(next)
                    if (keyConfigured && selectedCategoryIds.length) {
                      loadProducts({
                        since: next ? lastProductSyncAt : '',
                        categoryIds: categoryScope(selectedCategoryIds),
                        selectLoaded: true,
                      })
                    }
                  }}
                />
                Only products changed since the last import
              </label>
            </div>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (!selectedCategoryIds.length) {
                  toast.error('Select a category first')
                  return
                }
                loadProducts({ query: previewQuery, categoryIds: categoryScope(selectedCategoryIds), selectLoaded: true })
              }}
            >
              <input
                value={previewQuery}
                onChange={(event) => setPreviewQuery(event.target.value)}
                className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                placeholder="Search by name, SKU, or brand"
              />
              <button
                type="submit"
                disabled={busy || productsLoading || !keyConfigured}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                Search
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
              <select
                value={productSort}
                onChange={(event) => {
                  const next = event.target.value
                  setProductSort(next)
                  if (!keyConfigured) return
                  if (productListMode === 'latest') loadLatestProducts({ sort: next, limit: pageSize })
                  else if (productListMode === 'sku') setProductPreview((current) => orderRows(current, next))
                  else if (selectedCategoryIds.length) {
                    loadProducts({
                      categoryIds: categoryScope(selectedCategoryIds),
                      selectLoaded: true,
                      sort: next,
                      limit: pageSize,
                    })
                  }
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
              <span>Per page</span>
              <select
                value={String(pageSize)}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setPageSize(next)
                  if (!keyConfigured) return
                  if (productListMode === 'latest') loadLatestProducts({ sort: productSort, limit: next })
                  else if (productListMode === 'category' && selectedCategoryIds.length) {
                    loadProducts({
                      categoryIds: categoryScope(selectedCategoryIds),
                      selectLoaded: true,
                      sort: productSort,
                      limit: next,
                    })
                  }
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500"
              >
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>
            <p className="text-sm text-slate-500">Last product import: {formatWhen(lastProductSyncAt)}</p>
            {progress ? <p className="text-sm font-medium text-emerald-800">{progress}</p> : null}
            {productsLoading && productPreview.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="animate-spin" size={16} />
                Loading products
              </div>
            ) : null}
            {!keyConfigured ? (
              <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">Save the partner key to see products.</p>
            ) : null}
            {keyConfigured && !productsLoading && productPreview.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
                {productListMode === 'sku'
                  ? 'No products matched those SKUs.'
                  : productListMode === 'latest'
                    ? 'No latest products came back.'
                    : selectedCategoryIds.length
                      ? 'No products in the selected categories.'
                      : 'Select a category, show the latest products, or enter SKUs.'}
              </p>
            ) : null}
            {productPreview.length ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <label className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={productPreview.every((item) => selectedProductIds.includes(productKey(item)))}
                    onChange={() => {
                      const ids = productPreview.map(productKey).filter(Boolean)
                      const allOn = ids.every((id) => selectedProductIds.includes(id))
                      setSelectedProductIds(allOn
                        ? selectedProductIds.filter((id) => !ids.includes(id))
                        : [...new Set([...selectedProductIds, ...ids])])
                    }}
                  />
                  Select all products on this page
                </label>
                <div className="max-h-[420px] overflow-y-auto">
                  {productPreview.map((item, index) => {
                    const id = productKey(item)
                    const detail = productListMode === 'sku'
                      ? item.sku
                      : productListMode === 'latest'
                        ? formatDay(item.createdAt || item.updatedAt)
                        : ''
                    return (
                      <NameRow
                        key={`${id}-${index}`}
                        name={item.name}
                        detail={detail}
                        checked={selectedProductIds.includes(id)}
                        onToggle={() => setSelectedProductIds((current) => toggleId(current, id))}
                        onPreview={() => openProduct(item)}
                      />
                    )
                  })}
                </div>
              </div>
            ) : null}
            {missingSkus.length ? (
              <p className="text-sm text-slate-600">Not found: {missingSkus.join(', ')}</p>
            ) : null}
            {productNextCursor && productListMode !== 'sku' ? (
              <button
                type="button"
                onClick={() => {
                  if (productListMode === 'latest') {
                    loadLatestProducts({ append: true, cursor: productNextCursor })
                    return
                  }
                  loadProducts({
                    append: true,
                    categoryIds: categoryScope(selectedCategoryIds),
                    cursors: categoryCursors,
                    selectLoaded: true,
                  })
                }}
                disabled={productsLoading}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                {productsLoading ? 'Loading…' : 'Load more products'}
              </button>
            ) : null}
          </section>
        </>
      )}

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <button type="button" className="absolute inset-0" aria-label="Close" onClick={() => setSelected(null)} />
          <div role="dialog" aria-modal="true" className="relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  {selected.kind === 'category' ? 'Category' : 'Product'}
                </p>
                <h2 className="text-xl font-semibold text-slate-900">{selected.item.name}</h2>
                {selected.item.nameAr ? <p dir="rtl" className="text-sm text-slate-600">{selected.item.nameAr}</p> : null}
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-5 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
              <div>
                <div className="aspect-square overflow-hidden rounded-2xl bg-slate-100">
                  <PreviewImage src={activeImage || selected.item.image} alt={selected.item.name} />
                </div>
                {selectedImages.length > 1 ? (
                  <div className="mt-2 flex gap-2 overflow-x-auto">
                    {selectedImages.map((src, index) => (
                      <button
                        key={`${index}-${src}`}
                        type="button"
                        onClick={() => setActiveImage(src)}
                        className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border ${activeImage === src ? 'border-emerald-600' : 'border-slate-200'}`}
                      >
                        <PreviewImage src={src} alt="" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="space-y-3 text-sm text-slate-700">
                <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${selected.item.status === 'in-store' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-800'}`}>
                  {statusLabel(selected.item.status)}
                </span>
                {selected.kind === 'category' ? (
                  <>
                    <p>{selected.item.parentName ? `Inside ${selected.item.parentName}` : 'Top-level category'}</p>
                    <p>Level {selected.item.level} · {selected.item.active ? 'Active' : 'Inactive'}</p>
                    {selected.item.slug ? <p>Slug: {selected.item.slug}</p> : null}
                    {selected.item.description ? <p className="text-slate-800">{selected.item.description}</p> : null}
                    {selected.item.descriptionAr ? <p dir="rtl" className="text-slate-800">{selected.item.descriptionAr}</p> : null}
                  </>
                ) : (
                  <>
                    {selected.loading ? <p className="text-slate-500">Loading product details…</p> : null}
                    <p className="text-2xl font-semibold text-slate-900">
                      {formatMoney(selected.item.salePrice ?? selected.item.listPrice) || 'No price'}
                    </p>
                    {selected.item.listPrice != null && selected.item.salePrice != null && selected.item.listPrice > selected.item.salePrice ? (
                      <p className="text-sm text-slate-400 line-through">{formatMoney(selected.item.listPrice)}</p>
                    ) : null}
                    <p>SKU: {selected.item.sku || '—'}</p>
                    <p>{selected.item.brand || 'No brand'}{selected.item.brandAr ? ` · ${selected.item.brandAr}` : ''}</p>
                    <p>{selected.item.inStock ? `${selected.item.stockQuantity} in stock` : 'Out of stock'}</p>
                    <p>{selected.item.published ? 'Published on Store1920' : 'Draft on Store1920'}</p>
                    {selected.item.categories?.length ? (
                      <p>Categories: {selected.item.categories.map((row) => row.name).filter(Boolean).join(', ')}</p>
                    ) : null}
                    {selected.item.shortDescription ? <p className="text-slate-800">{selected.item.shortDescription}</p> : null}
                    {selected.item.shortDescriptionAr ? <p dir="rtl" className="text-slate-800">{selected.item.shortDescriptionAr}</p> : null}
                    {selected.item.description ? <p className="text-slate-800">{selected.item.description}</p> : null}
                    {selected.item.descriptionAr ? <p dir="rtl" className="text-slate-800">{selected.item.descriptionAr}</p> : null}
                    {selected.item.specs?.length ? (
                      <ul className="space-y-1">
                        {selected.item.specs.map((line) => <li key={line}>{line}</li>)}
                      </ul>
                    ) : null}
                    {selected.item.productUrl ? (
                      <a href={selected.item.productUrl} target="_blank" rel="noreferrer" className="inline-block font-semibold text-emerald-800">
                        Open on Store1920
                      </a>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
