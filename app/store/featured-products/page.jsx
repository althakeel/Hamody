'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { FEATURED_PRODUCT_SAVE_MAX, clampFeaturedColumns, clampFeaturedRows, featuredVisibleCount } from '@/lib/featuredProductLimit'
import { useAuth } from '@/lib/useAuth'
import axios from 'axios'
import { toast } from 'react-hot-toast'
import Image from 'next/image'
import PageSkeleton from '@/components/PageSkeleton'
import { getProductThumbnailUrl, normalizeProductImages } from '@/lib/productMedia'
import { PLACEHOLDER_IMAGE } from '@/lib/mediaUrls'
import {
    Save,
    Loader,
    Package,
    Search,
    BadgeCheck,
    FolderTree,
    Sparkles,
    Clock,
    Check,
    Eye,
    Languages,
    GripVertical,
    ChevronsUp,
    ChevronLeft,
    ChevronRight,
    X,
} from 'lucide-react'

const SOURCE_OPTIONS = [
    { id: 'manual', label: 'Manual', icon: Package, description: 'Pick products yourself' },
    { id: 'category', label: 'Category', icon: FolderTree, description: 'Pull from categories' },
    { id: 'brand', label: 'Brands', icon: BadgeCheck, description: 'Pull from brands' },
    { id: 'latest', label: 'Latest', icon: Clock, description: 'Newest catalog items' },
]

const PRODUCTS_PER_PAGE = 24
const PREVIEW_DEBOUNCE_MS = 450

function normalizeProductId(productId) {
    return String(productId?._id || productId || '')
}

function flattenCategories(items = []) {
    const byId = new Map()
    for (const item of Array.isArray(items) ? items : []) {
        const id = String(item?._id || item?.id || '').trim()
        if (!id || byId.has(id)) continue
        byId.set(id, {
            id,
            name: String(item?.name || '').trim(),
            parentId: String(item?.parentId || '').trim(),
        })
    }

    const childrenByParent = new Map()
    for (const category of byId.values()) {
        const parentId = byId.has(category.parentId) ? category.parentId : ''
        const list = childrenByParent.get(parentId) || []
        list.push(category)
        childrenByParent.set(parentId, list)
    }

    const ordered = []
    const seen = new Set()
    const walk = (parentId, depth) => {
        for (const category of childrenByParent.get(parentId) || []) {
            if (seen.has(category.id)) continue
            seen.add(category.id)
            ordered.push({
                id: category.id,
                name: category.name,
                depth,
                parentId,
            })
            walk(category.id, depth + 1)
        }
    }

    walk('', 0)
    for (const category of byId.values()) {
        if (seen.has(category.id)) continue
        seen.add(category.id)
        ordered.push({ id: category.id, name: category.name, depth: 0, parentId: '' })
        walk(category.id, 1)
    }
    return ordered
}

function expandSelectedCategories(flatCategories = [], selectedIds = []) {
    const childrenByParent = new Map()
    for (const category of flatCategories) {
        if (!category.parentId) continue
        const list = childrenByParent.get(category.parentId) || []
        list.push(category.id)
        childrenByParent.set(category.parentId, list)
    }

    const result = new Set(selectedIds.map((id) => String(id || '')).filter(Boolean))
    const stack = [...result]
    while (stack.length) {
        const id = stack.pop()
        for (const childId of childrenByParent.get(id) || []) {
            if (!result.has(childId)) {
                result.add(childId)
                stack.push(childId)
            }
        }
    }
    return [...result]
}

function buildPreviewFromSelection(selectedIds, productPool = []) {
    const poolMap = new Map(productPool.map((product) => [normalizeProductId(product), product]))
    return selectedIds
        .map((id) => poolMap.get(normalizeProductId(id)))
        .filter(Boolean)
}

function moveIdInList(ids, fromId, toId) {
    const next = [...ids]
    const fromIndex = next.indexOf(fromId)
    const toIndex = next.indexOf(toId)
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return ids
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    return next
}

async function fetchStoreProductsByIds(ids, getToken) {
    const normalized = [...new Set((ids || []).map(normalizeProductId).filter(Boolean))]
    if (!normalized.length) return []

    const token = await getToken()
    const loaded = []
    for (let index = 0; index < normalized.length; index += 80) {
        const chunk = normalized.slice(index, index + 80)
        const { data } = await axios.post(
            '/api/store/product/by-ids',
            { ids: chunk },
            { headers: { Authorization: `Bearer ${token}` } },
        )
        loaded.push(...(Array.isArray(data?.products) ? data.products : []))
    }
    return loaded
}

function ProductThumb({ product, size = 72 }) {
    const [failed, setFailed] = useState(false)
    const mergedImages = [
        ...normalizeProductImages(product?.images),
        ...normalizeProductImages(product?.externalImages),
    ]
    const imageSrc = getProductThumbnailUrl(
        { ...product, images: mergedImages },
        { fallback: PLACEHOLDER_IMAGE }
    )
    const showImage = imageSrc && imageSrc !== PLACEHOLDER_IMAGE && !failed

    if (!showImage) {
        return (
            <div
                className="flex shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-300"
                style={{ width: size, height: size }}
            >
                <Package size={Math.max(18, Math.round(size * 0.34))} />
            </div>
        )
    }

    return (
        <div
            className="relative shrink-0 overflow-hidden rounded-xl bg-slate-100"
            style={{ width: size, height: size }}
        >
            <Image
                src={imageSrc}
                alt={product?.name || 'Product'}
                fill
                draggable={false}
                className="object-cover"
                onError={() => setFailed(true)}
            />
        </div>
    )
}

