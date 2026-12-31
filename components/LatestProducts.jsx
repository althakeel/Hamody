'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ProductCard from '@/components/ProductCard'
import { HOME_BANNER_COLUMN_CLASS, HOME_SECTION_CLASS, HOME_SECTION_TITLE_CLASS } from '@/lib/storefrontCarousel'
import { HomeProductCardSkeleton } from '@/components/home/HomeSectionSkeletons'
import { localizeField } from '@/lib/storefrontLanguage'
import { useStorefrontI18n } from '@/lib/useStorefrontI18n'
import { FEATURED_RAIL_MAX, clampFeaturedColumns, clampFeaturedRows } from '@/lib/featuredProductLimit'
import { filterStorefrontInStockProducts, sortTraditionalFirst } from '@/lib/productVisibility'

const GLIDE_MS = 760
const DRAG_THRESHOLD = 8
const RAIL_PRODUCT_LIMIT = FEATURED_RAIL_MAX

function normalizeLayoutStyle(style) {
  if (style === 'carousel' || style === 'horizontal') return 'carousel'
  return 'grid'
}

function easeInOutCubic(progress) {
  return progress < 0.5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function clampScrollLeft(track, value) {
  const max = Math.max(0, track.scrollWidth - track.clientWidth)
  const rtl = getComputedStyle(track).direction === 'rtl'
  return rtl ? Math.min(0, Math.max(-max, value)) : Math.max(0, Math.min(max, value))
}

function featuredRailCardClass(columns) {
  const desktop = clampFeaturedColumns(columns)
  const desktopGap = (desktop - 1) * 0.75
  return [
    'w-[calc((100%_-_0.75rem)_/_2)] max-w-[calc((100%_-_0.75rem)_/_2)] flex-[0_0_calc((100%_-_0.75rem)_/_2)]',
    'sm:w-[calc((100%_-_1.5rem)_/_3)] sm:max-w-[calc((100%_-_1.5rem)_/_3)] sm:flex-[0_0_calc((100%_-_1.5rem)_/_3)]',
    `lg:w-[calc((100%_-_${desktopGap}rem)_/_${desktop})] lg:max-w-[calc((100%_-_${desktopGap}rem)_/_${desktop})] lg:flex-[0_0_calc((100%_-_${desktopGap}rem)_/_${desktop})]`,
    'shrink-0 grow-0 select-none snap-start',
  ].join(' ')
}

function ArrowButton({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center border border-[#D9CDBF] bg-white text-[#1C1714] transition hover:border-[#1C1714] disabled:cursor-default disabled:opacity-35"
    >
      {children}
    </button>
  )
}

const BestSelling = ({
  initialProducts = null,
  initialLayout = null,
  sectionTitle = '',
  sectionTitleAr = '',
  sectionDescription = '',
  sectionDescriptionAr = '',
}) => {
  const hasInitialProducts = Array.isArray(initialProducts) && initialProducts.length > 0
  const { language, isArabic, t } = useStorefrontI18n()
  const [sectionCopy, setSectionCopy] = useState({
    sectionTitle,
    sectionTitleAr,
    sectionDescription,
    sectionDescriptionAr,
  })
  const [featuredProducts, setFeaturedProducts] = useState(hasInitialProducts ? initialProducts : [])
  const [isLoading, setIsLoading] = useState(!hasInitialProducts)
  const [error, setError] = useState(null)
  const [layoutSettings, setLayoutSettings] = useState(() => {
    const homeMenu = initialLayout || {}
    return {
      style: normalizeLayoutStyle(homeMenu.style),
      itemsPerRow: clampFeaturedColumns(homeMenu.itemsPerRow),
      rows: clampFeaturedRows(homeMenu.rows),
    }
  })
  const fetchControllerRef = useRef(null)
  const retryTimerRef = useRef(null)
  const featuredProductsLengthRef = useRef(hasInitialProducts ? initialProducts.length : 0)
  const trackRef = useRef(null)
  const glideRafRef = useRef(0)
  const dragRef = useRef({
    pointerId: null,
    startX: 0,
    startY: 0,
    startScroll: 0,
    dragging: false,
    moved: false,
  })
  const suppressClickRef = useRef(false)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const fetchFeaturedAndSectionText = useCallback(async () => {
      fetchControllerRef.current?.abort()
      const controller = new AbortController()
      fetchControllerRef.current = controller
      const shouldShowSectionLoader = featuredProductsLengthRef.current === 0

      try {
        if (shouldShowSectionLoader) {
          setIsLoading(true)
        }
        setError(null)

        const noStore = { 'Cache-Control': 'no-cache', Pragma: 'no-cache' }
        const [{ data: featuredData }, { data: appearanceData }] = await Promise.all([
          axios.get('/api/store/featured-products', {
            params: { includeProducts: true, limit: RAIL_PRODUCT_LIMIT, fresh: Date.now() },
            headers: noStore,
            signal: controller.signal,
            timeout: 15000
          }),
          axios.get('/api/store/appearance/sections/public', {
            params: { fresh: Date.now() },
            headers: noStore,
            signal: controller.signal,
            timeout: 10000
          }).catch(() => ({ data: {} }))
        ])

        if (controller.signal.aborted) return

        const homeMenu = appearanceData?.homeMenuCategories || {}
        setLayoutSettings((prev) => ({
          style: normalizeLayoutStyle(homeMenu.style) || prev.style,
          itemsPerRow: clampFeaturedColumns(
            featuredData?.columns ?? homeMenu.itemsPerRow,
            prev.itemsPerRow,
          ),
          rows: clampFeaturedRows(featuredData?.rows ?? homeMenu.rows, prev.rows),
        }))

        setSectionCopy({
          sectionTitle: featuredData?.sectionTitle || '',
          sectionTitleAr: featuredData?.sectionTitleAr || '',
          sectionDescription: featuredData?.sectionDescription || '',
          sectionDescriptionAr: featuredData?.sectionDescriptionAr || '',
        })

        const resolvedProducts = filterStorefrontInStockProducts(
          (Array.isArray(featuredData.products) ? featuredData.products : [])
            .filter((product) => product?.published !== false)
        )
        if (resolvedProducts.length > 0) {
          featuredProductsLengthRef.current = resolvedProducts.length
          setFeaturedProducts(sortTraditionalFirst(resolvedProducts))
          return
        }

        if (featuredProductsLengthRef.current > 0) return

        const productIds = featuredData.productIds || []

        if (!productIds.length) {
          setFeaturedProducts([])
          setIsLoading(false)
          return
        }

        const { data: productsData } = await axios.post('/api/products/batch', { productIds }, {
          signal: controller.signal,
          timeout: 15000
        })
        if (controller.signal.aborted) return
        const products = filterStorefrontInStockProducts(productsData.products || [])
        if (!products.length && featuredProductsLengthRef.current > 0) return

        featuredProductsLengthRef.current = products.length
        setFeaturedProducts(sortTraditionalFirst(products))
      } catch (err) {
        if (axios.isCancel(err) || err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') {
          return
        }

        if (process.env.NODE_ENV !== 'production') {
          console.warn('Failed to load featured products', err)
        }

        if (featuredProductsLengthRef.current === 0) {
          retryTimerRef.current = setTimeout(() => {
            fetchFeaturedAndSectionText()
          }, 3000)
          return
        }

        setError('Could not load featured products')
      } finally {
        if (fetchControllerRef.current === controller) {
          fetchControllerRef.current = null
          if (!controller.signal.aborted) {
            setIsLoading(false)
          }
        }
      }
    }, [])

  useEffect(() => {
    return () => {
      fetchControllerRef.current?.abort()
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current)
    }
  }, [])

  useEffect(() => {
    fetchFeaturedAndSectionText()
  }, [fetchFeaturedAndSectionText])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const applyLivePayload = (payload) => {
      const nextLayout = payload?.layout
      if (nextLayout && typeof nextLayout === 'object') {
        setLayoutSettings((prev) => ({
          style: normalizeLayoutStyle(nextLayout.style) || prev.style,
          itemsPerRow: clampFeaturedColumns(nextLayout.itemsPerRow, prev.itemsPerRow),
          rows: clampFeaturedRows(nextLayout.rows, prev.rows),
        }))
      }
    }

    const handleStorage = (event) => {
      if (event.key !== 'featuredSectionLive' || !event.newValue) return
      try {
        applyLivePayload(JSON.parse(event.newValue))
      } catch {
        // ignore malformed storage payload
      }
    }

    const handleLiveUpdate = (event) => {
      applyLivePayload(event?.detail)
      fetchFeaturedAndSectionText()
    }

    try {
      const cached = window.localStorage.getItem('featuredSectionLive')
      if (cached) applyLivePayload(JSON.parse(cached))
    } catch {
      // ignore malformed cache
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener('featuredSectionLiveUpdate', handleLiveUpdate)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('featuredSectionLiveUpdate', handleLiveUpdate)
    }
  }, [fetchFeaturedAndSectionText])

  const visibleProducts = featuredProducts
  const railLoading = isLoading && featuredProducts.length === 0
  const desktopColumns = clampFeaturedColumns(layoutSettings.itemsPerRow)
  const desktopRows = clampFeaturedRows(layoutSettings.rows)
  const cardClassName = featuredRailCardClass(desktopColumns)
  const displayTitle = localizeField(sectionCopy, 'sectionTitle', language)
  const displayDescription = localizeField(sectionCopy, 'sectionDescription', language)
  const viewAllHref = '/best-sellers'
  const PrevIcon = isArabic ? ChevronRight : ChevronLeft
  const NextIcon = isArabic ? ChevronLeft : ChevronRight

  const updateArrowState = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
    const offset = Math.abs(track.scrollLeft)
    setCanScrollPrev(offset > 4)
    setCanScrollNext(offset < maxScroll - 4)
  }, [])

  const stopGlide = useCallback(() => {
    if (glideRafRef.current) {
      cancelAnimationFrame(glideRafRef.current)
      glideRafRef.current = 0
    }
    const track = trackRef.current
    if (track) {
      track.style.scrollSnapType = ''
      track.style.scrollBehavior = ''
    }
  }, [])

  const glideBy = useCallback((delta) => {
    const track = trackRef.current
    if (!track) return
    stopGlide()
    const from = track.scrollLeft
    const to = clampScrollLeft(track, from + delta)
    if (Math.abs(to - from) < 1) {
      updateArrowState()
      return
    }
    if (prefersReducedMotion()) {
      track.scrollLeft = to
      updateArrowState()
      return
    }
    track.style.scrollSnapType = 'none'
    track.style.scrollBehavior = 'auto'
    let startedAt = null
    const step = (timestamp) => {
      if (startedAt === null) startedAt = timestamp
      const progress = Math.min(1, (timestamp - startedAt) / GLIDE_MS)
      track.scrollLeft = from + (to - from) * easeInOutCubic(progress)
      if (progress < 1) {
        glideRafRef.current = requestAnimationFrame(step)
        return
      }
      glideRafRef.current = 0
      track.style.scrollSnapType = ''
      track.style.scrollBehavior = ''
      updateArrowState()
    }
    glideRafRef.current = requestAnimationFrame(step)
  }, [stopGlide, updateArrowState])

  const getStep = useCallback(() => {
    const track = trackRef.current
    if (!track) return 280
    const card = track.firstElementChild
    const styles = window.getComputedStyle(track)
    const gap = parseFloat(styles.columnGap || styles.gap || '12') || 12
    return (card?.getBoundingClientRect().width || track.clientWidth / 2) + gap
  }, [])

  const snapToNearest = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const step = getStep()
    if (step <= 0) return
    const rtl = getComputedStyle(track).direction === 'rtl'
    const offset = Math.abs(track.scrollLeft)
    const index = Math.round(offset / step)
    const target = clampScrollLeft(track, (rtl ? -1 : 1) * index * step)
    glideBy(target - track.scrollLeft)
  }, [getStep, glideBy])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return undefined
    track.scrollLeft = 0
    updateArrowState()
    track.addEventListener('scroll', updateArrowState, { passive: true })
    window.addEventListener('resize', updateArrowState)
    return () => {
      track.removeEventListener('scroll', updateArrowState)
      window.removeEventListener('resize', updateArrowState)
      stopGlide()
    }
  }, [stopGlide, updateArrowState, visibleProducts.length, desktopColumns])

  const scrollByCard = (direction) => {
    if (glideRafRef.current) return
    const track = trackRef.current
    if (!track) return
    const rtl = getComputedStyle(track).direction === 'rtl'
    glideBy(direction * getStep() * (rtl ? -1 : 1))
  }

  const handlePointerDown = (event) => {
    if (event.pointerType === 'touch') return
    if (event.button !== 0) return
    if (event.target.closest('button, input, select, textarea')) return
    const track = trackRef.current
    if (!track) return
    stopGlide()
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: track.scrollLeft,
      dragging: false,
      moved: false,
    }
  }

  const handlePointerMove = (event) => {
    const drag = dragRef.current
    const track = trackRef.current
    if (!track || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.pointerId = null
        return
      }
      drag.dragging = true
      track.style.scrollSnapType = 'none'
      track.style.scrollBehavior = 'auto'
      track.setPointerCapture?.(event.pointerId)
    }
    drag.moved = true
    event.preventDefault()
    track.scrollLeft = clampScrollLeft(track, drag.startScroll - dx)
  }

  const endDrag = (event) => {
    const drag = dragRef.current
    const track = trackRef.current
    if (!track || drag.pointerId !== event.pointerId) return
    if (drag.dragging) {
      try {
        track.releasePointerCapture?.(event.pointerId)
      } catch {
        // Pointer may already be released.
      }
      if (drag.moved) {
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 120)
        snapToNearest()
      } else {
        track.style.scrollSnapType = ''
        track.style.scrollBehavior = ''
      }
    }
    dragRef.current = {
      pointerId: null,
      startX: 0,
      startY: 0,
      startScroll: 0,
      dragging: false,
      moved: false,
    }
  }

  const handleClickCapture = (event) => {
    if (!suppressClickRef.current) return
    event.preventDefault()
    event.stopPropagation()
  }

  if (!isLoading && !error && featuredProducts.length === 0) {
    return null
  }

  return (
    <section aria-label={displayTitle || 'Featured products'} className={`${HOME_SECTION_CLASS} ${HOME_BANNER_COLUMN_CLASS} relative z-10`}>
      <div className="mb-5 flex flex-col gap-4 lg:mb-6 lg:flex-row lg:items-end lg:justify-between">
        {displayTitle || displayDescription ? (
          <div className="min-w-0">
            {displayTitle ? (
              <h2 className={`${HOME_SECTION_TITLE_CLASS} ${displayDescription ? '!mb-1' : '!mb-0'}`}>{displayTitle}</h2>
            ) : null}
            {displayDescription ? <p className="mt-1 text-sm text-slate-500">{displayDescription}</p> : null}
          </div>
        ) : (
          <span />
        )}
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-3 lg:w-auto lg:justify-end">
          <span className="border-b border-[#B8975A] py-1.5 text-[12px] font-medium uppercase text-[#1C1714]">
            {t('footer.bestSellers')}
          </span>
          <div className="ms-auto flex shrink-0 items-center gap-3">
            <Link
              href={viewAllHref}
              className="inline-flex h-8 items-center text-[11px] font-medium uppercase tracking-[0.08em] text-[#1C1714] transition hover:opacity-70"
            >
              {t('product.viewAllLink')}
            </Link>
            <div className="flex items-center gap-1.5">
              <ArrowButton
                label={isArabic ? 'السابق' : 'Previous products'}
                disabled={!canScrollPrev}
                onClick={() => scrollByCard(-1)}
              >
                <PrevIcon size={14} strokeWidth={1.6} />
              </ArrowButton>
              <ArrowButton
                label={isArabic ? 'التالي' : 'Next products'}
                disabled={!canScrollNext}
                onClick={() => scrollByCard(1)}
              >
                <NextIcon size={14} strokeWidth={1.6} />
              </ArrowButton>
            </div>
          </div>
        </div>
      </div>

      {railLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: desktopColumns }).map((_, idx) => (
            <HomeProductCardSkeleton key={idx} className={cardClassName} />
          ))}
        </div>
      ) : visibleProducts.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {isArabic ? 'لا توجد منتجات حالياً' : 'No products right now'}
        </p>
      ) : (
        <div
          ref={trackRef}
          dir={isArabic ? 'rtl' : 'ltr'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={handleClickCapture}
          className="flex w-full min-w-0 cursor-grab items-stretch gap-3 overflow-x-auto pb-1 scrollbar-hide snap-x snap-proximity select-none active:cursor-grabbing"
        >
          {visibleProducts.map((product, index) => (
            <ProductCard
              key={product._id || product.id || index}
              product={product}
              className={cardClassName}
              priorityImages={false}
              deferImages={index >= desktopColumns}
            />
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 text-center text-sm text-red-500">{error}</div>
      )}
    </section>
  )
}

export default BestSelling
