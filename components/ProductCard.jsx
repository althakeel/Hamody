"use client"

import React, { useEffect, useRef, useState } from 'react'
import Image from '@/components/SafeNextImage'
import Link from 'next/link'
import axios from 'axios'
import { Heart, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'

import { usePathname } from 'next/navigation'
import { useAuth } from '@/lib/useAuth'
import { addToCart, uploadCart, removeFromCart } from '@/lib/features/cart/cartSlice'
import { useStorefrontMarket } from '@/lib/useStorefrontMarket'
import { useStorefrontI18n } from '@/lib/useStorefrontI18n'

import { getLocalizedProductName, limitProductCardName } from '@/lib/displayText'
import { getContentDirection } from '@/lib/storefrontLanguage'
import { PLACEHOLDER_IMAGE as PLACEHOLDER } from '@/lib/mediaUrls'
import {
  getImageUrlAt,
  getProductThumbnailUrl,
  normalizeProductImages,
  resolveCardVideoPreview,
} from '@/lib/productMedia'
import { PRODUCT_CARD_CELL_CLASS, PRODUCT_CARD_SHELL_CLASS } from '@/lib/storefrontCarousel'
import { trackProductAddToCart } from '@/lib/ecommerceTracking'
import { registerItemListImpression, trackSelectItem } from '@/lib/ga4Ecommerce'
import { pushGtmEcommerceEvent } from '@/lib/pushGtmEcommerceEvent'
import { productToGa4Item } from '@/lib/ga4Item'
import { isStorefrontProductInStock } from '@/lib/productVisibility'
import { GTM_EVENTS } from '@/lib/gtmEvents'
import { STORE_CURRENCY } from '@/lib/storeCurrency'
import { getProductPath } from '@/lib/productUrl'
import CurrencySymbol from '@/components/CurrencySymbol'
import NewProductTagBadge from '@/components/NewProductTagBadge'
import { cardImageSrc } from '@/lib/cardImage'

let wishlistIdCache = null
let wishlistLoadPromise = null

function readGuestWishlistIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem('guestWishlist') || '[]')
    return new Set((Array.isArray(parsed) ? parsed : []).map((item) => String(item?.productId || '')).filter(Boolean))
  } catch {
    return new Set()
  }
}

async function loadWishlistIds(user) {
  if (!user) return readGuestWishlistIds()
  if (wishlistIdCache) return wishlistIdCache
  if (!wishlistLoadPromise) {
    wishlistLoadPromise = (async () => {
      try {
        const token = await user.getIdToken?.()
        if (!token) return new Set()
        const { data } = await axios.get('/api/wishlist', {
          headers: { Authorization: `Bearer ${token}` },
        })
        wishlistIdCache = new Set((data.wishlist || []).map((item) => String(item.productId || '')).filter(Boolean))
        return wishlistIdCache
      } catch {
        return new Set()
      } finally {
        wishlistLoadPromise = null
      }
    })()
  }
  return wishlistLoadPromise
}