export default function FeaturedProducts() {
    const { getToken } = useAuth()
    const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || 'AED'
    const [products, setProducts] = useState([])
    const [previewProducts, setPreviewProducts] = useState([])
    const [categories, setCategories] = useState([])
    const [brands, setBrands] = useState([])
    const [selectedProducts, setSelectedProducts] = useState([])
    const [sourceMode, setSourceMode] = useState('manual')
    const [selectedCategoryIds, setSelectedCategoryIds] = useState([])
    const [selectedBrands, setSelectedBrands] = useState([])
    const [excludedProductIds, setExcludedProductIds] = useState([])
    const [removalSelection, setRemovalSelection] = useState([])
    const [columns, setColumns] = useState(5)
    const [rows, setRows] = useState(2)
    const [brandSearch, setBrandSearch] = useState('')
    const [sectionTitle, setSectionTitle] = useState('Craziest sale of the year!')
    const [sectionDescription, setSectionDescription] = useState("Grab the best deals before they're gone!")
    const [sectionTitleAr, setSectionTitleAr] = useState('')
    const [sectionDescriptionAr, setSectionDescriptionAr] = useState('')
    const [translatingCopy, setTranslatingCopy] = useState(false)
    const [loading, setLoading] = useState(true)
    const [productsLoading, setProductsLoading] = useState(false)
    const [selectingAll, setSelectingAll] = useState(false)
    const [saving, setSaving] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [sortBy, setSortBy] = useState('name')
    const [pickerView, setPickerView] = useState('catalog')
    const [dragProductId, setDragProductId] = useState('')
    const dragProductIdRef = useRef('')
    const htmlDragIdRef = useRef('')
    const dragListenersRef = useRef(null)
    const [dragOverId, setDragOverId] = useState('')
    const [dragPoint, setDragPoint] = useState({ x: 0, y: 0 })
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
    const [selectedProductDetails, setSelectedProductDetails] = useState([])
    const [selectedDetailsLoading, setSelectedDetailsLoading] = useState(false)
    const [pagination, setPagination] = useState({ page: 1, limit: PRODUCTS_PER_PAGE, total: 0, totalPages: 1 })
    const searchDebounceRef = useRef(null)
    const previewDebounceRef = useRef(null)
    const productsAbortRef = useRef(null)
    const previewCacheRef = useRef(new Map())
    const skipNextProductsFetchRef = useRef(false)

    const cachePreviewProducts = useCallback((items = []) => {
        for (const product of items) {
            previewCacheRef.current.set(normalizeProductId(product), product)
        }
    }, [])

    const fetchPreviewProducts = useCallback(async (productIds = [], productPool = []) => {
        const ids = productIds.map(normalizeProductId).filter(Boolean)
        if (!ids.length) {
            setPreviewProducts([])
            return
        }

        cachePreviewProducts(productPool)

        const localPreview = ids
            .map((id) => previewCacheRef.current.get(id))
            .filter(Boolean)

        if (localPreview.length === ids.length) {
            setPreviewProducts(localPreview)
            return
        }

        const missingIds = ids.filter((id) => !previewCacheRef.current.has(id))
        if (!missingIds.length) {
            setPreviewProducts(localPreview)
            return
        }

        try {
            cachePreviewProducts(await fetchStoreProductsByIds(missingIds, getToken))
            setPreviewProducts(ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean))
        } catch {
            setPreviewProducts(buildPreviewFromSelection(ids, productPool))
        }
    }, [cachePreviewProducts, getToken])

    const fetchProductsPage = useCallback(async ({
        page = 1,
        search = '',
        sort = 'name',
        categories = '',
        brands: brandFilter = '',
        silent = false,
    } = {}) => {
        productsAbortRef.current?.abort()
        const controller = new AbortController()
        productsAbortRef.current = controller

        try {
            if (!silent) setProductsLoading(true)
            const token = await getToken()
            const { data } = await axios.get('/api/store/product', {
                params: {
                    page,
                    limit: PRODUCTS_PER_PAGE,
                    search: search || undefined,
                    sort,
                    categories: categories || undefined,
                    brands: brandFilter || undefined,
                },
                headers: { Authorization: `Bearer ${token}` },
                signal: controller.signal,
            })

            if (controller.signal.aborted) return

            const nextProducts = data.products || []
            setProducts(nextProducts)
            cachePreviewProducts(nextProducts)
            setPagination(data.pagination || {
                page: 1,
                limit: PRODUCTS_PER_PAGE,
                total: nextProducts.length,
                totalPages: 1,
            })
        } catch (error) {
            if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') return
            toast.error('Failed to load products')
            console.error(error)
        } finally {
            if (!controller.signal.aborted) {
                setProductsLoading(false)
            }
        }
    }, [cachePreviewProducts, getToken])

    const fetchInitialData = async () => {
        try {
            setLoading(true)
            const token = await getToken()

            const [savedResponse, categoriesResponse, brandsResponse, productsResponse] = await Promise.all([
                axios.get('/api/store/featured-products', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                axios.get('/api/store/categories'),
                axios.get('/api/store/brands', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                axios.get('/api/store/product', {
                    params: { page: 1, limit: PRODUCTS_PER_PAGE, sort: sortBy },
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ])

            const savedData = savedResponse.data || {}
            const initialSelected = (savedData.productIds || []).map(normalizeProductId)

            setCategories(flattenCategories(categoriesResponse.data?.categories || []))
            setBrands(
                (brandsResponse.data?.brands || [])
                    .map((brand) => String(brand?.name || brand || '').trim())
                    .filter(Boolean)
            )
            setSelectedProducts(initialSelected.slice(0, FEATURED_PRODUCT_SAVE_MAX))
            setSourceMode(savedData.sourceMode === 'tag' ? 'brand' : (savedData.sourceMode || 'manual'))
            setSelectedCategoryIds(savedData.categoryIds || [])
            setSelectedBrands(Array.isArray(savedData.brands) ? savedData.brands.map((brand) => String(brand || '').trim()).filter(Boolean) : [])
            setExcludedProductIds((savedData.excludedProductIds || []).map(normalizeProductId).filter(Boolean))
            setColumns(clampFeaturedColumns(savedData.columns))
            setRows(clampFeaturedRows(savedData.rows))
            if (savedData.sectionTitle) setSectionTitle(savedData.sectionTitle)
            if (savedData.sectionDescription) setSectionDescription(savedData.sectionDescription)
            setSectionTitleAr(savedData.sectionTitleAr || '')
            setSectionDescriptionAr(savedData.sectionDescriptionAr || '')

            const initialProducts = productsResponse.data?.products || []
            setProducts(initialProducts)
            cachePreviewProducts(initialProducts)
            setPreviewProducts(buildPreviewFromSelection(initialSelected, initialProducts))
            setPagination(productsResponse.data?.pagination || {
                page: 1,
                limit: PRODUCTS_PER_PAGE,
                total: initialProducts.length,
                totalPages: 1,
            })
            skipNextProductsFetchRef.current = true
        } catch (error) {
            toast.error('Failed to load featured products')
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchInitialData()
    }, [])

    useEffect(() => {
        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
        searchDebounceRef.current = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim())
            setPagination((current) => ({ ...current, page: 1 }))
        }, 300)
        return () => {
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
        }
    }, [searchQuery])

    const categoryQuery = useMemo(() => {
        if (sourceMode !== 'category') return ''
        return expandSelectedCategories(categories, selectedCategoryIds).join(',')
    }, [categories, selectedCategoryIds, sourceMode])

    const brandQuery = useMemo(() => {
        if (sourceMode !== 'brand' && sourceMode !== 'category') return ''
        return selectedBrands.join(',')
    }, [selectedBrands, sourceMode])

    const sourceFilterKey = `${sourceMode}|${categoryQuery}|${brandQuery}|${sourceMode === 'manual' ? debouncedSearch : ''}|${sourceMode === 'latest' ? 'newest' : sortBy}`
    const sourceFilterKeyRef = useRef(sourceFilterKey)

    useEffect(() => {
        if (loading) return
        if (sourceMode === 'manual' && skipNextProductsFetchRef.current) {
            skipNextProductsFetchRef.current = false
            return
        }
        if (sourceFilterKeyRef.current !== sourceFilterKey) {
            sourceFilterKeyRef.current = sourceFilterKey
            if (pagination.page !== 1) {
                setPagination((current) => ({ ...current, page: 1 }))
                return
            }
        }
        if (sourceMode === 'category' && !categoryQuery) {
            setProducts([])
            setPagination((current) => ({ ...current, total: 0, totalPages: 1 }))
            return
        }
        if (sourceMode === 'brand' && !brandQuery) {
            setProducts([])
            setPagination((current) => ({ ...current, total: 0, totalPages: 1 }))
            return
        }
        fetchProductsPage({
            page: pagination.page,
            search: sourceMode === 'manual' ? debouncedSearch : '',
            sort: sourceMode === 'latest' ? 'newest' : sortBy,
            categories: categoryQuery,
            brands: brandQuery,
            silent: pagination.page > 1,
        })
    }, [loading, sourceMode, pagination.page, debouncedSearch, sortBy, categoryQuery, brandQuery, sourceFilterKey, fetchProductsPage])

    useEffect(() => {
        if (sourceMode !== 'manual') return

        const localPreview = buildPreviewFromSelection(selectedProducts, [
            ...products,
            ...Array.from(previewCacheRef.current.values()),
        ])
        if (localPreview.length) {
            setPreviewProducts(localPreview)
        }

        if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current)
        previewDebounceRef.current = setTimeout(() => {
            fetchPreviewProducts(selectedProducts, products)
        }, PREVIEW_DEBOUNCE_MS)

        return () => {
            if (previewDebounceRef.current) clearTimeout(previewDebounceRef.current)
        }
    }, [selectedProducts, sourceMode, products, fetchPreviewProducts])

    useEffect(() => {
        if (sourceMode !== 'manual') return

        const ids = selectedProducts.map(normalizeProductId).filter(Boolean)
        if (!ids.length) return

        cachePreviewProducts(products)
        const fromCache = ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean)
        if (fromCache.length) setSelectedProductDetails(fromCache)

        const missingIds = ids.filter((id) => !previewCacheRef.current.has(id))
        if (!missingIds.length) {
            setSelectedProductDetails(ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean))
            return
        }

        let cancelled = false
        setSelectedDetailsLoading(fromCache.length === 0)
        fetchStoreProductsByIds(missingIds, getToken)
            .then((loaded) => {
                if (cancelled) return
                cachePreviewProducts(loaded)
                setSelectedProductDetails(ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean))
            })
            .catch(() => {
                if (!cancelled) toast.error('Failed to load selected product images')
            })
            .finally(() => {
                if (!cancelled) setSelectedDetailsLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [cachePreviewProducts, getToken, products, selectedProducts, sourceMode])

    const toggleProduct = (productId) => {
        const id = normalizeProductId(productId)
        const product = products.find((item) => normalizeProductId(item) === id)
        if (product) {
            previewCacheRef.current.set(id, product)
        }
        setSelectedProducts((prev) => {
            if (prev.includes(id)) return prev.filter((existingId) => existingId !== id)
            if (prev.length >= FEATURED_PRODUCT_SAVE_MAX) {
                toast.error(`You can feature up to ${FEATURED_PRODUCT_SAVE_MAX} products`)
                return prev
            }
            return [...prev, id]
        })
    }

    const addProductIds = (ids) => {
        setSelectedProducts((prev) => {
            const next = [...prev]
            let reachedMax = false
            for (const rawId of ids) {
                const id = normalizeProductId(rawId)
                if (!id || next.includes(id)) continue
                if (next.length >= FEATURED_PRODUCT_SAVE_MAX) {
                    reachedMax = true
                    break
                }
                next.push(id)
            }
            if (reachedMax) {
                toast.error(`You can feature up to ${FEATURED_PRODUCT_SAVE_MAX} products`)
            }
            return next
        })
    }

    const selectCurrentPage = () => {
        addProductIds(products.map((product) => normalizeProductId(product)))
    }

    const selectAllProducts = async () => {
        try {
            setSelectingAll(true)
            const token = await getToken()
            const { data } = await axios.get('/api/store/product', {
                params: {
                    idsOnly: 'true',
                    search: debouncedSearch || undefined,
                },
                headers: { Authorization: `Bearer ${token}` },
            })
            const incoming = data.productIds || []
            setSelectedProducts((prev) => {
                const next = [...prev]
                for (const rawId of incoming) {
                    const id = normalizeProductId(rawId)
                    if (!id || next.includes(id)) continue
                    if (next.length >= FEATURED_PRODUCT_SAVE_MAX) break
                    next.push(id)
                }
                return next
            })
            toast.success(`Selected ${Math.min(incoming.length, FEATURED_PRODUCT_SAVE_MAX)} product(s)`)
        } catch {
            toast.error('Failed to select all products')
        } finally {
            setSelectingAll(false)
        }
    }

    const toggleCategory = (categoryId) => {
        setSelectedCategoryIds((prev) => (
            prev.includes(categoryId)
                ? prev.filter((id) => id !== categoryId)
                : [...prev, categoryId]
        ))
    }

    const toggleBrand = (brandName) => {
        const name = String(brandName || '').trim()
        if (!name) return
        setSelectedBrands((prev) => (
            prev.some((item) => item.toLowerCase() === name.toLowerCase())
                ? prev.filter((item) => item.toLowerCase() !== name.toLowerCase())
                : [...prev, name]
        ))
    }

    const visibleBrands = useMemo(() => {
        const query = brandSearch.trim().toLowerCase()
        if (!query) return brands
        return brands.filter((brand) => brand.toLowerCase().includes(query))
    }, [brands, brandSearch])

    const translateCopyToArabic = async () => {
        const englishTitle = String(sectionTitle || '').trim()
        const englishSubtitle = String(sectionDescription || '').trim()
        if (!englishTitle && !englishSubtitle) {
            toast.error('Enter an English title or subtitle first')
            return
        }
        try {
            setTranslatingCopy(true)
            const token = await getToken()
            const translateText = async (text) => {
                if (!text) return ''
                const { data } = await axios.post(
                    '/api/store/categories/translate-arabic',
                    { text },
                    { headers: { Authorization: `Bearer ${token}` } },
                )
                return String(data?.descriptionAr || '').trim()
            }
            const [titleAr, subtitleAr] = await Promise.all([
                translateText(englishTitle),
                translateText(englishSubtitle),
            ])
            if (!titleAr && !subtitleAr) {
                toast.error('Could not translate to Arabic')
                return
            }
            if (titleAr) setSectionTitleAr(titleAr)
            if (subtitleAr) setSectionDescriptionAr(subtitleAr)
            toast.success('Arabic title and subtitle updated')
        } catch (error) {
            toast.error(error?.response?.data?.error || 'Failed to translate to Arabic')
        } finally {
            setTranslatingCopy(false)
        }
    }

    const moveSelectedProduct = (fromId, toId) => {
        const from = normalizeProductId(fromId)
        const to = normalizeProductId(toId)
        if (!from || !to || from === to) return
        setSelectedProducts((prev) => {
            const next = moveIdInList(prev, from, to)
            if (next === prev) return prev
            return next
        })
    }

    const updateArrangeDrag = (event) => {
        const draggingId = dragProductIdRef.current
        if (!draggingId) return
        event.preventDefault()
        setDragPoint({ x: event.clientX, y: event.clientY })
        const under = document.elementFromPoint(event.clientX, event.clientY)
        const overId = under?.closest?.('[data-arrange-id]')?.getAttribute('data-arrange-id')
        if (overId) {
            setDragOverId(overId)
            moveSelectedProduct(draggingId, overId)
        }
    }

    const endArrangeDrag = () => {
        const listeners = dragListenersRef.current
        if (listeners) {
            window.removeEventListener('pointermove', listeners.onMove, { passive: false })
            window.removeEventListener('pointerup', listeners.onUp)
            window.removeEventListener('mousemove', listeners.onMove, { passive: false })
            window.removeEventListener('mouseup', listeners.onUp)
            dragListenersRef.current = null
        }
        htmlDragIdRef.current = ''
        if (!dragProductIdRef.current) {
            setDragOverId('')
            return
        }
        dragProductIdRef.current = ''
        setDragProductId('')
        setDragOverId('')
    }

    const startHtmlDrag = (event, id) => {
        if (event.target.closest('button')) {
            event.preventDefault()
            return
        }
        htmlDragIdRef.current = id
        dragProductIdRef.current = id
        setDragProductId(id)
        setDragOverId(id)
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', id)
    }

    const updateHtmlDrag = (event, id) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        const draggingId = htmlDragIdRef.current || dragProductIdRef.current
        if (!draggingId) return
        setDragOverId(id)
        if (draggingId !== id) moveSelectedProduct(draggingId, id)
    }

    const startArrangeDrag = (event, id) => {
        if (event.button != null && event.button !== 0) return
        if (event.target.closest('button')) return
        const card = event.currentTarget
        const rect = card.getBoundingClientRect()
        setDragOffset({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
        })
        dragProductIdRef.current = id
        setDragProductId(id)
        setDragPoint({ x: event.clientX, y: event.clientY })
        if (typeof event.pointerId === 'number') {
            try {
                card.setPointerCapture?.(event.pointerId)
            } catch {
                // Pointer capture is optional when the browser has no active pointer.
            }
        }
        if (!dragListenersRef.current) {
            const onMove = (moveEvent) => updateArrangeDrag(moveEvent)
            const onUp = () => endArrangeDrag()
            dragListenersRef.current = { onMove, onUp }
            window.addEventListener('pointermove', onMove, { passive: false })
            window.addEventListener('pointerup', onUp)
            window.addEventListener('mousemove', onMove, { passive: false })
            window.addEventListener('mouseup', onUp)
        }
    }

    const moveSelectedToTop = (productId) => {
        const id = normalizeProductId(productId)
        if (!id) return
        setSelectedProducts((prev) => {
            if (!prev.includes(id) || prev[0] === id) return prev
            return [id, ...prev.filter((existingId) => existingId !== id)]
        })
    }

    const moveSelectedBy = (productId, delta) => {
        const id = normalizeProductId(productId)
        if (!id || !delta) return
        setSelectedProducts((prev) => {
            const index = prev.indexOf(id)
            const nextIndex = index + delta
            if (index < 0 || nextIndex < 0 || nextIndex >= prev.length) return prev
            const next = [...prev]
            const [moved] = next.splice(index, 1)
            next.splice(nextIndex, 0, moved)
            return next
        })
    }

    const removeSelectedProduct = (productId) => {
        const id = normalizeProductId(productId)
        if (!id) return
        setSelectedProducts((prev) => prev.filter((existingId) => existingId !== id))
    }

    const saveFeaturedProducts = async () => {
        try {
            if (sourceMode === 'manual' && selectedProducts.length === 0) {
                toast.error('Select at least one product')
                return
            }

            if (sourceMode === 'category' && selectedCategoryIds.length === 0) {
                toast.error('Select at least one category')
                return
            }

            if (sourceMode === 'brand' && selectedBrands.length === 0) {
                toast.error('Select at least one brand')
                return
            }

            setSaving(true)
            const token = await getToken()
            await axios.post('/api/store/featured-products',
                {
                    productIds: selectedProducts.slice(0, FEATURED_PRODUCT_SAVE_MAX),
                    sourceMode,
                    categoryIds: selectedCategoryIds,
                    tags: [],
                    brands: selectedBrands,
                    excludedProductIds,
                    columns: clampFeaturedColumns(columns),
                    rows: clampFeaturedRows(rows),
                    sectionTitle,
                    sectionDescription,
                    sectionTitleAr,
                    sectionDescriptionAr,
                },
                { headers: { Authorization: `Bearer ${token}` } }
            )
            toast.success('Featured products saved')
        } catch (error) {
            toast.error('Failed to save featured products')
            console.error(error)
        } finally {
            setSaving(false)
        }
    }

    const selectedIdSet = useMemo(
        () => new Set(selectedProducts.map(normalizeProductId)),
        [selectedProducts]
    )

    const sourceSummary = sourceMode === 'manual'
        ? `${selectedProducts.length} selected`
        : sourceMode === 'category'
            ? `${selectedCategoryIds.length} categories${selectedBrands.length ? ` · ${selectedBrands.length} brands` : ''}`
            : sourceMode === 'brand'
                ? `${selectedBrands.length} brands`
                : 'Auto from latest'

    const visibleCount = featuredVisibleCount(columns, rows)
    const excludedIdSet = useMemo(
        () => new Set(excludedProductIds.map(normalizeProductId)),
        [excludedProductIds]
    )
    const removalIdSet = useMemo(
        () => new Set(removalSelection.map(normalizeProductId)),
        [removalSelection]
    )

    const toggleRemovalSelection = (productId) => {
        const id = normalizeProductId(productId)
        if (!id || excludedIdSet.has(id)) return
        setRemovalSelection((prev) => (
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        ))
    }

    const removeProducts = (ids) => {
        const nextIds = ids.map(normalizeProductId).filter(Boolean)
        if (!nextIds.length) return
        setExcludedProductIds((prev) => [...new Set([...prev, ...nextIds])])
        setRemovalSelection((prev) => prev.filter((id) => !nextIds.includes(id)))
    }

    const restoreProduct = (productId) => {
        const id = normalizeProductId(productId)
        setExcludedProductIds((prev) => prev.filter((item) => item !== id))
    }

    const previewItems = (sourceMode === 'manual'
        ? previewProducts
        : products.filter((product) => !excludedIdSet.has(normalizeProductId(product)))
    ).slice(0, visibleCount)

    if (loading) {
        return <PageSkeleton />
    }

    return (
        <div className="-mx-3 -mt-3 min-h-full w-full max-w-full overflow-x-hidden bg-white pb-16 sm:-mx-4 sm:-mt-4 lg:-mx-5 lg:-mt-5">
            <div className="border-b border-slate-200 bg-white">
                <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-6">
                    <div>
                        <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            <Sparkles size={14} />
                            Merchandising
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            Featured Products
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Pick products, review the selected images, and drag to set the homepage order.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm">
                            <span className="text-slate-500">Source:</span>{' '}
                            <span className="font-semibold text-slate-800">{sourceSummary}</span>
                        </div>
                        <button
                            type="button"
                            onClick={saveFeaturedProducts}
                            disabled={saving}
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <Loader size={16} className="animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save size={16} />
                                    Save changes
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <div className="w-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] xl:gap-8">
                    <div className="space-y-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-7rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                <Eye size={14} />
                                Storefront preview
                            </div>
                            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-5 text-white">
                                <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">English</p>
                                <p className="text-lg font-bold leading-tight">{sectionTitle || 'Section title'}</p>
                                <p className="mt-1 text-sm text-white/70">{sectionDescription || 'Section subtitle'}</p>
                                <div className="mt-3 border-t border-white/10 pt-3">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Arabic</p>
                                    <p dir="rtl" lang="ar" className="mt-1 text-lg font-bold leading-tight">{sectionTitleAr || 'عنوان القسم'}</p>
                                    <p dir="rtl" lang="ar" className="mt-1 text-sm text-white/70">{sectionDescriptionAr || 'وصف القسم'}</p>
                                </div>
                                <div
                                    className="mt-4 grid gap-2"
                                    style={{ gridTemplateColumns: `repeat(${Math.min(columns, 5)}, minmax(0, 1fr))` }}
                                >
                                    {(previewItems.length ? previewItems.slice(0, columns) : Array.from({ length: columns })).map((item, index) => (
                                        <div
                                            key={typeof item === 'object' ? normalizeProductId(item) : index}
                                            className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/20"
                                        >
                                            {typeof item === 'object' ? (
                                                <ProductThumb product={item} size={52} />
                                            ) : (
                                                <div className="h-full w-full animate-pulse bg-white/10" />
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <p className="mt-3 text-[11px] text-white/50">
                                    {columns} columns × {rows} rows · {visibleCount} products
                                    {excludedProductIds.length ? ` · ${excludedProductIds.length} removed` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold text-slate-900">Section copy</h2>
                                <button
                                    type="button"
                                    onClick={translateCopyToArabic}
                                    disabled={translatingCopy}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {translatingCopy ? <Loader size={13} className="animate-spin" /> : <Languages size={13} />}
                                    Translate to Arabic
                                </button>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-slate-500">Title (English)</label>
                                    <input
                                        type="text"
                                        value={sectionTitle}
                                        onChange={(e) => setSectionTitle(e.target.value)}
                                        placeholder="Top picks for you"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-slate-500">Subtitle (English)</label>
                                    <textarea
                                        value={sectionDescription}
                                        onChange={(e) => setSectionDescription(e.target.value)}
                                        placeholder="Handpicked products just for you"
                                        rows={2}
                                        className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-slate-500">Title (Arabic)</label>
                                    <input
                                        type="text"
                                        dir="rtl"
                                        lang="ar"
                                        value={sectionTitleAr}
                                        onChange={(e) => setSectionTitleAr(e.target.value)}
                                        placeholder="عنوان القسم"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-slate-500">Subtitle (Arabic)</label>
                                    <textarea
                                        dir="rtl"
                                        lang="ar"
                                        value={sectionDescriptionAr}
                                        onChange={(e) => setSectionDescriptionAr(e.target.value)}
                                        placeholder="وصف القسم"
                                        rows={2}
                                        className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                            <h2 className="mb-4 text-sm font-semibold text-slate-900">Product source</h2>
                            <div className="grid grid-cols-2 gap-2">
                                {SOURCE_OPTIONS.map((option) => {
                                    const Icon = option.icon
                                    const active = sourceMode === option.id
                                    return (
                                        <button
                                            key={option.id}
                                            type="button"
                                            onClick={() => {
                                                setSourceMode(option.id)
                                                if (option.id === 'manual') {
                                                    setPagination((current) => ({ ...current, page: 1 }))
                                                }
                                            }}
                                            className={`rounded-xl border p-3 text-left transition ${
                                                active
                                                    ? 'border-emerald-300 bg-emerald-50 ring-2 ring-emerald-200'
                                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                            }`}
                                        >
                                            <Icon size={16} className={active ? 'text-emerald-600' : 'text-slate-400'} />
                                            <p className={`mt-2 text-sm font-semibold ${active ? 'text-emerald-900' : 'text-slate-800'}`}>
                                                {option.label}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-500">{option.description}</p>
                                        </button>
                                    )
                                })}
                            </div>

                            {sourceMode === 'category' && (
                                <div className="mt-4">
                                    <label className="mb-2 block text-xs font-medium text-slate-500">Categories</label>
                                    <div className="max-h-48 space-y-1.5 overflow-auto rounded-xl border border-slate-200 bg-white p-2">
                                        {categories.length === 0 ? (
                                            <p className="px-2 py-3 text-sm text-slate-500">No categories found</p>
                                        ) : (
                                            categories.map((category) => {
                                                const checked = selectedCategoryIds.includes(category.id)
                                                return (
                                                    <button
                                                        key={category.id}
                                                        type="button"
                                                        onClick={() => toggleCategory(category.id)}
                                                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition ${
                                                            checked ? 'bg-emerald-100 text-emerald-900' : 'bg-white text-slate-700 hover:bg-slate-100'
                                                        }`}
                                                        style={{ paddingLeft: `${8 + category.depth * 12}px` }}
                                                    >
                                                        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                                            checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300'
                                                        }`}>
                                                            {checked ? <Check size={10} /> : null}
                                                        </span>
                                                        {category.name}
                                                    </button>
                                                )
                                            })
                                        )}
                                    </div>
                                </div>
                            )}

                            {(sourceMode === 'brand' || sourceMode === 'category') && (
                                <div className="mt-4">
                                    <label className="mb-2 block text-xs font-medium text-slate-500">Brands</label>
                                    <input
                                        type="text"
                                        value={brandSearch}
                                        onChange={(e) => setBrandSearch(e.target.value)}
                                        placeholder="Search brands"
                                        className="mb-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none"
                                    />
                                    <div className="max-h-48 space-y-1.5 overflow-auto rounded-xl border border-slate-200 bg-white p-2">
                                        {visibleBrands.length === 0 ? (
                                            <p className="px-2 py-3 text-sm text-slate-500">No brands found</p>
                                        ) : (
                                            visibleBrands.map((brand) => {
                                                const checked = selectedBrands.some((item) => item.toLowerCase() === brand.toLowerCase())
                                                return (
                                                    <button
                                                        key={brand}
                                                        type="button"
                                                        onClick={() => toggleBrand(brand)}
                                                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition ${
                                                            checked ? 'bg-emerald-100 text-emerald-900' : 'bg-white text-slate-700 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                                            checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300'
                                                        }`}>
                                                            {checked ? <Check size={10} /> : null}
                                                        </span>
                                                        {brand}
                                                    </button>
                                                )
                                            })
                                        )}
                                    </div>
                                    <p className="mt-1.5 text-[11px] text-slate-400">
                                        {sourceMode === 'category'
                                            ? 'Optional. The homepage keeps products from the selected categories that also match one of these brands. Leave empty to use categories only.'
                                            : 'Select one or more brands. The homepage shows products from those brands.'}
                                    </p>
                                </div>
                            )}

                            {sourceMode === 'latest' && (
                                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-900">
                                    Newest products appear automatically. Select any you want to remove from the homepage.
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="min-w-0 space-y-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-900">Homepage grid</h2>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {columns} columns × {rows} rows is the homepage window. Extra selected products continue in the carousel.
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-3">
                                    <label className="text-xs font-medium text-slate-600">
                                        Columns
                                        <input
                                            type="number"
                                            min={2}
                                            max={6}
                                            value={columns}
                                            onChange={(event) => setColumns(clampFeaturedColumns(event.target.value))}
                                            className="mt-1 block w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                        />
                                    </label>
                                    <label className="text-xs font-medium text-slate-600">
                                        Rows
                                        <input
                                            type="number"
                                            min={1}
                                            max={4}
                                            value={rows}
                                            onChange={(event) => setRows(clampFeaturedRows(event.target.value))}
                                            className="mt-1 block w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                        />
                                    </label>
                                </div>
                            </div>
                        </div>
                        {sourceMode === 'manual' ? (
                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
                                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                        <div>
                                            <h2 className="text-base font-semibold text-slate-900">
                                                {pickerView === 'selected' ? 'Selected products' : 'Select products'}
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                {selectedProducts.length} selected · {pagination.total} total products
                                                {pickerView === 'selected'
                                                    ? ' · drag images to set 1st, 2nd, and the rest'
                                                    : ' · open Selected to review images and reorder'}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <div className="flex overflow-hidden rounded-lg border border-slate-200">
                                                <button
                                                    type="button"
                                                    onClick={() => setPickerView('catalog')}
                                                    className={`px-3 py-1.5 text-xs font-medium transition ${
                                                        pickerView === 'catalog'
                                                            ? 'bg-slate-900 text-white'
                                                            : 'bg-white text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    Catalog
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setPickerView('selected')}
                                                    disabled={!selectedProducts.length}
                                                    className={`px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                                        pickerView === 'selected'
                                                            ? 'bg-slate-900 text-white'
                                                            : 'bg-white text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    Selected{selectedProducts.length ? ` (${selectedProducts.length})` : ''}
                                                </button>
                                            </div>
                                            {pickerView === 'catalog' ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={selectCurrentPage}
                                                        disabled={productsLoading || !products.length}
                                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                                    >
                                                        Select page
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={selectAllProducts}
                                                        disabled={selectingAll || productsLoading}
                                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                                    >
                                                        {selectingAll ? 'Selecting...' : `Select all${debouncedSearch ? ' matching' : ''}`}
                                                    </button>
                                                </>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedProducts([])
                                                    setPickerView('catalog')
                                                }}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    </div>

                                    {pickerView === 'catalog' && selectedProducts.length ? (
                                        <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                                            <div className="mb-2 flex items-center justify-between gap-2">
                                                <p className="text-xs font-medium text-slate-600">
                                                    Selected images · {selectedProducts.length}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => setPickerView('selected')}
                                                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                                                >
                                                    Open larger view
                                                </button>
                                            </div>
                                            <div className="flex gap-2 overflow-x-auto pb-1">
                                                {selectedProducts.map((id, index) => {
                                                    const product = selectedProductDetails.find((item) => normalizeProductId(item) === id)
                                                        || products.find((item) => normalizeProductId(item) === id)
                                                    return (
                                                        <button
                                                            key={id}
                                                            type="button"
                                                            onClick={() => setPickerView('selected')}
                                                            className="relative w-[72px] shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 text-left hover:border-emerald-300"
                                                            title={product?.name || `Product ${index + 1}`}
                                                        >
                                                            <span className="absolute left-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[9px] font-semibold text-white">
                                                                {index + 1}
                                                            </span>
                                                            <div className="flex justify-center">
                                                                {product ? (
                                                                    <ProductThumb product={product} size={56} />
                                                                ) : (
                                                                    <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-slate-100 text-slate-300">
                                                                        <Package size={16} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    ) : null}

                                    {pickerView === 'catalog' ? (
                                        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px] lg:grid-cols-[1fr_200px]">
                                            <div className="relative">
                                                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                <input
                                                    type="text"
                                                    placeholder="Search name or SKU..."
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                                />
                                            </div>
                                            <select
                                                value={sortBy}
                                                onChange={(e) => {
                                                    setSortBy(e.target.value)
                                                    setPagination((current) => ({ ...current, page: 1 }))
                                                }}
                                                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                                            >
                                                <option value="name">Name A–Z</option>
                                                <option value="price">Price low–high</option>
                                                <option value="newest">Newest first</option>
                                            </select>
                                        </div>
                                    ) : (
                                        <p className="mt-3 text-xs text-slate-500">
                                            Larger images show every selected product. Drag a card to change the homepage order, then click Save changes.
                                        </p>
                                    )}
                                </div>

                                <div className="relative p-4 sm:p-6">
                                    {pickerView === 'selected' ? (
                                        selectedDetailsLoading && selectedProductDetails.length === 0 ? (
                                            <div className="flex items-center justify-center py-20">
                                                <Loader size={28} className="animate-spin text-emerald-500" />
                                            </div>
                                        ) : selectedProducts.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                                <Package size={40} className="text-slate-300" />
                                                <p className="mt-3 text-sm font-medium text-slate-600">No selected products</p>
                                                <p className="text-xs text-slate-400">Switch to Catalog and pick products</p>
                                            </div>
                                        ) : (
                                            <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${dragProductId ? 'select-none' : ''}`}>
                                                {selectedProducts.map((id, index) => {
                                                    const product = selectedProductDetails.find((item) => normalizeProductId(item) === id)
                                                    const isDragging = dragProductId === id
                                                    return (
                                                        <div
                                                            key={id}
                                                            data-arrange-id={id}
                                                            draggable
                                                            onDragStart={(event) => startHtmlDrag(event, id)}
                                                            onDragOver={(event) => updateHtmlDrag(event, id)}
                                                            onDrop={(event) => {
                                                                event.preventDefault()
                                                                endArrangeDrag()
                                                            }}
                                                            onDragEnd={endArrangeDrag}
                                                            onPointerDown={(event) => startArrangeDrag(event, id)}
                                                            onPointerMove={updateArrangeDrag}
                                                            onPointerUp={() => {
                                                                if (!htmlDragIdRef.current) endArrangeDrag()
                                                            }}
                                                            onPointerCancel={() => {
                                                                if (!htmlDragIdRef.current) endArrangeDrag()
                                                            }}
                                                            className={`group relative cursor-grab touch-none rounded-2xl border bg-white p-3 text-left active:cursor-grabbing ${
                                                                isDragging
                                                                    ? 'opacity-40 shadow-none'
                                                                    : dragOverId === id
                                                                        ? 'border-emerald-400 ring-2 ring-emerald-200'
                                                                        : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                                            }`}
                                                        >
                                                            <span className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-900 px-1.5 text-[11px] font-semibold text-white">
                                                                {index + 1}
                                                            </span>
                                                            <div
                                                                className="absolute right-2 top-2 flex items-center gap-1"
                                                                onPointerDown={(event) => event.stopPropagation()}
                                                                onDragStart={(event) => event.preventDefault()}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={() => moveSelectedBy(id, -1)}
                                                                    disabled={index === 0}
                                                                    className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-emerald-300 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                                    title="Move earlier"
                                                                    aria-label={`Move ${product?.name || 'product'} earlier`}
                                                                >
                                                                    <ChevronLeft size={12} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => moveSelectedBy(id, 1)}
                                                                    disabled={index === selectedProducts.length - 1}
                                                                    className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-emerald-300 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                                    title="Move later"
                                                                    aria-label={`Move ${product?.name || 'product'} later`}
                                                                >
                                                                    <ChevronRight size={12} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => moveSelectedToTop(id)}
                                                                    className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-emerald-300 hover:text-emerald-600"
                                                                    title="Move to first"
                                                                    aria-label={`Move ${product?.name || 'product'} to first`}
                                                                >
                                                                    <ChevronsUp size={12} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeSelectedProduct(id)}
                                                                    className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                                                                    title="Remove from selection"
                                                                    aria-label={`Remove ${product?.name || 'product'}`}
                                                                >
                                                                    <X size={12} />
                                                                </button>
                                                                <span className="rounded-full border border-slate-200 bg-white p-1 text-slate-400" title="Drag to reorder">
                                                                    <GripVertical size={12} />
                                                                </span>
                                                            </div>

                                                            <div className="mb-3 mt-5 flex justify-center">
                                                                {product ? (
                                                                    <ProductThumb product={product} size={128} />
                                                                ) : (
                                                                    <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-slate-100 text-slate-300">
                                                                        <Package size={28} />
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-800">
                                                                {product?.name || `Product ${id.slice(-6)}`}
                                                            </p>
                                                            {product?.sku ? (
                                                                <p className="mt-1 truncate text-[11px] text-slate-400">{product.sku}</p>
                                                            ) : null}
                                                            <div className="mt-2 flex items-center justify-between gap-1">
                                                                <span className="text-sm font-bold text-slate-900">
                                                                    {currency}{Number(product?.price || 0).toFixed(0)}
                                                                </span>
                                                                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                                                                    product?.inStock
                                                                        ? 'bg-emerald-50 text-emerald-700'
                                                                        : 'bg-red-50 text-red-600'
                                                                }`}>
                                                                    {product?.inStock ? 'In stock' : 'Out'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    )
                                                })}
                                                {dragProductId ? (
                                                    <div
                                                        className="pointer-events-none fixed z-[80] w-[168px] rounded-2xl border border-emerald-300 bg-white p-3 shadow-2xl ring-2 ring-emerald-200"
                                                        style={{
                                                            left: dragPoint.x - dragOffset.x,
                                                            top: dragPoint.y - dragOffset.y,
                                                            transform: 'scale(1.04) rotate(-1.5deg)',
                                                        }}
                                                    >
                                                        {(() => {
                                                            const product = selectedProductDetails.find((item) => normalizeProductId(item) === dragProductId)
                                                            if (!product) return null
                                                            return (
                                                                <>
                                                                    <div className="mb-3 flex justify-center">
                                                                        <ProductThumb product={product} size={112} />
                                                                    </div>
                                                                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
                                                                        {product.name}
                                                                    </p>
                                                                </>
                                                            )
                                                        })()}
                                                    </div>
                                                ) : null}
                                            </div>
                                        )
                                    ) : productsLoading ? (
                                        <div className="flex items-center justify-center py-20">
                                            <Loader size={28} className="animate-spin text-emerald-500" />
                                        </div>
                                    ) : products.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-16 text-center">
                                            <Package size={40} className="text-slate-300" />
                                            <p className="mt-3 text-sm font-medium text-slate-600">No products found</p>
                                            <p className="text-xs text-slate-400">Try a different search term</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                                            {products.map((product) => {
                                                const productId = normalizeProductId(product)
                                                const isSelected = selectedIdSet.has(productId)
                                                const position = selectedProducts.indexOf(productId)
                                                return (
                                                    <div
                                                        key={productId}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => toggleProduct(productId)}
                                                        onKeyDown={(event) => {
                                                            if (event.target !== event.currentTarget) return
                                                            if (event.key === 'Enter' || event.key === ' ') {
                                                                event.preventDefault()
                                                                toggleProduct(productId)
                                                            }
                                                        }}
                                                        className={`group relative cursor-pointer rounded-2xl border p-3 text-left transition ${
                                                            isSelected
                                                                ? 'border-emerald-400 bg-emerald-50/60 ring-2 ring-emerald-200'
                                                                : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                                                        }`}
                                                    >
                                                        {isSelected ? (
                                                            <span className="absolute left-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
                                                                {position + 1}
                                                            </span>
                                                        ) : null}
                                                        <span className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                                                            isSelected
                                                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                                                : 'border-slate-300 bg-white text-transparent group-hover:border-slate-400'
                                                        }`}>
                                                            <Check size={12} />
                                                        </span>

                                                        <div className="mb-3 flex justify-center">
                                                            <ProductThumb product={product} size={88} />
                                                        </div>

                                                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
                                                            {product.name}
                                                        </p>
                                                        {product.sku ? (
                                                            <p className="mt-1 truncate text-[10px] text-slate-400">{product.sku}</p>
                                                        ) : null}

                                                        <div className="mt-2 flex items-center justify-between gap-1">
                                                            <span className="text-sm font-bold text-slate-900">
                                                                {currency}{Number(product.price || 0).toFixed(0)}
                                                            </span>
                                                            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                                                                product.inStock
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-red-50 text-red-600'
                                                            }`}>
                                                                {product.inStock ? 'In stock' : 'Out'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>

                                {pickerView === 'catalog' && pagination.totalPages > 1 ? (
                                    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                                        <p className="text-xs text-slate-500">
                                            Page {pagination.page} of {pagination.totalPages}
                                            {' · '}
                                            Showing {products.length} of {pagination.total}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={pagination.page <= 1 || productsLoading}
                                                onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                Previous
                                            </button>
                                            {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, index) => {
                                                const start = Math.max(1, Math.min(pagination.page - 2, pagination.totalPages - 4))
                                                const pageNumber = start + index
                                                if (pageNumber > pagination.totalPages) return null
                                                return (
                                                    <button
                                                        key={pageNumber}
                                                        type="button"
                                                        disabled={productsLoading}
                                                        onClick={() => setPagination((current) => ({ ...current, page: pageNumber }))}
                                                        className={`min-w-[2rem] rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                                                            pagination.page === pageNumber
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        {pageNumber}
                                                    </button>
                                                )
                                            })}
                                            <button
                                                type="button"
                                                disabled={pagination.page >= pagination.totalPages || productsLoading}
                                                onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <h2 className="text-base font-semibold text-slate-900">
                                                {sourceMode === 'category' && (selectedBrands.length ? 'Products in these categories and brands' : 'Products in these categories')}
                                                {sourceMode === 'brand' && 'Products from these brands'}
                                                {sourceMode === 'latest' && 'Newest products'}
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                {sourceMode === 'category' && !selectedCategoryIds.length
                                                    ? 'Select one or more categories on the left. Brands are optional.'
                                                    : sourceMode === 'brand' && !selectedBrands.length
                                                        ? 'Select one or more brands on the left.'
                                                        : 'Select products, then remove the ones that should stay off the homepage.'}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => removeProducts(removalSelection)}
                                                disabled={!removalSelection.length}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                            >
                                                Remove selected{removalSelection.length ? ` (${removalSelection.length})` : ''}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setExcludedProductIds([])}
                                                disabled={!excludedProductIds.length}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                            >
                                                Restore removed{excludedProductIds.length ? ` (${excludedProductIds.length})` : ''}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-4 sm:p-6">
                                    {productsLoading ? (
                                        <div className="flex items-center justify-center py-20">
                                            <Loader size={28} className="animate-spin text-emerald-500" />
                                        </div>
                                    ) : products.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-16 text-center">
                                            <Package size={40} className="text-slate-300" />
                                            <p className="mt-3 text-sm font-medium text-slate-600">
                                                {sourceMode === 'category' && !selectedCategoryIds.length
                                                    ? 'No category selected'
                                                    : sourceMode === 'brand' && !selectedBrands.length
                                                        ? 'No brands selected'
                                                        : 'No products found'}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                                            {products.map((product) => {
                                                const productId = normalizeProductId(product)
                                                const isRemoved = excludedIdSet.has(productId)
                                                const isPicked = removalIdSet.has(productId)
                                                return (
                                                    <div
                                                        key={productId}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => (isRemoved ? restoreProduct(productId) : toggleRemovalSelection(productId))}
                                                        onKeyDown={(event) => {
                                                            if (event.target !== event.currentTarget) return
                                                            if (event.key === 'Enter' || event.key === ' ') {
                                                                event.preventDefault()
                                                                if (isRemoved) restoreProduct(productId)
                                                                else toggleRemovalSelection(productId)
                                                            }
                                                        }}
                                                        className={`group relative cursor-pointer rounded-2xl border p-3 text-left transition ${
                                                            isRemoved
                                                                ? 'border-rose-200 bg-rose-50/70 opacity-70'
                                                                : isPicked
                                                                    ? 'border-emerald-400 bg-emerald-50/60 ring-2 ring-emerald-200'
                                                                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                                                        }`}
                                                    >
                                                        <span className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                                                            isRemoved || isPicked
                                                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                                                : 'border-slate-300 bg-white text-transparent group-hover:border-slate-400'
                                                        }`}>
                                                            <Check size={12} />
                                                        </span>
                                                        {!isRemoved ? (
                                                            <button
                                                                type="button"
                                                                onClick={(event) => {
                                                                    event.stopPropagation()
                                                                    removeProducts([productId])
                                                                }}
                                                                className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                                                                aria-label={`Remove ${product.name || 'product'}`}
                                                            >
                                                                <X size={12} />
                                                            </button>
                                                        ) : null}
                                                        <div className="mb-3 flex justify-center">
                                                            <ProductThumb product={product} size={88} />
                                                        </div>
                                                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">{product.name}</p>
                                                        <div className="mt-2 flex items-center justify-between gap-1">
                                                            <span className="text-sm font-bold text-slate-900">{currency}{Number(product.price || 0).toFixed(0)}</span>
                                                            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                                                                isRemoved
                                                                    ? 'bg-rose-100 text-rose-700'
                                                                    : product.inStock
                                                                        ? 'bg-emerald-50 text-emerald-700'
                                                                        : 'bg-red-50 text-red-600'
                                                            }`}>
                                                                {isRemoved ? 'Removed' : product.inStock ? 'In stock' : 'Out'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                                {pagination.totalPages > 1 ? (
                                    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-4 sm:px-6">
                                        <p className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</p>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={pagination.page <= 1 || productsLoading}
                                                onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                                            >
                                                Previous
                                            </button>
                                            <button
                                                type="button"
                                                disabled={pagination.page >= pagination.totalPages || productsLoading}
                                                onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
