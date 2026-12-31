'use client'

import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Check, Package, Search } from 'lucide-react'
import { getProductThumbnailUrl, normalizeProductImages } from '@/lib/productMedia'
import { PLACEHOLDER_IMAGE } from '@/lib/mediaUrls'
import { HOME_PROMO_CARD_PRODUCT_MAX } from '@/lib/homePromoCardsSettings'

const SOURCE_OPTIONS = [
  { id: 'manual', label: 'Manual', hint: 'Pick products yourself' },
  { id: 'category', label: 'Category', hint: 'Pull from categories' },
  { id: 'brand', label: 'Brands', hint: 'Pull from brands' },
  { id: 'latest', label: 'Latest', hint: 'Newest catalog items' },
]

function productId(product) {
  return String(product?._id || product?.id || '').trim()
}

function flattenCategories(items = []) {
  const byId = new Map()
  const walk = (list) => {
    for (const item of Array.isArray(list) ? list : []) {
      const id = String(item?._id || item?.id || '').trim()
      if (!id || byId.has(id)) {
        if (Array.isArray(item?.children)) walk(item.children)
        continue
      }
      byId.set(id, {
        id,
        name: String(item?.name || '').trim() || 'Category',
        parentId: String(item?.parentId || '').trim(),
      })
      if (Array.isArray(item?.children)) walk(item.children)
    }
  }
  walk(items)
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name))
}

function expandCategoryIds(categories, selectedIds) {
  const childrenByParent = new Map()
  for (const category of categories) {
    if (!category.parentId) continue
    const list = childrenByParent.get(category.parentId) || []
    list.push(category.id)
    childrenByParent.set(category.parentId, list)
  }
  const result = new Set(selectedIds)
  const stack = [...selectedIds]
  while (stack.length) {
    const current = stack.pop()
    for (const childId of childrenByParent.get(current) || []) {
      if (result.has(childId)) continue
      result.add(childId)
      stack.push(childId)
    }
  }
  return [...result]
}

function ProductThumb({ product, size = 72 }) {
  const images = [
    ...normalizeProductImages(product?.images),
    ...normalizeProductImages(product?.externalImages),
  ]
  const src = getProductThumbnailUrl({ ...product, images }, { fallback: PLACEHOLDER_IMAGE })
  return (
    <img
      src={src || PLACEHOLDER_IMAGE}
      alt=""
      className="rounded-xl bg-slate-100 object-contain"
      style={{ width: size, height: size }}
    />
  )
}