const parseAmount = (value) => {
  const num = Number(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isNaN(num) ? 0 : num
}

const getSalePrice = (product) => parseAmount(
  product.price ??
  product.salePrice ?? product.sale_price ??
  product.discountedPrice ?? product.discounted_price ??
  product.sellingPrice ?? product.selling_price ??
  product.offerPrice ?? product.offer_price ??
  product.currentPrice ?? product.current_price
)

const getAEDPrice = (product) => parseAmount(
  product.AED ??
  product.mrp ??
  product.compareAtPrice ?? product.compare_at_price ??
  product.originalPrice ?? product.original_price ??
  product.listPrice ?? product.list_price ??
  product.basePrice ?? product.base_price ??
  product.regularPrice ?? product.regular_price
)

const ProductCard = ({
  product,
  priorityImages = false,
  deferImages = false,
  className = '',
  onCardClick,
  compact = false,
  compactDesktopOnly = false,
  itemListId,
  itemListName,
  itemListIndex,
}) => {
  if (!product || typeof product !== 'object') return null
  if (!product.name) return null
  if (!product.slug) return null

  if (
    product.hasOwnProperty('quantity') &&
    product.hasOwnProperty('price') &&
    product.hasOwnProperty('variantOptions')
  ) {
    return null
  }

  if (typeof product.quantity === 'number' && product.quantity > 0 && !product.categories) {
    return null
  }

  if (typeof product._id !== 'string' && typeof product._id !== 'object') {
    return null
  }

  const dispatch = useDispatch()
  const pathname = usePathname()
  const { getToken, user } = useAuth()
  const { market, convertPrice, formatNumber, formatDisplay } = useStorefrontMarket()
  const { t, language } = useStorefrontI18n()
  const productId = String(product._id || '')
  // Subscribe only to this product's qty so cart updates don't re-render every card.
  const itemQuantity = useSelector((state) => {
    const cartEntry = state.cart.cartItems?.[productId]
    if (!cartEntry) return 0
    if (typeof cartEntry === 'number') return cartEntry
    if (typeof cartEntry === 'object' && typeof cartEntry.quantity === 'number') return cartEntry.quantity
    return 0
  })
  const [hovered, setHovered] = useState(false)
  const [showCardVideo, setShowCardVideo] = useState(false)
  const [isCartHydrated, setIsCartHydrated] = useState(false)
  const [imageReady, setImageReady] = useState(priorityImages || !deferImages)
  const [inWishlist, setInWishlist] = useState(false)
  const [wishlistBusy, setWishlistBusy] = useState(false)
  const cardVideoRef = useRef(null)
  const cardRef = useRef(null)

  useEffect(() => {
    setIsCartHydrated(true)
  }, [])

  useEffect(() => {
    if (priorityImages || !deferImages) {
      setImageReady(true)
      return undefined
    }
    const node = cardRef.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setImageReady(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setImageReady(true)
        observer.disconnect()
      },
      { root: null, rootMargin: '480px 0px', threshold: 0 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [deferImages, priorityImages, productId])

  useEffect(() => {
    let cancelled = false
    const syncWishlist = () => {
      loadWishlistIds(user).then((ids) => {
        if (!cancelled) setInWishlist(ids.has(productId))
      })
    }
    const refreshWishlist = () => {
      wishlistIdCache = null
      syncWishlist()
    }
    syncWishlist()
    window.addEventListener('wishlistUpdated', refreshWishlist)
    return () => {
      cancelled = true
      window.removeEventListener('wishlistUpdated', refreshWishlist)
    }
  }, [productId, user])

  useEffect(() => {
    // Skip per-card observers on dense homepage grids unless a list id is provided.
    if (!productId || !itemListId) return undefined
    const node = cardRef.current
    const report = () => {
      registerItemListImpression(product, {
        itemListId,
        itemListName,
        index: itemListIndex,
        pathname,
      })
    }

    if (!node || typeof IntersectionObserver === 'undefined') {
      report()
      return undefined
    }

    let reported = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (reported || !entries.some((entry) => entry.isIntersecting)) return
        reported = true
        report()
        observer.disconnect()
      },
      { rootMargin: '80px 0px', threshold: 0.2 },
    )
    observer.observe(node)
    return () => observer.disconnect()
    // Intentionally keyed by product id — avoid re-firing when parent re-creates the product object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, itemListId, itemListName, itemListIndex, pathname])

  let priceNum = getSalePrice(product)
  let AEDNum = getAEDPrice(product)
  const explicitDiscount = parseAmount(
    product.discountPercent ?? product.discount_percent ??
    product.discountPercentage ?? product.discount_percentage ??
    product.discount
  )

  if (priceNum === 0 && AEDNum > 0 && explicitDiscount > 0) {
    priceNum = +(AEDNum * (1 - explicitDiscount / 100)).toFixed(2)
  }
  if (AEDNum === 0 && priceNum > 0 && explicitDiscount > 0) {
    AEDNum = +(priceNum / (1 - explicitDiscount / 100)).toFixed(2)
  }

  const discount = AEDNum > priceNum && priceNum > 0
    ? Math.round(((AEDNum - priceNum) / AEDNum) * 100)
    : explicitDiscount > 0
      ? Math.round(explicitDiscount)
      : 0

  const livePrice = priceNum > 0 ? priceNum : AEDNum
  const comparePrice = priceNum > 0 && AEDNum > priceNum ? AEDNum : 0
  const convertedPrice = convertPrice(livePrice)
  const convertedAED = convertPrice(comparePrice)
  const isOutOfStock = !isStorefrontProductInStock(product)

  const fallbackName = product.name || product.title || t('common.untitledProduct')
  const productName = getLocalizedProductName(product, language, fallbackName)
  const cardProductName = limitProductCardName(productName)
  const primaryRaw = getProductThumbnailUrl(product)
  const secondaryRaw = getImageUrlAt(product?.images, 1)
  const primaryImage = cardImageSrc(primaryRaw)
  const secondaryImage = cardImageSrc(secondaryRaw)
  const cardPreviewRaw = resolveCardVideoPreview(product)
  const cardPreview = {
    ...cardPreviewRaw,
    imageSrc: cardImageSrc(cardPreviewRaw.imageSrc),
  }
  const hasSecondary = cardPreviewRaw.type === 'image' &&
    secondaryRaw !== PLACEHOLDER &&
    secondaryRaw !== primaryRaw &&
    normalizeProductImages(product.images).length > 1

  useEffect(() => {
    setShowCardVideo(false)
  }, [product._id, cardPreview.type, cardPreview.videoSrc])

  useEffect(() => {
    if (deferImages && !priorityImages && !imageReady) return undefined
    if (cardPreview.type !== 'delayed-video') return undefined

    const video = cardVideoRef.current
    if (!video) return undefined

    let delayTimer

    const startDelayTimer = () => {
      delayTimer = window.setTimeout(() => {
        setShowCardVideo(true)
      }, cardPreview.delayMs)
    }

    if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      startDelayTimer()
    } else {
      video.addEventListener('canplaythrough', startDelayTimer, { once: true })
      video.load()
    }

    return () => {
      if (delayTimer) window.clearTimeout(delayTimer)
      video.removeEventListener('canplaythrough', startDelayTimer)
    }
  }, [cardPreview.type, cardPreview.delayMs, cardPreview.videoSrc, deferImages, imageReady, priorityImages])

  const handleAddToCart = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (isOutOfStock) {
      toast.error(t('common.outOfStock'))
      return
    }
    const unitPrice = Number(priceNum > 0 ? priceNum : product.price || 0)
    trackProductAddToCart({
      product,
      productId: product._id,
      name: product.name || product.title || 'Product',
      price: unitPrice,
      quantity: 1,
      currency: STORE_CURRENCY,
    })
    dispatch(addToCart({
      productId: product._id,
      price: priceNum > 0 ? priceNum : undefined,
    }))
    dispatch(uploadCart({ getToken }))
  }

  const changeQuantity = (event, direction) => {
    event.preventDefault()
    event.stopPropagation()
    const unitPrice = Number(priceNum > 0 ? priceNum : product.price || 0)
    if (direction < 0) {
      pushGtmEcommerceEvent(GTM_EVENTS.REMOVE_FROM_CART, {
        currency: STORE_CURRENCY,
        value: unitPrice,
        items: [productToGa4Item(product, { price: unitPrice, quantity: 1 })],
      })
      dispatch(removeFromCart({ productId: product._id }))
    } else {
      trackProductAddToCart({
        product,
        productId: product._id,
        name: product.name || product.title || 'Product',
        price: unitPrice,
        quantity: 1,
        currency: STORE_CURRENCY,
      })
      dispatch(addToCart({
        productId: product._id,
        price: priceNum > 0 ? priceNum : undefined,
      }))
    }
    dispatch(uploadCart({ getToken }))
  }

  const handleToggleWishlist = async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (wishlistBusy || !productId) return
    setWishlistBusy(true)
    try {
      if (user) {
        const token = await user.getIdToken?.()
        if (!token) return
        await axios.post(
          '/api/wishlist',
          { productId, action: inWishlist ? 'remove' : 'add' },
          { headers: { Authorization: `Bearer ${token}` } },
        )
      } else {
        const guestWishlist = (() => {
          try {
            const parsed = JSON.parse(localStorage.getItem('guestWishlist') || '[]')
            return Array.isArray(parsed) ? parsed : []
          } catch {
            return []
          }
        })()
        if (inWishlist) {
          localStorage.setItem(
            'guestWishlist',
            JSON.stringify(guestWishlist.filter((item) => String(item?.productId || '') !== productId)),
          )
        } else {
          guestWishlist.push({
            productId,
            slug: product?.slug,
            name: product?.name,
            price: product?.price,
            AED: product?.AED,
            images: product?.images,
            discount: product?.discount,
            inStock: product?.inStock,
            addedAt: new Date().toISOString(),
          })
          localStorage.setItem('guestWishlist', JSON.stringify(guestWishlist))
        }
      }
      setInWishlist(!inWishlist)
      wishlistIdCache = null
      window.dispatchEvent(new Event('wishlistUpdated'))
    } catch (error) {
      console.error('Error updating wishlist:', error)
    } finally {
      setWishlistBusy(false)
    }
  }

  const inCart = isCartHydrated && itemQuantity > 0

  const hasCarouselWidth = /flex-\[0_0|flex-shrink-0|shrink-0|w-\[calc|min-w-\[calc|basis-\[calc/.test(className)
  const hasCustomGridWidth = /w-\[calc/.test(className)
  const useCompactLayout = compact && hasCarouselWidth
  const compactAll = useCompactLayout && !compactDesktopOnly
  const imageAspectClass = 'aspect-square w-full shrink-0'
  const cardImageClass = 'object-contain object-center bg-white p-[8%] transition-transform duration-1000 ease-out group-hover:scale-[1.06]'
  const showCardMedia = priorityImages || !deferImages || imageReady
  const imageLoading = priorityImages ? undefined : (deferImages ? 'eager' : 'lazy')

  return (
    <Link
      ref={cardRef}
      href={getProductPath(product)}
      draggable={false}
      onDragStart={(event) => event.preventDefault()}
      onClick={(event) => {
        trackSelectItem(product, {
          itemListId,
          itemListName,
          index: itemListIndex,
          pathname,
        })
        onCardClick?.(event)
      }}
      onMouseEnter={hasSecondary ? () => setHovered(true) : undefined}
      onMouseLeave={hasSecondary ? () => setHovered(false) : undefined}
      className={`group ${PRODUCT_CARD_SHELL_CLASS} ${hasCarouselWidth ? '' : hasCustomGridWidth ? 'min-w-0' : PRODUCT_CARD_CELL_CLASS} ${compactAll ? 'h-full' : ''} ${className}`.trim()}
    >
      <div className={`relative w-full overflow-hidden border border-[#ECE6DE] bg-white transition-colors duration-300 group-hover:border-[#DCCBAF] ${imageAspectClass}`}>
        {showCardMedia && cardPreview.type === 'delayed-video' && !showCardVideo ? (
          <>
            <Image
              src={cardPreview.imageSrc}
              alt={productName}
              fill
              className={cardImageClass}
              sizes="(max-width: 640px) 45vw, (max-width: 768px) 30vw, 14vw"
              quality={priorityImages ? 70 : 65}
              priority={priorityImages}
              fetchPriority={priorityImages ? 'high' : 'auto'}
              loading={imageLoading}
              onError={(e) => {
                const img = e.currentTarget
                if (img.dataset.fallback === '1') {
                  img.src = PLACEHOLDER
                  return
                }
                img.dataset.fallback = '1'
                img.src = cardPreviewRaw.imageSrc || PLACEHOLDER
              }}
            />
            <video
              ref={cardVideoRef}
              src={cardPreview.videoSrc}
              className="pointer-events-none absolute h-0 w-0 opacity-0"
              muted
              playsInline
              preload="none"
              aria-hidden="true"
            />
          </>
        ) : showCardMedia && (cardPreview.type === 'video' || (cardPreview.type === 'delayed-video' && showCardVideo)) ? (
          <video
            ref={cardPreview.type === 'delayed-video' ? cardVideoRef : undefined}
            src={cardPreview.videoSrc}
            className={`absolute inset-0 h-full w-full ${cardImageClass}`}
            muted
            loop
            autoPlay
            playsInline
            preload="metadata"
          />
        ) : showCardMedia ? (
          <>
            <Image
              src={primaryImage}
              alt={productName}
              fill
              className={`${cardImageClass} ${hasSecondary && hovered ? 'opacity-0' : 'opacity-100'}`}
              sizes="(max-width: 640px) 45vw, (max-width: 768px) 30vw, 14vw"
              quality={priorityImages ? 70 : 65}
              priority={priorityImages}
              fetchPriority={priorityImages ? 'high' : 'auto'}
              loading={imageLoading}
              onError={(e) => {
                const img = e.currentTarget
                if (img.dataset.fallback === '1') {
                  img.src = PLACEHOLDER
                  return
                }
                img.dataset.fallback = '1'
                img.src = primaryRaw
              }}
            />
            {hasSecondary && hovered ? (
              <Image
                src={secondaryImage}
                alt=""
                fill
                className={`absolute inset-0 ${cardImageClass}`}
                sizes="(max-width: 640px) 45vw, (max-width: 768px) 30vw, 14vw"
                quality={65}
                loading="lazy"
                onError={(e) => {
                  const img = e.currentTarget
                  if (img.dataset.fallback === '1') {
                    img.src = PLACEHOLDER
                    return
                  }
                  img.dataset.fallback = '1'
                  img.src = secondaryRaw
                }}
              />
            ) : null}
          </>
        ) : null}

        <NewProductTagBadge product={product} size="card" />

        <div
          className="absolute inset-x-0 bottom-[18px] z-20 hidden items-center justify-center gap-2.5 opacity-0 translate-y-4 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 md:[@media(hover:hover)]:flex"
          onClick={(event) => event.preventDefault()}
        >
          {!isOutOfStock ? (
            inCart ? (
              <div className="flex h-[46px] items-center overflow-hidden rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)]">
                <button
                  type="button"
                  onClick={(event) => changeQuantity(event, -1)}
                  className="inline-flex h-[46px] w-9 items-center justify-center transition hover:bg-[#1C1714] hover:text-white"
                  aria-label={itemQuantity === 1 ? 'Remove from cart' : 'Decrease quantity'}
                >
                  {itemQuantity === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
                </button>
                <span className="min-w-4 text-center text-sm font-medium">{itemQuantity}</span>
                <button
                  type="button"
                  onClick={(event) => changeQuantity(event, 1)}
                  className="inline-flex h-[46px] w-9 items-center justify-center transition hover:bg-[#1C1714] hover:text-white"
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToCart}
                className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)] transition hover:border-[#1C1714] hover:bg-[#1C1714] hover:text-white"
                aria-label={t('common.addToCart')}
              >
                <ShoppingBag size={18} strokeWidth={1.3} />
              </button>
            )
          ) : null}
          <button
            type="button"
            onClick={handleToggleWishlist}
            disabled={wishlistBusy}
            className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)] transition hover:border-[#1C1714] hover:bg-[#1C1714] hover:text-white disabled:opacity-60"
            aria-label={t('product.addToWishlist')}
            aria-pressed={inWishlist}
          >
            <Heart size={18} strokeWidth={1.3} fill={inWishlist ? 'currentColor' : 'none'} className={inWishlist ? 'text-[#B3261E]' : ''} />
          </button>
        </div>

        <div className="md:[@media(hover:hover)]:hidden" onClick={(event) => event.preventDefault()}>
          <button
            type="button"
            onClick={handleToggleWishlist}
            disabled={wishlistBusy}
            className="absolute end-2 top-2 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)] disabled:opacity-60"
            aria-label={t('product.addToWishlist')}
            aria-pressed={inWishlist}
          >
            <Heart size={15} strokeWidth={1.3} fill={inWishlist ? 'currentColor' : 'none'} className={inWishlist ? 'text-[#B3261E]' : ''} />
          </button>
          {!isOutOfStock ? (
            inCart ? (
              <div className="absolute bottom-2 end-2 z-20 flex h-9 items-center overflow-hidden rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)]">
                <button
                  type="button"
                  onClick={(event) => changeQuantity(event, -1)}
                  className="inline-flex h-9 w-7 items-center justify-center"
                  aria-label={itemQuantity === 1 ? 'Remove from cart' : 'Decrease quantity'}
                >
                  {itemQuantity === 1 ? <Trash2 size={13} /> : <Minus size={13} />}
                </button>
                <span className="min-w-3 text-center text-xs font-medium">{itemQuantity}</span>
                <button
                  type="button"
                  onClick={(event) => changeQuantity(event, 1)}
                  className="inline-flex h-9 w-7 items-center justify-center"
                  aria-label="Increase quantity"
                >
                  <Plus size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToCart}
                className="absolute bottom-2 end-2 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#ECE6DE] bg-white text-[#1C1714] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.35)]"
                aria-label={t('common.addToCart')}
              >
                <ShoppingBag size={15} strokeWidth={1.3} />
              </button>
            )
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-1">
        <h3
          className="min-w-0 overflow-hidden text-start text-[12.5px] font-medium uppercase leading-[18px] tracking-normal text-[#1C1714]"
          title={productName}
        >
          <bdi
            dir={getContentDirection(productName)}
            className="block truncate"
          >
            {cardProductName}
          </bdi>
        </h3>
        {livePrice > 0 ? (
          <span dir="ltr" className="inline-flex items-baseline gap-0.5 text-[14px] font-medium leading-[22px] text-[#1C1714]">
            <CurrencySymbol currency={market.currency} />
            <span>{formatDisplay(convertedPrice, language)}</span>
          </span>
        ) : null}
        {isOutOfStock ? (
          <p className="text-[11px] font-medium text-[#6F655D]">{t('common.outOfStock')}</p>
        ) : null}
      </div>
    </Link>
  )
}

export default ProductCard
