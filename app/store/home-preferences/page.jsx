'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/useAuth'
import axios from 'axios'
import { toast } from 'react-hot-toast'
import Image from 'next/image'
import Link from 'next/link'
import PageSkeleton from '@/components/PageSkeleton'
import { getProductThumbnailUrl, normalizeProductImages } from '@/lib/productMedia'
import { PLACEHOLDER_IMAGE } from '@/lib/mediaUrls'
import {
    Save,
    Loader,
    Package,
    Search,
    LayoutGrid,
    BadgeCheck,
    FolderTree,
    Sparkles,
    Clock,
    Check,
    Rows3,
    Columns3,
    Eye,
    Languages,
    GripVertical,
    ChevronsUp,
    X,
    ArrowLeft,
} from 'lucide-react'

const FEATURED_SAVE_TOAST_ID = 'featured-section-saved'

const SOURCE_OPTIONS = [
    { id: 'manual', label: 'Manual', icon: Package, description: 'Choose 1st, 2nd, and the rest' },
    { id: 'category', label: 'Category', icon: FolderTree, description: 'Pull from categories' },
    { id: 'brand', label: 'Brands', icon: BadgeCheck, description: 'Pull from brands' },
    { id: 'latest', label: 'Latest', icon: Clock, description: 'Newest catalog items' },
]

const PRODUCTS_PER_PAGE = 24
const PREVIEW_DEBOUNCE_MS = 450

function normalizeProductId(productId) {
    if (productId == null) return ''
    if (typeof productId === 'string' || typeof productId === 'number') {
        return String(productId).trim()
    }
    if (typeof productId === 'object') {
        if (productId.$oid) return String(productId.$oid).trim()
        if (productId._id) return normalizeProductId(productId._id)
        const asString = productId.toString?.()
        if (asString && asString !== '[object Object]') return String(asString).trim()
    }
    return ''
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
            { headers: { Authorization: `Bearer ${token}` } }
        )
        loaded.push(...(Array.isArray(data?.products) ? data.products : []))
    }
    return loaded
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
        .slice(0, 5)
        .map((id) => poolMap.get(normalizeProductId(id)))
        .filter(Boolean)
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
                className="object-cover"
                onError={() => setFailed(true)}
            />
        </div>
    )
}