export default function ExploreMoreCardMerchandising({
  card,
  categories = [],
  brands = [],
  getToken,
  onChange,
}) {
  const sourceMode = card.sourceMode || 'manual'
  const selectedIds = useMemo(() => (Array.isArray(card.productIds) ? card.productIds : []), [card.productIds])
  const selectedCategoryIds = useMemo(() => (Array.isArray(card.categoryIds) ? card.categoryIds : []), [card.categoryIds])
  const selectedBrands = useMemo(() => (Array.isArray(card.brands) ? card.brands : []), [card.brands])
  const excludedIds = useMemo(() => (Array.isArray(card.excludedProductIds) ? card.excludedProductIds : []), [card.excludedProductIds])
  const flatCategories = useMemo(() => flattenCategories(categories), [categories])
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [products, setProducts] = useState([])
  const [selectedDetails, setSelectedDetails] = useState([])
  const [loading, setLoading] = useState(false)
  const [pickerView, setPickerView] = useState('catalog')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [dragId, setDragId] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  const categoryQuery = sourceMode === 'category'
    ? expandCategoryIds(flatCategories, selectedCategoryIds).join(',')
    : ''
  const brandQuery = sourceMode === 'brand' ? selectedBrands.join(',') : ''

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (sourceMode === 'category' && !selectedCategoryIds.length) {
        setProducts([])
        setTotal(0)
        return
      }
      if (sourceMode === 'brand' && !selectedBrands.length) {
        setProducts([])
        setTotal(0)
        return
      }
      try {
        setLoading(true)
        const token = await getToken()
        const { data } = await axios.get('/api/store/product', {
          params: {
            page,
            limit: 24,
            search: sourceMode === 'manual' ? debouncedSearch || undefined : undefined,
            sort: sourceMode === 'latest' ? 'newest' : 'name',
            categories: categoryQuery || undefined,
            brands: brandQuery || undefined,
          },
          headers: { Authorization: `Bearer ${token}` },
        })
        if (cancelled) return
        setProducts(Array.isArray(data?.products) ? data.products : [])
        setTotal(Number(data?.pagination?.total || 0))
      } catch {
        if (!cancelled) {
          setProducts([])
          setTotal(0)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [brandQuery, categoryQuery, debouncedSearch, getToken, page, selectedBrands.length, selectedCategoryIds.length, sourceMode])

  useEffect(() => {
    let cancelled = false
    const loadSelected = async () => {
      if (!selectedIds.length) {
        setSelectedDetails([])
        return
      }
      try {
        const token = await getToken()
        const loaded = []
        for (let index = 0; index < selectedIds.length; index += 80) {
          const chunk = selectedIds.slice(index, index + 80)
          const { data } = await axios.get('/api/store/product', {
            params: { ids: chunk.join(',') },
            headers: { Authorization: `Bearer ${token}` },
          })
          loaded.push(...(Array.isArray(data?.products) ? data.products : []))
        }
        if (cancelled) return
        const byId = new Map(loaded.map((product) => [productId(product), product]))
        setSelectedDetails(selectedIds.map((id) => byId.get(id)).filter(Boolean))
      } catch {
        if (!cancelled) setSelectedDetails([])
      }
    }
    void loadSelected()
    return () => {
      cancelled = true
    }
  }, [getToken, selectedIds])

  const patch = (next) => onChange?.(next)

  const setSourceMode = (mode) => {
    patch({ sourceMode: mode })
    setPage(1)
    setPickerView('catalog')
  }

  const toggleManualProduct = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id].slice(0, HOME_PROMO_CARD_PRODUCT_MAX)
    patch({ productIds: next, sourceMode: 'manual' })
  }

  const toggleExcluded = (id) => {
    const next = excludedIds.includes(id)
      ? excludedIds.filter((item) => item !== id)
      : [...excludedIds, id]
    patch({ excludedProductIds: next })
  }

  const applySourceProducts = async () => {
    try {
      const token = await getToken()
      let ids = []
      if (sourceMode === 'latest') {
        const { data } = await axios.get('/api/store/product', {
          params: { manage: 'true', page: 1, limit: HOME_PROMO_CARD_PRODUCT_MAX, sort: 'newest' },
          headers: { Authorization: `Bearer ${token}` },
        })
        ids = (data?.products || []).map(productId).filter(Boolean)
      } else {
        const { data } = await axios.get('/api/store/product', {
          params: {
            idsOnly: 'true',
            categories: categoryQuery || undefined,
            brands: brandQuery || undefined,
          },
          headers: { Authorization: `Bearer ${token}` },
        })
        ids = Array.isArray(data?.productIds) ? data.productIds : []
      }
      const excluded = new Set(excludedIds)
      patch({
        productIds: ids.filter((id) => !excluded.has(id)).slice(0, HOME_PROMO_CARD_PRODUCT_MAX),
      })
    } catch {
      // Keep the current selection if the source refresh fails.
    }
  }

  useEffect(() => {
    if (sourceMode === 'manual') return
    if (sourceMode === 'category' && !selectedCategoryIds.length) {
      patch({ productIds: [] })
      return
    }
    if (sourceMode === 'brand' && !selectedBrands.length) {
      patch({ productIds: [] })
      return
    }
    void applySourceProducts()
    // Refresh the merchandised list when the source filters change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceMode, categoryQuery, brandQuery, excludedIds.join(',')])

  const moveSelected = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return
    const next = [...selectedIds]
    const fromIndex = next.indexOf(fromId)
    const toIndex = next.indexOf(toId)
    if (fromIndex < 0 || toIndex < 0) return
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    patch({ productIds: next, sourceMode: 'manual' })
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div>
        <p className="text-sm font-semibold text-slate-900">Merchandise this card</p>
        <p className="mt-1 text-xs text-slate-500">
          Choose products, categories, or brands. Saved products fill the card destination page and the matching homepage row.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-4">
        {SOURCE_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setSourceMode(option.id)}
            className={`rounded-xl border px-3 py-2 text-left ${
              sourceMode === option.id
                ? 'border-slate-900 bg-white shadow-sm'
                : 'border-slate-200 bg-white/70 hover:border-slate-300'
            }`}
          >
            <span className="block text-sm font-semibold text-slate-900">{option.label}</span>
            <span className="mt-0.5 block text-[11px] text-slate-500">{option.hint}</span>
          </button>
        ))}
      </div>

      {sourceMode === 'category' ? (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
          {flatCategories.map((category) => {
            const checked = selectedCategoryIds.includes(category.id)
            return (
              <label key={category.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const next = checked
                      ? selectedCategoryIds.filter((id) => id !== category.id)
                      : [...selectedCategoryIds, category.id]
                    patch({ categoryIds: next })
                    setPage(1)
                  }}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="text-sm text-slate-700">{category.name}</span>
              </label>
            )
          })}
        </div>
      ) : null}

      {sourceMode === 'brand' ? (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
          {brands.map((brand) => {
            const checked = selectedBrands.includes(brand)
            return (
              <label key={brand} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const next = checked
                      ? selectedBrands.filter((item) => item !== brand)
                      : [...selectedBrands, brand]
                    patch({ brands: next })
                    setPage(1)
                  }}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span className="text-sm text-slate-700">{brand}</span>
              </label>
            )
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {selectedIds.length} selected · {total} in this source
        </p>
        <div className="flex overflow-hidden rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setPickerView('catalog')}
            className={`px-3 py-1.5 text-xs font-medium ${pickerView === 'catalog' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => setPickerView('selected')}
            disabled={!selectedIds.length}
            className={`px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${pickerView === 'selected' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}
          >
            Selected{selectedIds.length ? ` (${selectedIds.length})` : ''}
          </button>
        </div>
      </div>

      {pickerView === 'catalog' && sourceMode === 'manual' ? (
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search name or SKU..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-slate-400"
          />
        </div>
      ) : null}

      {pickerView === 'selected' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {selectedDetails.map((product, index) => {
            const id = productId(product)
            return (
              <div
                key={id}
                draggable
                onDragStart={() => setDragId(id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  moveSelected(dragId, id)
                  setDragId('')
                }}
                className="rounded-2xl border border-slate-200 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-900 px-1.5 text-[11px] font-semibold text-white">
                    {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => (sourceMode === 'manual' ? toggleManualProduct(id) : toggleExcluded(id))}
                    className="text-xs font-semibold text-red-600"
                  >
                    Remove
                  </button>
                </div>
                <div className="flex justify-center">
                  <ProductThumb product={product} size={96} />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-800">{product.name}</p>
              </div>
            )
          })}
        </div>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-slate-400">Loading products…</p>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <Package size={28} className="text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">
            {sourceMode === 'category'
              ? 'Check a category to load its products.'
              : sourceMode === 'brand'
                ? 'Check a brand to load its products.'
                : 'No products found.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => {
            const id = productId(product)
            const selected = selectedIds.includes(id)
            const excluded = excludedIds.includes(id)
            return (
              <button
                key={id}
                type="button"
                onClick={() => (sourceMode === 'manual' ? toggleManualProduct(id) : toggleExcluded(id))}
                className={`rounded-2xl border p-3 text-left ${
                  selected && !excluded
                    ? 'border-emerald-400 bg-emerald-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="mb-2 flex justify-end">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                    selected && !excluded ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 text-transparent'
                  }`}>
                    <Check size={12} />
                  </span>
                </div>
                <div className="flex justify-center">
                  <ProductThumb product={product} size={80} />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-800">{product.name}</p>
                {product.sku ? <p className="mt-1 truncate text-[10px] text-slate-400">{product.sku}</p> : null}
              </button>
            )
          })}
        </div>
      )}

      {pickerView === 'catalog' && total > 24 ? (
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-slate-500">Page {page}</span>
          <button
            type="button"
            disabled={page * 24 >= total}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  )
}
