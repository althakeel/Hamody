'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { BRANDS_BANNER_PRODUCT_MAX, clampFeaturedColumns, clampFeaturedRows } from '@/lib/featuredProductLimit'

const LIST_LIMIT = 40

function categoryRows(categories = []) {
  const list = Array.isArray(categories) ? categories : []
  const rows = []
  const seen = new Set()

  const walk = (item, depth, parentId = '') => {
    const id = String(item?._id || item?.id || '').trim()
    if (!id || seen.has(id)) return
    seen.add(id)
    const nested = Array.isArray(item?.children) && item.children.length
      ? item.children
      : list.filter((child) => String(child?.parentId || '') === id)
    rows.push({
      id,
      name: String(item?.name || 'Category').trim() || 'Category',
      depth,
      parentId,
      hasChildren: nested.length > 0,
    })
    nested.forEach((child) => walk(child, depth + 1, id))
  }

  list
    .filter((item) => !item?.parentId)
    .forEach((item) => walk(item, 0))

  return rows
}

function productId(product) {
  return String(product?._id || product?.id || '').trim()
}

function expandCategoryIds(categories = [], selectedIds = []) {
  const childrenByParent = new Map()
  const addChild = (parentId, childId) => {
    const parent = String(parentId || '').trim()
    const child = String(childId || '').trim()
    if (!parent || !child || parent === child) return
    const list = childrenByParent.get(parent) || []
    if (!list.includes(child)) list.push(child)
    childrenByParent.set(parent, list)
  }
  const visit = (item) => {
    const id = String(item?._id || item?.id || '').trim()
    if (!id) return
    addChild(item?.parentId, id)
    ;(Array.isArray(item?.children) ? item.children : []).forEach((child) => {
      addChild(id, child?._id || child?.id)
      visit(child)
    })
  }
  ;(Array.isArray(categories) ? categories : []).forEach(visit)

  const result = new Set(selectedIds.map((id) => String(id || '').trim()).filter(Boolean))
  const stack = [...result]
  while (stack.length) {
    const current = stack.pop()
    ;(childrenByParent.get(current) || []).forEach((childId) => {
      if (result.has(childId)) return
      result.add(childId)
      stack.push(childId)
    })
  }
  return [...result].slice(0, 200)
}

function productCategoryIds(product) {
  const ids = []
  const add = (value) => {
    if (!value) return
    if (Array.isArray(value)) {
      value.forEach(add)
      return
    }
    if (typeof value === 'object') {
      add(value._id || value.id)
      return
    }
    const id = String(value).trim()
    if (id) ids.push(id)
  }
  add(product?.category)
  add(product?.categories)
  add(product?.categoryId)
  return ids
}

function visibleCategoryRows(rows, expandedIds, selectedIds) {
  const selected = new Set(selectedIds)
  const expanded = expandedIds instanceof Set ? expandedIds : new Set()
  const visible = []
  const hiddenParents = new Set()

  rows.forEach((row) => {
    if (row.depth === 0) {
      visible.push(row)
      if (row.hasChildren && !expanded.has(row.id) && !selected.has(row.id)) {
        hiddenParents.add(row.id)
      }
      return
    }
    if (hiddenParents.has(row.parentId)) {
      hiddenParents.add(row.id)
      return
    }
    visible.push(row)
    if (row.hasChildren && !expanded.has(row.id) && !selected.has(row.id)) {
      hiddenParents.add(row.id)
    }
  })

  return visible
}