export default function HomePreferences() {
    const { getToken } = useAuth()
    const currency = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || 'AED'
    const [activeTab, setActiveTab] = useState('products')
    const [products, setProducts] = useState([])
    const [previewProducts, setPreviewProducts] = useState([])
    const [categories, setCategories] = useState([])
    const [selectedProducts, setSelectedProducts] = useState([])
    const [sourceMode, setSourceMode] = useState('manual')
    const [rotateHours, setRotateHours] = useState(0)
    const [selectedCategoryIds, setSelectedCategoryIds] = useState([])
    const [brands, setBrands] = useState([])
    const [selectedBrands, setSelectedBrands] = useState([])
    const [brandSearch, setBrandSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [productsLoading, setProductsLoading] = useState(false)
    const [selectingAll, setSelectingAll] = useState(false)
    const [saving, setSaving] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [sortBy, setSortBy] = useState('name')
    const [pagination, setPagination] = useState({ page: 1, limit: PRODUCTS_PER_PAGE, total: 0, totalPages: 1 })
    const searchDebounceRef = useRef(null)
    const previewDebounceRef = useRef(null)
    const productsAbortRef = useRef(null)
    const previewCacheRef = useRef(new Map())
    const skipNextProductsFetchRef = useRef(false)
    const [pickerView, setPickerView] = useState('catalog')
    const [dragProductId, setDragProductId] = useState('')
    const [dragPoint, setDragPoint] = useState({ x: 0, y: 0 })
    const dragOffsetRef = useRef({ x: 0, y: 0 })
    const [arrangedProducts, setArrangedProducts] = useState([])
    const [arrangeLoading, setArrangeLoading] = useState(false)
    const [featuredSectionTitle, setFeaturedSectionTitle] = useState('Craziest sale of the year!')
    const [featuredSectionSubtitle, setFeaturedSectionSubtitle] = useState('Select products to display in the featured section on your home page')
    const [featuredSectionTitleAr, setFeaturedSectionTitleAr] = useState('')
    const [featuredSectionSubtitleAr, setFeaturedSectionSubtitleAr] = useState('')
    const [translatingCopy, setTranslatingCopy] = useState(false)

    const [designSettings, setDesignSettings] = useState({
        categorySliders: { enabled: true, title: 'Featured Collections', description: 'Browse our curated collections' },
        carouselSlider: { enabled: true, autoPlay: true, interval: 5, showControls: true },
        dealsOfTheDay: { enabled: true, title: 'Deals of the Day', discount: 50 },
        sitemapCategories: { enabled: true, columnsPerRow: 4 },
        homeMenuCategories: { enabled: true, style: 'grid', itemsPerRow: 5, rows: 2 },
        navbarMenu: { enabled: true, position: 'top', style: 'horizontal' },
    })

    const cachePreviewProducts = useCallback((items = []) => {
        for (const product of items) {
            previewCacheRef.current.set(normalizeProductId(product), product)
        }
    }, [])

    const fetchArrangedProducts = useCallback(async (productIds = [], productPool = []) => {
        const ids = productIds.map(normalizeProductId).filter(Boolean)
        if (!ids.length) {
            setArrangedProducts([])
            return
        }

        cachePreviewProducts(productPool)
        const fromCache = ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean)
        if (fromCache.length) {
            setArrangedProducts(fromCache)
        }

        const missingIds = ids.filter((id) => !previewCacheRef.current.has(id))
        if (!missingIds.length) {
            setArrangedProducts(ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean))
            return
        }

        setArrangeLoading(fromCache.length === 0)
        try {
            cachePreviewProducts(await fetchStoreProductsByIds(missingIds, getToken))
            const resolved = ids.map((id) => previewCacheRef.current.get(id)).filter(Boolean)
            setArrangedProducts(resolved)
            if (resolved.length === 0 && ids.length > 0) {
                toast.error(
                    'These saved products are no longer in the catalog. Select them again from Catalog.',
                    { id: 'featured-missing-products', duration: 8000 }
                )
                setPickerView('catalog')
            }
        } catch (error) {
            console.error(error)
            toast.error('Failed to load selected products for arranging')
        } finally {
            setArrangeLoading(false)
        }
    }, [cachePreviewProducts, getToken])

    const fetchPreviewProducts = useCallback(async (productIds = [], productPool = []) => {
        const ids = productIds.slice(0, 40).map(normalizeProductId).filter(Boolean)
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
        search = debouncedSearch,
        sort = sortBy,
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
            const { data } = await axios.get('/api/store/home-preferences', {
                params: {
                    productsOnly: 'true',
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
    }, [cachePreviewProducts, debouncedSearch, getToken, sortBy])

    const fetchInitialData = async () => {
        try {
            setLoading(true)
            const token = await getToken()

            const { data } = await axios.get('/api/store/home-preferences', {
                params: {
                    page: 1,
                    limit: PRODUCTS_PER_PAGE,
                    sort: sortBy,
                },
                headers: { Authorization: `Bearer ${token}` },
            })

            const featuredData = data.featured || {}
            const initialSelected = (featuredData.productIds || []).map(normalizeProductId)
            const missingSavedCount = Number(data.missingProductCount || 0)

            setCategories(data.categories || [])
            setSelectedProducts(initialSelected)
            if (missingSavedCount > 0) {
                toast.error(
                    `${missingSavedCount} saved product(s) are no longer in the catalog. Select them again from Catalog.`,
                    { id: 'featured-missing-products', duration: 8000 }
                )
                setPickerView('catalog')
            }
            setSourceMode(featuredData.sourceMode === 'tag' ? 'brand' : (featuredData.sourceMode || 'manual'))
            setRotateHours(Number(featuredData.manualRotateHours) > 0 ? Math.round(Number(featuredData.manualRotateHours)) : 0)
            setSelectedCategoryIds(featuredData.categoryIds || [])
            setSelectedBrands(Array.isArray(featuredData.brands) ? featuredData.brands.map((brand) => String(brand || '').trim()).filter(Boolean) : [])
            try {
                const brandsResponse = await axios.get('/api/store/brands', {
                    headers: { Authorization: `Bearer ${token}` },
                })
                setBrands(
                    (brandsResponse.data?.brands || [])
                        .map((brand) => String(brand?.name || brand || '').trim())
                        .filter(Boolean)
                )
            } catch {
                setBrands([])
            }
            if (featuredData.sectionTitle) setFeaturedSectionTitle(featuredData.sectionTitle)
            if (featuredData.sectionDescription) setFeaturedSectionSubtitle(featuredData.sectionDescription)
            setFeaturedSectionTitleAr(featuredData.sectionTitleAr || '')
            setFeaturedSectionSubtitleAr(featuredData.sectionDescriptionAr || '')

            if (data.appearance?.homeMenuCategories) {
                const nextLayout = data.appearance.homeMenuCategories
                const nextStyle = nextLayout.style === 'carousel' || nextLayout.style === 'horizontal'
                    ? 'carousel'
                    : 'grid'
                setDesignSettings((prev) => ({
                    ...prev,
                    homeMenuCategories: {
                        ...prev.homeMenuCategories,
                        ...nextLayout,
                        style: nextStyle,
                    },
                }))
            }

            const initialProducts = data.products || []
            setProducts(initialProducts)
            cachePreviewProducts(initialProducts)
            cachePreviewProducts(data.previewProducts || [])
            const missingSelected = initialSelected.filter((id) => !previewCacheRef.current.has(id))
            if (missingSelected.length) {
                try {
                    cachePreviewProducts(await fetchStoreProductsByIds(missingSelected, getToken))
                } catch (error) {
                    console.error(error)
                }
            }
            setArrangedProducts(
                initialSelected
                    .map((id) => previewCacheRef.current.get(id))
                    .filter(Boolean)
            )
            setPreviewProducts(
                initialSelected
                    .slice(0, 5)
                    .map((id) => previewCacheRef.current.get(id))
                    .filter(Boolean)
            )
            setPagination(data.pagination || {
                page: 1,
                limit: PRODUCTS_PER_PAGE,
                total: initialProducts.length,
                totalPages: 1,
            })
            skipNextProductsFetchRef.current = true
        } catch (error) {
            toast.error('Failed to load data')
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
        if (sourceMode !== 'brand') return ''
        return selectedBrands.join(',')
    }, [selectedBrands, sourceMode])

    const visibleBrands = useMemo(() => {
        const query = brandSearch.trim().toLowerCase()
        if (!query) return brands
        return brands.filter((brand) => brand.toLowerCase().includes(query))
    }, [brands, brandSearch])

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
            setProductsLoading(false)
            setPagination((current) => ({ ...current, page: 1, total: 0, totalPages: 1 }))
            return
        }
        if (sourceMode === 'brand' && !brandQuery) {
            setProducts([])
            setProductsLoading(false)
            setPagination((current) => ({ ...current, page: 1, total: 0, totalPages: 1 }))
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
        if (sourceMode !== 'manual' || pickerView !== 'arrange') return
        fetchArrangedProducts(selectedProducts, products)
    }, [sourceMode, pickerView, selectedProducts, products, fetchArrangedProducts])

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

    const startArrangeDrag = (event, id) => {
        if (event.button !== 0) return
        if (event.target.closest('button')) return
        const card = event.currentTarget
        const rect = card.getBoundingClientRect()
        dragOffsetRef.current = {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
        }
        setDragProductId(id)
        setDragPoint({ x: event.clientX, y: event.clientY })
        card.setPointerCapture?.(event.pointerId)
    }

    const updateArrangeDrag = (event) => {
        if (!dragProductId) return
        event.preventDefault()
        setDragPoint({ x: event.clientX, y: event.clientY })
        const under = document.elementFromPoint(event.clientX, event.clientY)
        const overId = under?.closest?.('[data-arrange-id]')?.getAttribute('data-arrange-id')
        if (overId) moveSelectedProduct(dragProductId, overId, false)
    }

    const endArrangeDrag = () => {
        if (!dragProductId) return
        setDragProductId('')
    }

    const moveSelectedToTop = (productId) => {
        const id = normalizeProductId(productId)
        if (!id) return
        setSelectedProducts((prev) => {
            if (!prev.includes(id) || prev[0] === id) return prev
            const next = [id, ...prev.filter((existingId) => existingId !== id)]
            return next
        })
    }

    const removeSelectedProduct = (productId) => {
        const id = normalizeProductId(productId)
        if (!id) return
        setSelectedProducts((prev) => {
            if (!prev.includes(id)) return prev
            const next = prev.filter((existingId) => existingId !== id)
            return next
        })
    }

    const toggleProduct = (productId) => {
        const id = normalizeProductId(productId)
        const product = products.find((item) => normalizeProductId(item) === id)
        if (product) {
            previewCacheRef.current.set(id, product)
        }
        setSelectedProducts((prev) => (
            prev.includes(id)
                ? prev.filter((existingId) => existingId !== id)
                : [...prev, id]
        ))
    }

    const selectCurrentPage = () => {
        const pageIds = products.map((product) => normalizeProductId(product))
        setSelectedProducts((prev) => Array.from(new Set([...prev, ...pageIds])))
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
            setSelectedProducts((prev) => Array.from(new Set([...prev, ...(data.productIds || [])])))
            toast.success(`Selected ${data.total || 0} product(s)`)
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

    const translateFeaturedCopyToArabic = async () => {
        const englishTitle = String(featuredSectionTitle || '').trim()
        const englishSubtitle = String(featuredSectionSubtitle || '').trim()
        if (!englishTitle && !englishSubtitle) {
            toast.error('Enter English title or subtitle first')
            return
        }

        try {
            setTranslatingCopy(true)
            const token = await getToken()
            if (!token) {
                toast.error('Please sign in again')
                return
            }

            const translateText = async (text) => {
                if (!text) return ''
                const { data } = await axios.post(
                    '/api/store/categories/translate-arabic',
                    { text },
                    { headers: { Authorization: `Bearer ${token}` } }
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

            if (titleAr) setFeaturedSectionTitleAr(titleAr)
            if (subtitleAr) setFeaturedSectionSubtitleAr(subtitleAr)
            toast.success('Arabic fields updated', { id: 'featured-copy-translated' })
        } catch (error) {
            console.error('Translate featured copy failed:', error)
            toast.error(error?.response?.data?.error || 'Failed to translate to Arabic')
        } finally {
            setTranslatingCopy(false)
        }
    }

    const saveFeaturedProducts = async () => {
        if (saving) return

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
            const layoutStyle = designSettings.homeMenuCategories?.style === 'carousel' ? 'carousel' : 'grid'
            const layoutRows = layoutStyle === 'carousel'
                ? 1
                : Number(designSettings.homeMenuCategories?.rows || 2)
            await axios.post('/api/store/featured-products',
                {
                    productIds: selectedProducts,
                    sourceMode,
                    categoryIds: selectedCategoryIds,
                    tags: [],
                    brands: selectedBrands,
                    sectionTitle: featuredSectionTitle,
                    sectionDescription: featuredSectionSubtitle,
                    sectionTitleAr: featuredSectionTitleAr,
                    sectionDescriptionAr: featuredSectionSubtitleAr,
                    manualRotateHours: rotateHours,
                },
                { headers: { Authorization: `Bearer ${token}` } }
            )

            await axios.post('/api/store/appearance/sections',
                {
                    ...designSettings,
                    homeMenuCategories: {
                        ...designSettings.homeMenuCategories,
                        style: layoutStyle,
                        itemsPerRow: Number(designSettings.homeMenuCategories?.itemsPerRow || 5),
                        rows: layoutRows,
                    },
                },
                { headers: { Authorization: `Bearer ${token}` } }
            )

            if (typeof window !== 'undefined') {
                const payload = {
                    sectionTitle: featuredSectionTitle,
                    sectionDescription: featuredSectionSubtitle,
                    sectionTitleAr: featuredSectionTitleAr,
                    sectionDescriptionAr: featuredSectionSubtitleAr,
                    layout: {
                        style: layoutStyle,
                        itemsPerRow: Number(designSettings.homeMenuCategories?.itemsPerRow || 5),
                        rows: layoutRows,
                    },
                    updatedAt: Date.now(),
                }
                window.localStorage.setItem('featuredSectionLive', JSON.stringify(payload))
                window.dispatchEvent(new CustomEvent('featuredSectionLiveUpdate', { detail: payload }))
            }
            if (sourceMode === 'manual' && selectedProducts.length > 0) {
                setPickerView('arrange')
            }
            toast.success('Featured section saved.', { id: FEATURED_SAVE_TOAST_ID })
        } catch (error) {
            toast.error('Failed to save featured products', { id: FEATURED_SAVE_TOAST_ID })
            console.error(error)
        } finally {
            setSaving(false)
        }
    }

    const saveDesignSettings = async () => {
        try {
            setSaving(true)
            const token = await getToken()
            await axios.post('/api/store/appearance/sections',
                designSettings,
                { headers: { Authorization: `Bearer ${token}` } }
            )
            toast.success('Home design settings saved successfully')
        } catch (error) {
            toast.error('Failed to save design settings')
            console.error(error)
        } finally {
            setSaving(false)
        }
    }

    const selectedIdSet = useMemo(
        () => new Set(selectedProducts.map(normalizeProductId)),
        [selectedProducts]
    )

    const arrangedById = useMemo(() => {
        const map = new Map()
        for (const product of arrangedProducts) {
            const id = normalizeProductId(product)
            if (id) map.set(id, product)
        }
        return map
    }, [arrangedProducts])

    const layoutSlots = useMemo(() => {
        const perRow = Number(designSettings.homeMenuCategories?.itemsPerRow || 5)
        const rows = designSettings.homeMenuCategories?.style === 'carousel'
            ? 1
            : Number(designSettings.homeMenuCategories?.rows || 2)
        return Math.max(1, Math.min(40, perRow * rows))
    }, [designSettings.homeMenuCategories])

    const catalogById = useMemo(() => {
        const map = new Map(arrangedById)
        for (const product of products) {
            const id = normalizeProductId(product)
            if (id) map.set(id, product)
        }
        for (const product of previewProducts) {
            const id = normalizeProductId(product)
            if (id) map.set(id, product)
        }
        return map
    }, [arrangedById, previewProducts, products])

    const customerRankById = useMemo(() => {
        const ranks = new Map()
        let position = 0
        for (const id of selectedProducts) {
            const product = catalogById.get(id)
            if (product && product.inStock === false) continue
            position += 1
            ranks.set(id, position)
        }
        return ranks
    }, [catalogById, selectedProducts])

    const sourceSummary = sourceMode === 'manual'
        ? `${selectedProducts.length} selected`
        : sourceMode === 'category'
            ? `${selectedCategoryIds.length} categories`
            : sourceMode === 'brand'
                ? `${selectedBrands.length} brands`
                : 'Auto from latest'

    const customerProductIds = selectedProducts.filter((id) => customerRankById.has(id))
    const rotatePageCount = Math.max(1, Math.ceil(customerProductIds.length / layoutSlots) || 1)
    const rotatePage = sourceMode === 'manual' && rotateHours > 0 && customerProductIds.length > layoutSlots
        ? Math.floor(Date.now() / (rotateHours * 60 * 60 * 1000)) % rotatePageCount
        : 0
    const previewStart = rotatePage * layoutSlots
    const previewItems = sourceMode === 'manual'
        ? customerProductIds
            .slice(previewStart, previewStart + layoutSlots)
            .map((id) => catalogById.get(id))
            .filter(Boolean)
        : products.filter((product) => product?.inStock !== false).slice(0, layoutSlots)

    if (loading) {
        return <PageSkeleton />
    }

    return (
        <div className="-mx-3 -mt-3 min-h-full w-full max-w-full overflow-x-hidden bg-white pb-16 sm:-mx-4 sm:-mt-4 lg:-mx-5 lg:-mt-5">
            {/* Header */}
            <div className="border-b border-slate-200 bg-white">
                <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-6">
                    <div>
                        <Link
                            href="/store/customize"
                            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900"
                        >
                            <ArrowLeft size={16} />
                            Customize
                        </Link>
                        <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                            <Sparkles size={14} />
                            Storefront
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            Section 1 - home page
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Configure your featured section title, product source, and layout.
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
                            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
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
                {activeTab === 'products' && (
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] xl:gap-8">
                        {/* Left panel — settings */}
                        <div className="space-y-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-7rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
                            {/* Live preview */}
                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <Eye size={14} />
                                    Storefront preview
                                </div>
                                <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-violet-900 p-5 text-white">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">English</p>
                                    <p className="text-lg font-bold leading-tight">{featuredSectionTitle || 'Section title'}</p>
                                    <p className="mt-1 text-sm text-white/70">{featuredSectionSubtitle || 'Section subtitle'}</p>
                                    <div className="mt-4 border-t border-white/10 pt-3">
                                        <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Arabic</p>
                                        <p dir="rtl" lang="ar" className="mt-1 text-lg font-bold leading-tight">
                                            {featuredSectionTitleAr || 'عنوان القسم'}
                                        </p>
                                        <p dir="rtl" lang="ar" className="mt-1 text-sm text-white/70">
                                            {featuredSectionSubtitleAr || 'وصف القسم'}
                                        </p>
                                    </div>
                                    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                                        {(previewItems.length ? previewItems : [1, 2, 3, 4, 5]).map((item, index) => (
                                            <div
                                                key={typeof item === 'object' ? item._id : index}
                                                className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/20"
                                            >
                                                {typeof item === 'object' ? (
                                                    <>
                                                        <span className="absolute left-1 top-1 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[9px] font-semibold text-white">
                                                            {sourceMode === 'manual' ? previewStart + index + 1 : index + 1}
                                                        </span>
                                                        <ProductThumb product={item} size={52} />
                                                    </>
                                                ) : (
                                                    <div className="h-full w-full animate-pulse bg-white/10" />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    <p className="mt-3 text-[11px] text-white/50">
                                        {sourceMode === 'manual'
                                            ? `Customers see positions ${previewStart + 1}–${previewStart + previewItems.length} now. 1 is first in your list.`
                                            : 'Customers see this automatic list until you switch to Manual.'}
                                    </p>
                                    <p className="mt-1 text-[11px] text-white/50">
                                        {designSettings.homeMenuCategories?.style === 'carousel' ? 'carousel' : 'grid'} ·{' '}
                                        {designSettings.homeMenuCategories?.itemsPerRow || 5}
                                        {designSettings.homeMenuCategories?.style === 'carousel'
                                            ? ' cards visible'
                                            : ` per row · ${designSettings.homeMenuCategories?.rows || 2} rows`}
                                    </p>
                                </div>
                            </div>

                            {/* Section copy */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-sm font-semibold text-slate-900">Section copy</h2>
                                    <button
                                        type="button"
                                        onClick={translateFeaturedCopyToArabic}
                                        disabled={translatingCopy}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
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
                                            value={featuredSectionTitle}
                                            onChange={(e) => setFeaturedSectionTitle(e.target.value)}
                                            placeholder="Top picks for you"
                                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-slate-500">Subtitle (English)</label>
                                        <textarea
                                            value={featuredSectionSubtitle}
                                            onChange={(e) => setFeaturedSectionSubtitle(e.target.value)}
                                            placeholder="Grab the best deals before they're gone!"
                                            rows={2}
                                            className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-slate-500">Title (Arabic)</label>
                                        <input
                                            type="text"
                                            dir="rtl"
                                            lang="ar"
                                            value={featuredSectionTitleAr}
                                            onChange={(e) => setFeaturedSectionTitleAr(e.target.value)}
                                            placeholder="عنوان القسم"
                                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-slate-500">Subtitle (Arabic)</label>
                                        <textarea
                                            dir="rtl"
                                            lang="ar"
                                            value={featuredSectionSubtitleAr}
                                            onChange={(e) => setFeaturedSectionSubtitleAr(e.target.value)}
                                            placeholder="وصف القسم"
                                            rows={2}
                                            className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Product source */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                                <h2 className="mb-4 text-sm font-semibold text-slate-900">Product source</h2>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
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
                                                        ? 'border-violet-300 bg-violet-50 ring-2 ring-violet-200'
                                                        : 'border-slate-200 bg-white hover:border-slate-300'
                                                }`}
                                            >
                                                <Icon size={16} className={active ? 'text-violet-600' : 'text-slate-400'} />
                                                <p className={`mt-2 text-sm font-semibold ${active ? 'text-violet-900' : 'text-slate-800'}`}>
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
                                                                checked ? 'bg-violet-100 text-violet-900' : 'bg-white text-slate-700 hover:bg-slate-100'
                                                            }`}
                                                            style={{ paddingLeft: `${8 + category.depth * 12}px` }}
                                                        >
                                                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                                                checked ? 'border-violet-500 bg-violet-500 text-white' : 'border-slate-300'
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

                                {sourceMode === 'brand' && (
                                    <div className="mt-4">
                                        <label className="mb-2 block text-xs font-medium text-slate-500">Brands</label>
                                        <input
                                            type="text"
                                            value={brandSearch}
                                            onChange={(e) => setBrandSearch(e.target.value)}
                                            placeholder="Search brands"
                                            className="mb-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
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
                                                            onClick={() => setSelectedBrands((prev) => (
                                                                prev.some((item) => item.toLowerCase() === brand.toLowerCase())
                                                                    ? prev.filter((item) => item.toLowerCase() !== brand.toLowerCase())
                                                                    : [...prev, brand]
                                                            ))}
                                                            className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition ${
                                                                checked ? 'bg-violet-100 text-violet-900' : 'bg-white text-slate-700 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                                                checked ? 'border-violet-500 bg-violet-500 text-white' : 'border-slate-300'
                                                            }`}>
                                                                {checked ? <Check size={10} /> : null}
                                                            </span>
                                                            {brand}
                                                        </button>
                                                    )
                                                })
                                            )}
                                        </div>
                                        <p className="mt-1.5 text-[11px] text-slate-400">Select one or more brands</p>
                                    </div>
                                )}

                                {sourceMode === 'latest' && (
                                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-900">
                                        Newest products appear automatically. Manual selection is ignored.
                                    </div>
                                )}
                            </div>

                            {/* Layout */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                                <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                                    <LayoutGrid size={16} />
                                    Layout
                                </h2>
                                <div className="space-y-3">
                                    <div>
                                        <label className="mb-1.5 block text-xs font-medium text-slate-500">Display style</label>
                                        <select
                                            value={designSettings.homeMenuCategories.style === 'carousel' ? 'carousel' : 'grid'}
                                            onChange={(e) => {
                                                const nextStyle = e.target.value === 'carousel' ? 'carousel' : 'grid'
                                                setDesignSettings({
                                                    ...designSettings,
                                                    homeMenuCategories: {
                                                        ...designSettings.homeMenuCategories,
                                                        style: nextStyle,
                                                        ...(nextStyle === 'carousel' ? { rows: 1 } : {}),
                                                    },
                                                })
                                            }}
                                            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                        >
                                            <option value="grid">Grid</option>
                                            <option value="carousel">Carousel</option>
                                        </select>
                                    </div>
                                    <div className={`grid gap-3 ${designSettings.homeMenuCategories.style === 'carousel' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                                        <div>
                                            <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-500">
                                                <Columns3 size={12} />
                                                {designSettings.homeMenuCategories.style === 'carousel' ? 'Cards visible' : 'Per row'}
                                            </label>
                                            <input
                                                type="number"
                                                min="1"
                                                max="10"
                                                value={designSettings.homeMenuCategories.itemsPerRow}
                                                onChange={(e) => setDesignSettings({
                                                    ...designSettings,
                                                    homeMenuCategories: {
                                                        ...designSettings.homeMenuCategories,
                                                        itemsPerRow: parseInt(e.target.value, 10) || 5,
                                                    },
                                                })}
                                                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                            />
                                        </div>
                                        {designSettings.homeMenuCategories.style !== 'carousel' && (
                                            <div>
                                                <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-slate-500">
                                                    <Rows3 size={12} />
                                                    Rows
                                                </label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="6"
                                                    value={designSettings.homeMenuCategories.rows || 2}
                                                    onChange={(e) => setDesignSettings({
                                                        ...designSettings,
                                                        homeMenuCategories: {
                                                            ...designSettings.homeMenuCategories,
                                                            rows: parseInt(e.target.value, 10) || 2,
                                                        },
                                                    })}
                                                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                                />
                                            </div>
                                        )}
                                    </div>
                                    {sourceMode === 'manual' ? (
                                        <div className="rounded-xl border border-violet-100 bg-violet-50 px-3 py-3">
                                            <label className="mb-1.5 block text-xs font-medium text-violet-900">
                                                Change to the next {layoutSlots}
                                            </label>
                                            <select
                                                value={rotateHours}
                                                onChange={(event) => setRotateHours(Number(event.target.value) || 0)}
                                                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                            >
                                                <option value={0}>Stay on the first {layoutSlots}</option>
                                                <option value={1}>Every 1 hour</option>
                                                <option value={2}>Every 2 hours</option>
                                                <option value={4}>Every 4 hours</option>
                                                <option value={6}>Every 6 hours</option>
                                                <option value={12}>Every 12 hours</option>
                                                <option value={24}>Every 24 hours</option>
                                            </select>
                                            <p className="mt-2 text-[11px] leading-relaxed text-violet-800">
                                                {layoutSlots} show at a time ({designSettings.homeMenuCategories?.itemsPerRow || 5} per row
                                                {designSettings.homeMenuCategories?.style === 'carousel' ? '' : ` × ${designSettings.homeMenuCategories?.rows || 2} rows`}).
                                                {' '}Position 1 is first, then 2. You selected {selectedProducts.length}.
                                                {rotateHours > 0 && customerProductIds.length > layoutSlots
                                                    ? ` After ${rotateHours} hour${rotateHours === 1 ? '' : 's'}, customers see the next ${layoutSlots}.`
                                                    : ' They keep seeing the first set until you turn on a change time.'}
                                            </p>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        {/* Right panel — product picker */}
                        <div className="min-w-0">
                            {sourceMode === 'manual' ? (
                                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                    <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
                                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                            <div>
                                                <h2 className="text-base font-semibold text-slate-900">
                                                    {pickerView === 'arrange' ? 'Arrange selected' : 'Select products'}
                                                </h2>
                                                <p className="text-xs text-slate-500">
                                                    {selectedProducts.length} selected · {pagination.total} total products
                                                    {pickerView === 'arrange' ? ' · drag to set 1st, 2nd, and the rest' : ' · the number is the customer position'}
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
                                                        onClick={() => setPickerView('arrange')}
                                                        disabled={!selectedProducts.length}
                                                        className={`px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                                            pickerView === 'arrange'
                                                                ? 'bg-slate-900 text-white'
                                                                : 'bg-white text-slate-700 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        Arrange selected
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

                                        {pickerView === 'catalog' ? (
                                            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px] lg:grid-cols-[1fr_200px]">
                                                <div className="relative">
                                                    <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search name or SKU..."
                                                        value={searchQuery}
                                                        onChange={(e) => setSearchQuery(e.target.value)}
                                                        className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                                    />
                                                </div>
                                                <select
                                                    value={sortBy}
                                                    onChange={(e) => {
                                                        setSortBy(e.target.value)
                                                        setPagination((current) => ({ ...current, page: 1 }))
                                                    }}
                                                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                                >
                                                    <option value="name">Name A–Z</option>
                                                    <option value="price">Price low–high</option>
                                                    <option value="newest">Newest first</option>
                                                </select>
                                            </div>
                                        ) : (
                                            <p className="mt-3 text-xs text-slate-500">
                                                Position 1 is the first product customers see, then 2, then 3. Drag to change that order, then click Save changes. Out of stock products are skipped on the home page.
                                            </p>
                                        )}
                                    </div>

                                    <div className="relative p-4 sm:p-6">
                                        {pickerView === 'arrange' ? (
                                            arrangeLoading && arrangedProducts.length === 0 ? (
                                                <div className="flex items-center justify-center py-20">
                                                    <Loader size={28} className="animate-spin text-violet-500" />
                                                </div>
                                            ) : selectedProducts.length === 0 || arrangedProducts.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center py-16 text-center">
                                                    <Package size={40} className="text-slate-300" />
                                                    <p className="mt-3 text-sm font-medium text-slate-600">No selected products to arrange</p>
                                                    <p className="text-xs text-slate-400">Switch to Catalog and pick products that are in the catalog now</p>
                                                </div>
                                            ) : (
                                                <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 ${dragProductId ? 'select-none' : ''}`}>
                                                    {selectedProducts.map((id) => {
                                                        const product = arrangedById.get(id) || previewCacheRef.current.get(id)
                                                        if (!product) return null
                                                        const isDragging = dragProductId === id
                                                        return (
                                                            <motion.div
                                                                key={id}
                                                                layout
                                                                data-arrange-id={id}
                                                                transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.6 }}
                                                                onPointerDown={(event) => startArrangeDrag(event, id)}
                                                                onPointerMove={updateArrangeDrag}
                                                                onPointerUp={endArrangeDrag}
                                                                onPointerCancel={endArrangeDrag}
                                                                className={`group relative cursor-grab touch-none rounded-2xl border bg-white p-3 text-left active:cursor-grabbing ${
                                                                    isDragging
                                                                        ? 'opacity-30 shadow-none'
                                                                        : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                                                                }`}
                                                            >
                                                                <span className="absolute left-2 top-2 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
                                                                    {customerRankById.get(id) || '–'}
                                                                </span>
                                                                <div
                                                                    className="absolute right-2 top-2 flex items-center gap-1"
                                                                    onPointerDown={(event) => event.stopPropagation()}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => moveSelectedToTop(id)}
                                                                        className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-violet-300 hover:text-violet-600"
                                                                        title="Move to top"
                                                                        aria-label={`Move ${product.name} to top`}
                                                                    >
                                                                        <ChevronsUp size={12} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => removeSelectedProduct(id)}
                                                                        className="rounded-full border border-slate-200 bg-white p-1 text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                                                                        title="Remove from section"
                                                                        aria-label={`Remove ${product.name}`}
                                                                    >
                                                                        <X size={12} />
                                                                    </button>
                                                                    <span className="rounded-full border border-slate-200 bg-white p-1 text-slate-400" title="Drag to reorder">
                                                                        <GripVertical size={12} />
                                                                    </span>
                                                                </div>

                                                                <div className="mb-3 mt-4 flex justify-center">
                                                                    {product ? (
                                                                        <ProductThumb product={product} size={88} />
                                                                    ) : (
                                                                        <div className="flex h-[88px] w-[88px] items-center justify-center rounded-xl bg-slate-100 text-slate-300">
                                                                            <Package size={24} />
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
                                                                    {product?.name || `Product ${id.slice(-6)}`}
                                                                </p>
                                                                {product?.sku ? (
                                                                    <p className="mt-1 truncate text-[10px] text-slate-400">{product.sku}</p>
                                                                ) : null}
                                                                <div className="mt-2 text-sm font-bold text-slate-900">
                                                                    {currency}{Number(product?.price || 0).toFixed(0)}
                                                                </div>
                                                            </motion.div>
                                                        )
                                                    })}
                                                    {dragProductId ? (
                                                        <div
                                                            className="pointer-events-none fixed z-[80] w-[148px] rounded-2xl border border-violet-300 bg-white p-3 shadow-2xl ring-2 ring-violet-200"
                                                            style={{
                                                                left: dragPoint.x - dragOffsetRef.current.x,
                                                                top: dragPoint.y - dragOffsetRef.current.y,
                                                                transform: 'scale(1.04) rotate(-1.5deg)',
                                                            }}
                                                        >
                                                            {(() => {
                                                                const product = arrangedById.get(dragProductId)
                                                                    || previewCacheRef.current.get(dragProductId)
                                                                if (!product) return null
                                                                return (
                                                                    <>
                                                                        <div className="mb-3 flex justify-center">
                                                                            <ProductThumb product={product} size={88} />
                                                                        </div>
                                                                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-800">
                                                                            {product.name}
                                                                        </p>
                                                                        <div className="mt-2 text-sm font-bold text-slate-900">
                                                                            {currency}{Number(product.price || 0).toFixed(0)}
                                                                        </div>
                                                                    </>
                                                                )
                                                            })()}
                                                        </div>
                                                    ) : null}
                                                </div>
                                            )
                                        ) : productsLoading ? (
                                            <div className="flex items-center justify-center py-20">
                                                <Loader size={28} className="animate-spin text-violet-500" />
                                            </div>
                                        ) : products.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                                <Package size={40} className="text-slate-300" />
                                                <p className="mt-3 text-sm font-medium text-slate-600">No products found</p>
                                                <p className="text-xs text-slate-400">Try a different search term</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                                                {products.map((product) => {
                                                    const productId = normalizeProductId(product)
                                                    const isSelected = selectedIdSet.has(productId)
                                                    return (
                                                        <button
                                                            key={productId}
                                                            type="button"
                                                            onClick={() => toggleProduct(productId)}
                                                            className={`group relative rounded-2xl border p-3 text-left transition ${
                                                                isSelected
                                                                    ? 'border-violet-400 bg-violet-50/60 ring-2 ring-violet-200'
                                                                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                                                            }`}
                                                        >
                                                            {customerRankById.get(productId) ? (
                                                                <span className="absolute left-2 top-2 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
                                                                    {customerRankById.get(productId)}
                                                                </span>
                                                            ) : null}
                                                            <span className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full border transition ${
                                                                isSelected
                                                                    ? 'border-violet-500 bg-violet-500 text-white'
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
                                                        </button>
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
                                                                    ? 'bg-violet-600 text-white'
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
                                        <h2 className="text-base font-semibold text-slate-900">
                                            {sourceMode === 'category' && 'Category-driven section'}
                                            {sourceMode === 'brand' && 'Brand-driven section'}
                                            {sourceMode === 'latest' && 'Latest products section'}
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            {sourceMode === 'category' && !selectedCategoryIds.length
                                                ? 'Select one or more categories on the left to see their products.'
                                                : sourceMode === 'brand' && !selectedBrands.length
                                                    ? 'Select one or more brands on the left to see matching products.'
                                                    : `${pagination.total} product${pagination.total === 1 ? '' : 's'} will fill this section automatically.`}
                                        </p>
                                    </div>
                                    <div className="p-4 sm:p-6">
                                        {sourceMode === 'category' && !selectedCategoryIds.length ? (
                                            <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                                                <FolderTree size={40} className="text-slate-300" />
                                                <p className="mt-3 text-sm font-medium text-slate-600">No category selected</p>
                                            </div>
                                        ) : sourceMode === 'brand' && !selectedBrands.length ? (
                                            <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                                                <BadgeCheck size={40} className="text-slate-300" />
                                                <p className="mt-3 text-sm font-medium text-slate-600">No brands selected</p>
                                            </div>
                                        ) : productsLoading ? (
                                            <div className="flex items-center justify-center py-20">
                                                <Loader size={28} className="animate-spin text-violet-500" />
                                            </div>
                                        ) : products.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                                <Package size={40} className="text-slate-300" />
                                                <p className="mt-3 text-sm font-medium text-slate-600">No products found</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                                                {products.map((product) => {
                                                    const productId = normalizeProductId(product)
                                                    return (
                                                        <div
                                                            key={productId}
                                                            className="rounded-2xl border border-slate-200 bg-white p-3 text-left"
                                                        >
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
                                    {pagination.totalPages > 1 ? (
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
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'design' && (
                    <div className="space-y-6">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="font-semibold text-slate-900">Category Sliders</h3>
                                    <p className="text-sm text-slate-500">Display product categories in a slider</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={designSettings.categorySliders.enabled}
                                        onChange={(e) => setDesignSettings({
                                            ...designSettings,
                                            categorySliders: { ...designSettings.categorySliders, enabled: e.target.checked },
                                        })}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
                                </label>
                            </div>
                            {designSettings.categorySliders.enabled && (
                                <div className="space-y-4">
                                    <input
                                        type="text"
                                        value={designSettings.categorySliders.title}
                                        onChange={(e) => setDesignSettings({
                                            ...designSettings,
                                            categorySliders: { ...designSettings.categorySliders, title: e.target.value },
                                        })}
                                        placeholder="Section Title"
                                        className="w-full rounded-xl border border-slate-200 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                    />
                                    <textarea
                                        value={designSettings.categorySliders.description}
                                        onChange={(e) => setDesignSettings({
                                            ...designSettings,
                                            categorySliders: { ...designSettings.categorySliders, description: e.target.value },
                                        })}
                                        placeholder="Section Description"
                                        rows="2"
                                        className="w-full rounded-xl border border-slate-200 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-violet-100"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={saveDesignSettings}
                                disabled={saving}
                                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                {saving ? <Loader size={18} className="animate-spin" /> : <Save size={18} />}
                                Save design settings
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