export default function BrandsBannerCatalogSettings({
  categories = [],
  categoryIds = [],
  productIds = [],
  productsTitle = '',
  productsTitleAr = '',
  columns = 6,
  rows = 3,
  getToken,
  onChange,
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [details, setDetails] = useState({})
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const categoryList = useMemo(() => categoryRows(categories), [categories])
  const shownCategories = useMemo(
    () => visibleCategoryRows(categoryList, expandedIds, categoryIds),
    [categoryList, expandedIds, categoryIds],
  )
  const selectedSet = useMemo(() => new Set(productIds), [productIds])
  const categoryKey = categoryIds.join(',')
  const categoriesReady = categories.length > 0
  const columnCount = clampFeaturedColumns(columns, 6)
  const rowCount = clampFeaturedRows(rows, 3)
  const selectionVersion = useRef(0)
  const seededCategoriesRef = useRef('')
  const getTokenRef = useRef(getToken)
  const productIdsRef = useRef(productIds)
  const listCacheRef = useRef(new Map())
  const idCacheRef = useRef(new Map())
  getTokenRef.current = getToken
  productIdsRef.current = productIds

  const authHeaders = async () => {
    const token = await getTokenRef.current()
    return token ? { Authorization: `Bearer ${token}` } : null
  }

  useEffect(() => {
    let active = true
    const missing = productIds.filter((id) => id && !details[id])
    if (!missing.length) return undefined

    const loadDetails = async () => {
      try {
        const headers = await authHeaders()
        if (!headers) return
        const { data } = await axios.get('/api/store/product', {
          params: { ids: missing.join(',') },
          headers,
        })
        if (!active) return
        const next = {}
        ;(data?.products || []).forEach((product) => {
          const id = productId(product)
          if (id) next[id] = product
        })
        setDetails((current) => ({ ...current, ...next }))
      } catch {
        // Selected rows still show the saved id if the name cannot be loaded.
      }
    }

    loadDetails()
    return () => {
      active = false
    }
  }, [productIds])

  useEffect(() => {
    let active = true
    const handle = setTimeout(async () => {
      const trimmed = query.trim()
      if (trimmed.length < 2 && !categoryKey) {
        setResults([])
        setSearching(false)
        return
      }
      if (!categoriesReady && categoryKey) return
      try {
        setSearching(true)
        const scope = categoryKey ? expandCategoryIds(categories, categoryKey.split(',')) : []
        const cacheKey = `${trimmed}|${scope.join(',')}`
        const cached = listCacheRef.current.get(cacheKey)
        if (cached) {
          if (active) setResults(cached)
          return
        }
        const headers = await authHeaders()
        if (!headers) {
          if (active) setResults([])
          return
        }
        const { data } = await axios.get('/api/store/product', {
          params: {
            page: 1,
            limit: LIST_LIMIT,
            catalog: 'true',
            inStock: 'true',
            publicationStatus: 'online',
            sort: trimmed.length >= 2 ? 'relevance' : 'newest',
            search: trimmed.length >= 2 ? trimmed : undefined,
            categories: scope.length ? scope.join(',') : undefined,
          },
          headers,
        })
        const products = Array.isArray(data?.products) ? data.products : []
        listCacheRef.current.set(cacheKey, products)
        if (!active) return
        rememberProducts(products)
        setResults(products)
      } catch {
        if (active) setResults([])
      } finally {
        if (active) setSearching(false)
      }
    }, 200)

    return () => {
      active = false
      clearTimeout(handle)
    }
  }, [query, categoryKey, categories, categoriesReady])

  useEffect(() => {
    if (!categoryKey || !categoriesReady) return undefined
    if (productIds.length) {
      seededCategoriesRef.current = categoryKey
      return undefined
    }
    if (seededCategoriesRef.current === categoryKey) return undefined
    const version = selectionVersion.current
    let active = true

    const fillSelectedCategories = async () => {
      try {
        const ids = await loadCategoryProductIds(expandCategoryIds(categories, categoryKey.split(',')))
        if (!active || selectionVersion.current !== version) return
        seededCategoriesRef.current = categoryKey
        if (!ids.length) return
        onChange({ productIds: ids })
      } catch {
        if (active) toast.error('Could not load products for the selected categories')
      }
    }

    fillSelectedCategories()
    return () => {
      active = false
    }
  }, [categoryKey, productIds.length, categories, categoriesReady])

  const patch = (next) => onChange(next)

  const loadCategoryProductIds = async (ids) => {
    const scope = (Array.isArray(ids) ? ids : []).filter(Boolean)
    if (!scope.length) return []
    const cacheKey = scope.join(',')
    const cached = idCacheRef.current.get(cacheKey)
    if (cached) return cached
    const headers = await authHeaders()
    if (!headers) return []
    const { data } = await axios.get('/api/store/product', {
      params: {
        idsOnly: 'true',
        inStock: 'true',
        publicationStatus: 'online',
        categories: cacheKey,
      },
      headers,
    })
    const productIdsForScope = (Array.isArray(data?.productIds) ? data.productIds : [])
      .map((id) => String(id || '').trim())
      .filter(Boolean)
      .slice(0, BRANDS_BANNER_PRODUCT_MAX)
    idCacheRef.current.set(cacheKey, productIdsForScope)
    return productIdsForScope
  }

  const rememberProducts = (products) => {
    setDetails((current) => {
      const next = { ...current }
      products.forEach((product) => {
        const id = productId(product)
        if (id) next[id] = product
      })
      return next
    })
  }

  const toggleExpanded = (id) => {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleCategory = async (id) => {
    selectionVersion.current += 1
    const version = selectionVersion.current
    const turningOff = categoryIds.includes(id)
    const nextCategories = turningOff
      ? categoryIds.filter((item) => item !== id)
      : [...categoryIds, id].slice(0, 40)
    patch({ categoryIds: nextCategories })
    const scope = expandCategoryIds(categories, [id])
    setCategoryBusy(true)
    try {
      const matchedIds = await loadCategoryProductIds(scope)
      if (selectionVersion.current !== version) return
      const matched = new Set(matchedIds)
      Object.entries(details).forEach(([savedId, product]) => {
        if (productCategoryIds(product).some((categoryId) => scope.includes(categoryId))) {
          matched.add(savedId)
        }
      })
      const currentIds = productIdsRef.current
      if (turningOff) {
        patch({
          categoryIds: nextCategories,
          productIds: currentIds.filter((item) => !matched.has(item)),
        })
        return
      }
      const nextIds = [...currentIds]
      matchedIds.forEach((productKey) => {
        if (!productKey || nextIds.includes(productKey) || nextIds.length >= BRANDS_BANNER_PRODUCT_MAX) return
        nextIds.push(productKey)
      })
      patch({ categoryIds: nextCategories, productIds: nextIds })
    } catch {
      if (selectionVersion.current !== version) return
      toast.error('Could not load products for that category')
    } finally {
      if (selectionVersion.current === version) setCategoryBusy(false)
    }
  }

  const toggleProduct = (product) => {
    selectionVersion.current += 1
    const id = productId(product)
    if (!id) return
    setDetails((current) => ({ ...current, [id]: product }))
    if (selectedSet.has(id)) {
      patch({ productIds: productIds.filter((item) => item !== id) })
      return
    }
    if (productIds.length >= BRANDS_BANNER_PRODUCT_MAX) return
    patch({ productIds: [...productIds, id] })
  }

  const moveProduct = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= productIds.length) return
    const next = [...productIds]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    patch({ productIds: next })
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Best Picks categories and products</h3>
        <p className="mt-1 text-sm text-slate-600">
          Checking a category selects every in-stock product in that category and its subcategories. The numbered list is the order customers see in Best Picks.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Homepage grid</p>
          <p className="mt-1 text-xs text-slate-500">
            {columnCount} columns on each row. Every selected product is shown, up to {BRANDS_BANNER_PRODUCT_MAX}.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="text-xs font-medium text-slate-600">
            Columns
            <input
              type="number"
              min={2}
              max={6}
              value={columnCount}
              onChange={(event) => {
                patch({ productColumns: clampFeaturedColumns(event.target.value, 6) })
              }}
              className="mt-1 block w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Rows
            <input
              type="number"
              min={1}
              max={4}
              value={rowCount}
              onChange={(event) => {
                patch({ productRows: clampFeaturedRows(event.target.value, 3) })
              }}
              className="mt-1 block w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </label>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Best Picks title (English)</span>
          <input
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={productsTitle}
            maxLength={80}
            placeholder="Best Picks!"
            onChange={(event) => patch({ productsTitle: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Best Picks title (Arabic)</span>
          <input
            dir="rtl"
            lang="ar"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={productsTitleAr}
            maxLength={80}
            placeholder="أفضل الاختيارات"
            onChange={(event) => patch({ productsTitleAr: event.target.value })}
          />
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-sm font-semibold text-slate-900">Categories</p>
          <p className="mt-1 text-xs text-slate-500">
            {categoryIds.length} connected{categoryBusy ? ' · updating products…' : ''}
          </p>
          <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {categoryList.length === 0 ? (
              <p className="text-sm text-slate-500">Loading categories…</p>
            ) : shownCategories.map((row) => (
              <div
                key={row.id}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50"
                style={{ paddingInlineStart: 8 + row.depth * 16 }}
              >
                {row.hasChildren ? (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(row.id)}
                    className="flex h-5 w-5 items-center justify-center text-xs text-slate-500"
                    aria-label={expandedIds.has(row.id) || categoryIds.includes(row.id) ? 'Hide subcategories' : 'Show subcategories'}
                  >
                    {expandedIds.has(row.id) || categoryIds.includes(row.id) ? '▾' : '▸'}
                  </button>
                ) : (
                  <span className="inline-block h-5 w-5" />
                )}
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={categoryIds.includes(row.id)}
                    onChange={() => toggleCategory(row.id)}
                    className="h-4 w-4"
                  />
                  <span className="truncate text-sm text-slate-800">{row.name}</span>
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900">Products on the homepage</p>
            <span className="text-xs text-slate-500">{productIds.length} selected</span>
          </div>
          <input
            className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={query}
            placeholder="Search name or SKU"
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {searching ? (
              <p className="text-sm text-slate-500">Loading products…</p>
            ) : results.length === 0 ? (
              <p className="text-sm text-slate-500">Choose a category or search to list products.</p>
            ) : results.map((product) => {
              const id = productId(product)
              const checked = selectedSet.has(id)
              return (
                <label key={id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && productIds.length >= BRANDS_BANNER_PRODUCT_MAX}
                    onChange={() => toggleProduct(product)}
                    className="h-4 w-4"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{product.name || 'Product'}</span>
                </label>
              )
            })}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900">Homepage order</p>
          <button
            type="button"
            onClick={() => {
              selectionVersion.current += 1
              seededCategoriesRef.current = categoryKey
              patch({ productIds: [] })
            }}
            disabled={!productIds.length}
            className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Remove all
          </button>
        </div>
        {productIds.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No products selected yet.</p>
        ) : (
          <ol className="mt-2 max-h-80 space-y-2 overflow-y-auto">
            {productIds.map((id, index) => (
              <li key={id} className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-800">
                  {details[id]?.name || 'Saved product'}
                </span>
                <button type="button" onClick={() => moveProduct(index, -1)} className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700">Up</button>
                <button type="button" onClick={() => moveProduct(index, 1)} className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700">Down</button>
                <button
                  type="button"
                  onClick={() => patch({ productIds: productIds.filter((item) => item !== id) })}
                  className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700"
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
