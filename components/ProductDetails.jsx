'use client'

import { StarIcon, HeartIcon, MinusIcon, PlusIcon, ShoppingCartIcon, Trash2, Check, ChevronLeft, ChevronRight, X, Truck } from "lucide-react";
import Image from "@/components/SafeNextImage";
import Link from "next/link";
import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

import { useRouter } from "next/navigation";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";

import { addToCart, removeFromCart, deleteItemFromCart, setCartItemQuantity, setCartEntry, uploadCart } from "@/lib/features/cart/cartSlice";
import {
  findBulkBundleVariant,
  resolveCartLinePricing,
  resolveCartDisplayQuantity,
  resolveBulkBundleCartFromUiQty,
  bundleCartSelectionMatches,
  adjustBundleCartTier,
} from "@/lib/bulkBundleCart";
import {
  buildFbtBundleCartMeta,
  calculateFbtBundleTotal,
  distributeFbtLinePrices,
} from "@/lib/fbtCart";
import { decrementCartItem, incrementCartItem } from "@/lib/bundleCartActions";
import MobileProductActions from "./MobileProductActions";
import ProductNotifyMeForm from "./ProductNotifyMeForm";
import ProductShareButton from "./ProductShareButton";
import ExpandableProductName from "./ExpandableProductName";
import ProductWhatsAppWidget from "./ProductWhatsAppWidget";
import TimeDeliveryBadge from "./TimeDeliveryBadge";
import NewProductTagBadge from "./NewProductTagBadge";
import ProductCard from "./ProductCard";
import ProductPageRelatedSection from "./ProductPageRelatedSection";
import RelatedProductAdCard from "./RelatedProductAdCard";
import ProductDescription from "./ProductDescription";
import ProductCollapsibleText from "./ProductCollapsibleText";
import ButtonLoader from "./ButtonLoader";
import ProductReviewsSection from "./ProductReviewsSection";
import StorefrontActionToast from "./StorefrontActionToast";
import { openAddToCartPopup } from "@/lib/addToCartPopup";
import FastDeliveryInfoPopup from "./FastDeliveryInfoPopup";
import BnplLogo from "./BnplLogo";
import { useAuth } from '@/lib/useAuth';
import { isStorefrontProductInStock, sortStorefrontListing } from '@/lib/productVisibility';
import { readableBadgeTextColor } from '@/lib/productBadgeContrast';
import { trackMetaEvent } from "@/lib/metaPixelClient";
import { trackViewContentDual, trackProductAddToCart } from "@/lib/ecommerceTracking";
import { productToGa4Item } from "@/lib/ga4Item";
import { getStorefrontLocale, formatLocalizedNumber } from '@/lib/storefrontMarket';
import { useStorefrontMarket } from '@/lib/useStorefrontMarket';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { playWishlistFlyAnimation } from '@/lib/wishlistFlyAnimation';
import { isRelatedProductAdActive, normalizeRelatedProductAd } from '@/lib/relatedProductAd';
import { trackCustomerEvent } from '@/lib/trackingClient';
import { pushGtmEcommerceEvent } from '@/lib/pushGtmEcommerceEvent';
import { GTM_EVENTS } from '@/lib/gtmEvents';
import {
  buildProductMediaGallery,
  getProductImageAspectRatioClass,
  getProductImageAspectRatioValue,
  getProductImageAspectRatioFactor,
} from '@/lib/productMedia';
import { cardImageSrc, GALLERY_IMAGE_WIDTH } from '@/lib/cardImage';
import { useHorizontalCarouselDrag } from '@/lib/useHorizontalCarouselDrag';
import { resolveCategoryHref } from '@/lib/categoryTreeUtils';
import { slugifyCategory } from '@/lib/categorySlug';

function parseDisplayedPriceAmount(label) {
  const western = String(label || '')
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/,/g, '')
    .replace(/[^\d.]/g, '');
  const value = Number(western);
  return Number.isFinite(value) ? value : null;
}

function arabicPriceLabelMatches(label, amount) {
  const parsed = parseDisplayedPriceAmount(label);
  if (parsed == null) return false;
  return Math.abs(parsed - Number(amount || 0)) < 0.021;
}

function scrollCarouselToIndex(carousel, index, behavior = 'smooth') {
  if (!carousel) return;
  const offset = Math.max(0, index) * carousel.clientWidth;
  const rtl = getComputedStyle(carousel).direction === 'rtl';
  carousel.scrollTo({
    left: rtl ? -offset : offset,
    behavior,
  });
}

function getCarouselIndexFromScroll(carousel) {
  if (!carousel?.clientWidth) return 0;
  return Math.round(Math.abs(carousel.scrollLeft) / carousel.clientWidth);
}
import { getProductPageHeading, resolveProductCategoryChainFromMap } from '@/lib/productSeo';
import { sanitizeProductRichHtml } from '@/lib/productRichContent';
import { useNavbarColor } from '@/lib/useNavbarColor';
import { getAdjustedDeliveryDate } from '@/lib/deliveryEstimate';
import { fetchShippingSettings } from '@/lib/shipping';
import { getDefaultShippingOption } from '@/lib/shippingOptions';
import ProductVariantPicker from './ProductVariantPicker';
import CurrencySymbol, { AedText, StruckPrice } from './CurrencySymbol';
import {
  buildVariantOptionGroups,
  cartVariantOptionsMatch,
  findVariantBySelectedOptions,
  formatVariantOptionsLabel,
  getVariantStock,
  limitSelectedOptionsToGroups,
  getInitialSelectedOptions,
  getVariantMediaIndex,
  isBulkBundleVariantOption,
  isVariantOptionValueAvailable,
  sanitizeSelectedOptions,
  sanitizeVariantOptionsForCart,
  isMatrixVariant,
  getProductBundleMode,
  formatBundleTierLabel,
  isMatrixVariantProduct,
  getMatrixBundleTiers,
  matchMatrixVariant,
  normalizeSellerVariantOptions,
} from '@/lib/productVariantOptions';
import { getAvailableBundlePacks, isSingleSharedPackPool } from '@/lib/bundleSharedStock';

const MANSORY_NOON_SLUG = 'mansory-special-edition-scooter-sm10';
const MANSORY_NOON_CODE = 'SAVE500';
const MANSORY_NOON_HREF = 'https://www.noon.com/uae-en/mansory-electric-scooter-sm10-special-edition/Z8DD81D65F9B4C82D2DA8Z/p/?o=a2c207db1205b88e';
const MANSORY_JOMLA_HREF = 'https://jomla.ae/en/product/mansory-x10-3-wheel-electric-scooter-speed-up-to-20km-hr-typical-range-to-35km-infoinity-black/';

// Set to true to show the noon / Jomla buttons and the noon offer again.
const SHOW_MANSORY_MARKETPLACES = false;

function isMansoryNoonProduct(product) {
  return SHOW_MANSORY_MARKETPLACES
    && String(product?.slug || '').trim().toLowerCase() === MANSORY_NOON_SLUG;
}

const PLACEHOLDER_IMAGE = 'https://hamody-images.s3.ap-south-1.amazonaws.com/uploads/placeholder.png';
const GALLERY_CROSSFADE = { duration: 0.55, ease: [0.22, 1, 0.36, 1] };

function GalleryMediaLayer({
  item,
  alt,
  sizes,
  imageClassName,
  priority = false,
  onReady,
}) {
  if (item.type === 'video') {
    return (
      <video
        src={item.src}
        poster={item.poster || PLACEHOLDER_IMAGE}
        controls
        playsInline
        preload="metadata"
        className="h-full w-full object-contain bg-white"
        onLoadedData={onReady}
      />
    );
  }

  return (
    <Image
      src={item.src}
      alt={alt}
      fill
      unoptimized
      sizes={sizes}
      quality={75}
      className={imageClassName}
      priority={priority}
      onLoad={onReady}
      onError={(e) => {
        e.currentTarget.src = PLACEHOLDER_IMAGE;
        onReady?.();
      }}
    />
  );
}

function CrossfadeProductMedia({
  mediaKey,
  type = 'image',
  src,
  poster,
  alt,
  sizes,
  imageClassName = 'object-contain bg-white pointer-events-none',
  priority = false,
}) {
  const nextItem = useMemo(() => ({
    mediaKey,
    type,
    src: src || poster || PLACEHOLDER_IMAGE,
    poster: poster || PLACEHOLDER_IMAGE,
  }), [mediaKey, type, src, poster]);

  const [front, setFront] = useState(nextItem);
  const [back, setBack] = useState(null);
  const [frontVisible, setFrontVisible] = useState(true);
  const frontRef = useRef(front);
  const visibleRef = useRef(frontVisible);
  frontRef.current = front;
  visibleRef.current = frontVisible;

  useEffect(() => {
    if (nextItem.mediaKey === frontRef.current.mediaKey) return;
    setBack((prevBack) => (visibleRef.current ? frontRef.current : (prevBack || frontRef.current)));
    setFront(nextItem);
    setFrontVisible(nextItem.type === 'video');
  }, [nextItem]);

  return (
    <>
      {back ? (
        <div className="absolute inset-0">
          <GalleryMediaLayer
            item={back}
            alt={alt}
            sizes={sizes}
            imageClassName={imageClassName}
          />
        </div>
      ) : null}
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: frontVisible ? 1 : 0 }}
        transition={GALLERY_CROSSFADE}
        onAnimationComplete={() => {
          if (frontVisible) setBack(null);
        }}
      >
        <GalleryMediaLayer
          item={front}
          alt={alt}
          sizes={sizes}
          imageClassName={imageClassName}
          priority={priority || front.mediaKey === mediaKey}
          onReady={() => setFrontVisible(true)}
        />
      </motion.div>
    </>
  );
}

const ADD_TO_CART_LOADER_MS = 600;
const ORDER_NOW_LOADER_TIMEOUT_MS = 15000;
const MOBILE_THUMB_GAP = 8;
const MOBILE_THUMB_MIN = 56;
const MOBILE_THUMB_MAX = 72;

function getMobileThumbAvailableWidth(strip) {
  const wrap = strip?.closest?.('.hm-product-mobile-thumbs');
  const frame = wrap?.parentElement?.querySelector?.('.product-mobile-frame')
    || document.querySelector('.product-mobile-frame');
  const available = frame?.clientWidth || wrap?.clientWidth || strip?.clientWidth || 0;
  if (!available) return 0;
  const arrowCount = wrap ? wrap.querySelectorAll('button[aria-label]').length : 0;
  const arrowSpace = arrowCount ? arrowCount * 28 + arrowCount * 8 : 0;
  return Math.max(0, available - arrowSpace);
}

function getMobileThumbLayout(stripWidth, thumbCount) {
  if (!stripWidth || thumbCount < 1) {
    return { size: MOBILE_THUMB_MIN, fit: false, visibleCount: 1 };
  }
  const fitCount = Math.max(
    1,
    Math.floor((stripWidth + MOBILE_THUMB_GAP) / (MOBILE_THUMB_MIN + MOBILE_THUMB_GAP)),
  );
  const visibleCount = Math.min(thumbCount, fitCount);
  const fillSize = (stripWidth - (visibleCount - 1) * MOBILE_THUMB_GAP) / visibleCount;
  if (thumbCount <= fitCount) {
    return {
      size: Math.min(MOBILE_THUMB_MAX, Math.max(MOBILE_THUMB_MIN, fillSize)),
      fit: true,
      visibleCount: thumbCount,
    };
  }
  return {
    size: Math.max(MOBILE_THUMB_MIN, fillSize),
    fit: false,
    visibleCount,
  };
}

function getMobileThumbStartIndex(container, visibleCount) {
  const thumbs = [...(container?.children || [])];
  if (!thumbs.length) return 0;
  const containerRect = container.getBoundingClientRect();
  const rtl = getComputedStyle(container).direction === 'rtl';
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  thumbs.forEach((thumb, index) => {
    const rect = thumb.getBoundingClientRect();
    const distance = rtl
      ? Math.abs(rect.right - containerRect.right)
      : Math.abs(rect.left - containerRect.left);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });
  return Math.max(0, Math.min(bestIndex, Math.max(0, thumbs.length - visibleCount)));
}

function alignMobileThumbStrip(container, activeIndex, visibleCount, smooth = true) {
  const thumbs = [...(container?.children || [])];
  if (!container || !thumbs.length) return;
  const safeVisible = Math.max(1, visibleCount);
  const maxStart = Math.max(0, thumbs.length - safeVisible);
  let startIndex = getMobileThumbStartIndex(container, safeVisible);
  if (activeIndex < startIndex) startIndex = activeIndex;
  if (activeIndex > startIndex + safeVisible - 1) startIndex = activeIndex - safeVisible + 1;
  startIndex = Math.max(0, Math.min(startIndex, maxStart));
  const startThumb = thumbs[startIndex];
  if (!startThumb) return;
  const containerRect = container.getBoundingClientRect();
  const startRect = startThumb.getBoundingClientRect();
  const rtl = getComputedStyle(container).direction === 'rtl';
  const delta = rtl
    ? startRect.right - containerRect.right
    : startRect.left - containerRect.left;
  if (Math.abs(delta) < 1) return;
  container.scrollBy({ left: delta, behavior: smooth ? 'smooth' : 'auto' });
}

function scrollThumbnailInStrip(container, thumb, smooth = true) {
  if (!container || !thumb) return;
  const containerRect = container.getBoundingClientRect();
  const thumbRect = thumb.getBoundingClientRect();
  const vertical = container.scrollHeight > container.clientHeight + 1
    && container.scrollWidth <= container.clientWidth + 1;
  if (vertical) {
    const delta = (thumbRect.top + thumbRect.height / 2) - (containerRect.top + containerRect.height / 2);
    if (Math.abs(delta) < 1) return;
    container.scrollBy({ top: delta, behavior: smooth ? 'smooth' : 'auto' });
    return;
  }
  const delta = (thumbRect.left + thumbRect.width / 2) - (containerRect.left + containerRect.width / 2);
  if (Math.abs(delta) < 1) return;
  container.scrollBy({ left: delta, behavior: smooth ? 'smooth' : 'auto' });
}

const sanitizeDisplayText = (value) => String(value ?? '')
  .replace(/\u00C2\u00A0/g, ' ')
  .replace(/\u00A0/g, ' ')
  .replace(/\u00C2/g, '')
  .replace(/\s+/g, ' ')
  .trim();

// Extract a string URL from a raw image entry (string or object)
const getImageSrc = (image) => {
  if (!image) return null;
  if (typeof image === 'string') return image.trim() || null;
  if (typeof image === 'object') {
    return (
      image.url || image.src || image.path || image.data || null
    );
  }
  return null;
};

// Normalize images to array format
const normalizeImages = (images) => {
  // Handle array
  if (Array.isArray(images)) {
    return images.filter(img => {
      // Accept strings with content
      if (typeof img === 'string') return img.trim().length > 0
      // Accept objects with url/src
      if (typeof img === 'object' && img !== null) {
        return img.url || img.src || img.path || img.data || false
      }
      return false
    })
  }
  
  // Handle null/undefined
  if (images === null || images === undefined) return []
  
  // Handle object - only if it has image data properties
  if (typeof images === 'object') {
    if (images.url || images.src || images.path || images.data) {
      return [images]
    }
    return [] // Empty object has no valid image data
  }
  
  // Handle string
  if (typeof images === 'string') {
    return images.trim().length > 0 ? [images] : []
  }
  
  return []
}

const DEFAULT_BADGE_STYLES = [
  { label: 'Price Lower Than Usual', backgroundColor: '#007600', textColor: '#ffffff', borderRadius: 0 },
  { label: 'Hot Deal', backgroundColor: '#cc0c39', textColor: '#ffffff', borderRadius: 0 },
  { label: 'Best Seller', backgroundColor: '#c45500', textColor: '#ffffff', borderRadius: 0 },
  { label: 'New Arrival', backgroundColor: '#0066c0', textColor: '#ffffff', borderRadius: 0 },
  { label: 'Limited Stock', backgroundColor: '#b12704', textColor: '#ffffff', borderRadius: 0 },
  { label: 'Free Shipping', backgroundColor: '#C8F404', textColor: '#05090D', borderRadius: 0 }
];

function EditableQuantityInput({ quantity, maxOrderQty, onCommit, onExceed, label, className = '' }) {
  const [draft, setDraft] = useState(String(quantity ?? 1));
  const max = Math.max(1, Number(maxOrderQty) || 1);

  useEffect(() => {
    setDraft(String(quantity ?? 1));
  }, [quantity]);

  const applyDigits = (raw, input) => {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits || Number(digits) < 1) {
      if (input) input.value = '1';
      setDraft('1');
      if (Number(quantity) !== 1) onCommit(1);
      return;
    }
    const parsed = Number(digits);
    const overStock = digits.length > String(max).length || parsed > max;
    if (overStock) {
      if (input) input.value = String(max);
      setDraft(String(max));
      onExceed?.(max);
      if (max !== Number(quantity)) onCommit(max);
      return;
    }
    setDraft(String(parsed));
  };

  const commit = () => {
    const digits = String(draft).replace(/[^\d]/g, '');
    const parsed = Number(digits);
    const next = !digits || parsed < 1 ? 1 : Math.min(max, parsed);
    if (parsed > max) onExceed?.(max);
    setDraft(String(next));
    if (next !== Number(quantity)) onCommit(next);
  };

  const step = (delta) => {
    const current = Number(String(draft).replace(/[^\d]/g, '')) || Number(quantity) || 1;
    const next = current + delta;
    if (next > max) {
      setDraft(String(max));
      onExceed?.(max);
      if (max !== Number(quantity)) onCommit(max);
      return;
    }
    const clamped = Math.max(1, next);
    setDraft(String(clamped));
    if (clamped !== Number(quantity)) onCommit(clamped);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label || 'Quantity'}
      value={draft}
      onChange={(event) => applyDigits(event.target.value, event.target)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          step(1);
          return;
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          step(-1);
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      className={`h-full w-full bg-white text-center text-base font-semibold text-slate-900 outline-none ${className}`.trim()}
    />
  );
}

function useStockLimitPopup(message) {
  const anchorRef = useRef(null);
  const [stockNotice, setStockNotice] = useState(null);
  const stockNoticeTimerRef = useRef(null);

  useEffect(() => () => {
    if (stockNoticeTimerRef.current) clearTimeout(stockNoticeTimerRef.current);
  }, []);

  const showStockNotice = useCallback(() => {
    if (!message || typeof document === 'undefined') return;
    const rect = anchorRef.current?.getBoundingClientRect();
    const center = rect ? rect.left + rect.width / 2 : 160;
    setStockNotice({
      message,
      top: rect?.top || 80,
      left: center,
    });
    if (stockNoticeTimerRef.current) clearTimeout(stockNoticeTimerRef.current);
    stockNoticeTimerRef.current = setTimeout(() => {
      setStockNotice(null);
      stockNoticeTimerRef.current = null;
    }, 2800);
  }, [message]);

  const noticeNode = stockNotice && typeof document !== 'undefined'
    ? createPortal(
        <div
          role="status"
          style={{ top: stockNotice.top, left: stockNotice.left }}
          className="fixed z-[2147483000] -translate-x-1/2 -translate-y-[calc(100%+10px)]"
        >
          <div className="flex items-center gap-2 whitespace-nowrap rounded-full border border-amber-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-800 shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-700">!</span>
            {stockNotice.message}
          </div>
          <span className="absolute left-1/2 top-full -mt-1 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r border-amber-200 bg-white" />
        </div>,
        document.body,
      )
    : null;

  return { anchorRef, showStockNotice, noticeNode };
}

function ProductQuantitySelector({
  quantity,
  maxOrderQty,
  onChange,
  stockLimitMessage = '',
  quantityLabel,
  className = '',
  isArabic = false,
}) {
  const currentQty = Number(quantity) || 1;
  const maxQty = Math.max(1, Number(maxOrderQty) || 1);
  const canDecrease = currentQty > 1;
  const canIncrease = currentQty < maxQty;
  const { anchorRef, showStockNotice, noticeNode } = useStockLimitPopup(stockLimitMessage);

  return (
      <div className={`relative mt-3 w-full ${className}`.trim()} dir={isArabic ? 'rtl' : 'ltr'}>
      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {quantityLabel}
      </label>
      <div ref={anchorRef} className="flex h-9 w-full items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white">
        <button
          type="button"
          onClick={() => canDecrease && onChange(currentQty - 1)}
          disabled={!canDecrease}
          aria-label={isArabic ? 'إنقاص الكمية' : 'Decrease quantity'}
          className="flex w-9 shrink-0 items-center justify-center border-r border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
        >
          <MinusIcon size={15} aria-hidden="true" />
        </button>
        <EditableQuantityInput
          quantity={currentQty}
          maxOrderQty={maxQty}
          onCommit={onChange}
          onExceed={showStockNotice}
          label={quantityLabel}
        />
        <button
          type="button"
          onClick={() => {
            if (!canIncrease) {
              showStockNotice();
              return;
            }
            onChange(currentQty + 1);
          }}
          aria-disabled={!canIncrease}
          aria-label={isArabic ? 'زيادة الكمية' : 'Increase quantity'}
          className={`flex w-9 shrink-0 items-center justify-center border-l border-slate-200 transition hover:bg-slate-50 ${
            canIncrease ? 'text-slate-700' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <PlusIcon size={15} aria-hidden="true" />
        </button>
      </div>
      {noticeNode}
    </div>
  );
}

const ProductDetails = ({ product, reviews = [], loadingReviews = false, onReviewAdded, hideTitle = false, offerData = null, recommendedProducts = [], initialFbt = null, reviewsPreloaded = false, fbtPreloaded = false }) => {
  const { market, convertPrice, formatMoney: formatMarketMoney, formatNumber, formatDisplay, formatSplitPrice } = useStorefrontMarket();
  const { t, isArabic, language } = useStorefrontI18n();
  const navbarColor = useNavbarColor();
  const currency = market.currency;
  const formatMoney = (amount, alreadyConverted = false) => formatMarketMoney(amount, { language, alreadyConverted });
  const formatCount = (value, options) => formatNumber(value, language, options);

  const renderSplitPrice = (amount, options = {}) => {
    const {
      currencyClass = 'text-[14px] font-medium',
      mainClass = 'text-[42px] font-semibold',
      decimalClass = 'text-[16px] font-semibold',
      wrapperClass = 'inline-flex items-start leading-none tracking-[-0.01em]'
    } = options;

    if (isArabic) {
      const stored = options.useRegular ? storedRegularPriceAr : storedSalePriceAr;
      const label = arabicPriceLabelMatches(stored, amount)
        ? stored
        : formatMoney(amount, true);
      return (
        <bdi dir="rtl" className={wrapperClass}>
          <span className={`${mainClass} text-slate-900`}>
            <AedText>{label}</AedText>
          </span>
        </bdi>
      );
    }

    const { integerPart: mainPart, decimalPart } = formatSplitPrice(amount, language);

    return (
      <bdi dir="ltr" className={wrapperClass}>
        <span className={`${mainClass} me-1 inline-flex items-center`}>
          <CurrencySymbol currency={currency} />
        </span>
        <span className={mainClass}>{mainPart}</span>
        <span className={`${decimalClass} self-start mt-1`}>{decimalPart}</span>
      </bdi>
    );
  };

  const [productPageInfo, setProductPageInfo] = useState({
    returnsText: 'Easy Returns',
    vatText: 'All prices include VAT.',
    deliveryPrefix: 'Estimated delivery',
    deliverySuffix: '— timelines are estimates.',
    cutoffHour: 23,
    cutoffMinute: 0,
    deliveryMinDays: 2,
    deliveryMaxDays: 3,
    badgeSettings: {
      badges: DEFAULT_BADGE_STYLES
    }
  });
  const [whatsappProductWidget, setWhatsappProductWidget] = useState(null);
  const [relatedProductAd, setRelatedProductAd] = useState(null);
  const [relatedAdProduct, setRelatedAdProduct] = useState(null);
  const [timeNow, setTimeNow] = useState(() => new Date());
  const [cartUiReady, setCartUiReady] = useState(false);
  const [shippingPreview, setShippingPreview] = useState({
    freeShippingMin: 150,
    flatRate: 15,
  });
  const mediaGallery = useMemo(() => buildProductMediaGallery(product?.images).map((item) => {
    if (item.type === 'video') {
      return {
        ...item,
        poster: item.poster ? cardImageSrc(item.poster, GALLERY_IMAGE_WIDTH) : item.poster,
      };
    }
    const sized = cardImageSrc(item.src, GALLERY_IMAGE_WIDTH);
    return { ...item, src: sized, poster: sized };
  }), [product?.images]);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const activeMedia = mediaGallery[activeMediaIndex] || mediaGallery[0] || null;
  const mainImage = activeMedia?.type === 'image' ? activeMedia.src : (activeMedia?.poster || null);
  const mobileCarouselRef = useRef(null);
  const desktopCarouselRef = useRef(null);
  const mobileThumbnailsRef = useRef(null);
  const desktopThumbnailsRef = useRef(null);
  const mobileThumbVisibleCountRef = useRef(1);
  const [mobileThumbSize, setMobileThumbSize] = useState(MOBILE_THUMB_MIN);
  const [mobileThumbFit, setMobileThumbFit] = useState(false);
  const productBreadcrumbRef = useRef(null);
  const mobileCarouselScrollRaf = useRef(null);
  const desktopCarouselScrollRaf = useRef(null);
  const desktopCarouselLockRef = useRef(false);
  const desktopCarouselLockTimer = useRef(null);
  const [quantity, setQuantity] = useState(1);
  const prevSelectedOptionsKeyRef = useRef(null);
  const [isInWishlist, setIsInWishlist] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [actionToast, setActionToast] = useState(null);
  const actionToastTimerRef = useRef(null);
  const [isOrderingNow, setIsOrderingNow] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const addingToCartRef = useRef(false);

  // The Buy now loader normally lasts until checkout replaces this page.
  useEffect(() => {
    if (!isOrderingNow) return undefined;
    const reset = () => setIsOrderingNow(false);
    const timer = window.setTimeout(reset, ORDER_NOW_LOADER_TIMEOUT_MS);
    window.addEventListener('pageshow', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', reset);
    };
  }, [isOrderingNow]);
  const [showRatingBreakdown, setShowRatingBreakdown] = useState(false);
  const [deliveryInfoOpen, setDeliveryInfoOpen] = useState(false);
  const [bnplModal, setBnplModal] = useState(null);
  const [noonOfferOpen, setNoonOfferOpen] = useState(true);
  const [noonCodeCopied, setNoonCodeCopied] = useState(false);
  const buyBoxRef = useRef(null);
  const [showDesktopBuyBar, setShowDesktopBuyBar] = useState(false);

  const mansoryNoonOffer = isMansoryNoonProduct(product);
  const amazonOrderHref = mansoryNoonOffer
    && isRelatedProductAdActive(relatedProductAd, product?._id)
    && relatedProductAd?.marketplaces?.includes('amazon')
    ? String(relatedProductAd.amazonUrl || '').trim()
    : '';
  useEffect(() => {
    if (!mansoryNoonOffer) return undefined;
    const timer = window.setTimeout(() => {
      setNoonOfferOpen((open) => !open);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [mansoryNoonOffer, noonOfferOpen]);

  useEffect(() => {
    const breadcrumb = productBreadcrumbRef.current;
    if (!breadcrumb || typeof window === 'undefined') return undefined;

    const publishBreadcrumbHeight = () => {
      const height = Math.round(breadcrumb.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--product-breadcrumb-height', `${height}px`);
      }
    };

    publishBreadcrumbHeight();
    const observer = new ResizeObserver(publishBreadcrumbHeight);
    observer.observe(breadcrumb);
    window.addEventListener('resize', publishBreadcrumbHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publishBreadcrumbHeight);
    };
  }, [product?._id, isArabic]);
  const noonCodeCopyTimerRef = useRef(null);

  useEffect(() => {
    const node = buyBoxRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;

    const media = window.matchMedia('(min-width: 1024px)');
    const update = () => {
      if (!media.matches) {
        setShowDesktopBuyBar(false);
        return;
      }
      const rect = node.getBoundingClientRect();
      setShowDesktopBuyBar(rect.bottom < 120);
    };

    const observer = new IntersectionObserver(() => update(), { threshold: [0, 0.01, 1] });
    observer.observe(node);
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    media.addEventListener?.('change', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      media.removeEventListener?.('change', update);
    };
  }, [product?._id]);

  const copyNoonCoupon = useCallback(async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(MANSORY_NOON_CODE);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const input = document.createElement('textarea');
        input.value = MANSORY_NOON_CODE;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.left = '-9999px';
        document.body.appendChild(input);
        input.select();
        copied = document.execCommand('copy');
        document.body.removeChild(input);
      } catch {
        copied = false;
      }
    }
    if (!copied) return;
    setNoonCodeCopied(true);
    if (noonCodeCopyTimerRef.current) clearTimeout(noonCodeCopyTimerRef.current);
    noonCodeCopyTimerRef.current = setTimeout(() => setNoonCodeCopied(false), 2000);
  }, []);
  const ratingBreakdownRef = useRef(null);

  const scrollToProductReviews = useCallback(() => {
    setShowRatingBreakdown(false);

    const reviewSectionIds = ['product-reviews-desktop', 'product-reviews-mobile', 'product-reviews'];
    const target = reviewSectionIds
      .map((id) => document.getElementById(id))
      .find((element) => element && element.getClientRects().length > 0);

    if (!target) return;

    const headerOffset = 88;
    const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: 'smooth',
    });
  }, []);
  const [categoryMap, setCategoryMap] = useState({});
  const { user, getToken } = useAuth();
  const isSignedIn = Boolean(user);
  const userId = user?.uid || null;

  useEffect(() => {
    let mounted = true;
    let idleId;
    let timerId;

    const loadProductPageInfo = async () => {
      try {
        const { data } = await axios.get('/api/store/appearance/sections/public');
        if (!mounted) return;
        setProductPageInfo((prev) => ({
          ...prev,
          ...(data?.productPageInfo || {})
        }));
        if (data?.whatsappProductWidget) {
          setWhatsappProductWidget(data.whatsappProductWidget);
        }
      } catch {
        // keep defaults
      }
    };

    const scheduleLoad = () => {
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(() => loadProductPageInfo(), { timeout: 3000 });
      } else {
        timerId = window.setTimeout(loadProductPageInfo, 1500);
      }
    };

    scheduleLoad();
    return () => {
      mounted = false;
      if (idleId && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch('/api/store/appearance/sections/public', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!mounted) return;
        setRelatedProductAd(normalizeRelatedProductAd(data?.relatedProductAd));
      })
      .catch(() => {
        if (mounted) setRelatedProductAd(normalizeRelatedProductAd(null));
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isRelatedProductAdActive(relatedProductAd, product?._id)) {
      setRelatedAdProduct(null);
      return undefined;
    }
    const controller = new AbortController();
    fetch(`/api/products?ids=${relatedProductAd.productId}&limit=1&slim=false`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.products;
        const match = Array.isArray(list) ? list[0] : null;
        setRelatedAdProduct(match?.slug ? match : null);
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setRelatedAdProduct(null);
      });
    return () => controller.abort();
  }, [product?._id, relatedProductAd]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeNow(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!deliveryInfoOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDeliveryInfoOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deliveryInfoOpen]);

  useEffect(() => {
    // Wait for CSS + cart rehydrate so the matched buybox does not flash unstyled.
    let cancelled = false;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        window.setTimeout(() => {
          if (!cancelled) setCartUiReady(true);
        }, 60);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const storeId = product?.storeId;

    fetchShippingSettings(storeId).then((setting) => {
      if (!mounted || !setting) return;

      const option = getDefaultShippingOption(setting);
      const freeShippingMin = Number(setting.freeShippingMin);
      const flatRate = option?.shippingType === 'FLAT_RATE'
        ? Number(option.flatRate)
        : Number(setting.flatRate ?? 15);

      setShippingPreview({
        freeShippingMin: Number.isFinite(freeShippingMin) && freeShippingMin > 0 ? freeShippingMin : 100,
        flatRate: Number.isFinite(flatRate) && flatRate >= 0 ? flatRate : 15,
      });
    });

    return () => {
      mounted = false;
    };
  }, [product?.storeId]);

  const deliveryWindow = useMemo(() => {
    const isFastDelivery = Boolean(product?.fastDelivery);
    const configuredMin = Math.max(1, Number(productPageInfo.deliveryMinDays) || 2);
    const configuredMax = Math.max(configuredMin, Number(productPageInfo.deliveryMaxDays) || configuredMin);
    const baseMinDays = isFastDelivery ? 1 : configuredMin;
    const baseMaxDays = isFastDelivery ? 1 : configuredMax;

    const today = new Date(timeNow);
    today.setHours(0, 0, 0, 0);

    const minDelivery = getAdjustedDeliveryDate(today, baseMinDays);
    const maxDelivery = getAdjustedDeliveryDate(today, baseMaxDays);
    const startDate = minDelivery.arrival;
    const endDate = maxDelivery.arrival;

    const locale = getStorefrontLocale(market.code, language);
    const startDay = formatLocalizedNumber(startDate.getDate(), market.code, language, { maximumFractionDigits: 0 });
    const endDay = formatLocalizedNumber(endDate.getDate(), market.code, language, { maximumFractionDigits: 0 });
    const startMonth = startDate.toLocaleDateString(locale, { month: 'short' });
    const endMonth = endDate.toLocaleDateString(locale, { month: 'short' });

    let rangeText;
    if (startDate.getTime() === endDate.getTime()) {
      rangeText = `${startDay} ${startMonth}`;
    } else if (startMonth === endMonth) {
      rangeText = `${startDay}-${endDay} ${startMonth}`;
    } else {
      rangeText = `${startDay} ${startMonth} - ${endDay} ${endMonth}`;
    }

    return {
      // Keep promised window as marketing copy (2-5 / 3-6), not Sunday-shifted days.
      minDays: baseMinDays,
      maxDays: baseMaxDays,
      rangeText,
      primaryArrivalText: `${startDay} ${startMonth}`,
      baseMinDays,
      baseMaxDays,
      isFastDelivery,
    };
  }, [product?.fastDelivery, timeNow, language, market.code, productPageInfo.deliveryMinDays, productPageInfo.deliveryMaxDays]);

  const deliverySummary = useMemo(() => {
    const { minDays, maxDays, rangeText } = deliveryWindow;
    // Only claim free shipping when the product itself is marked eligible
    // (order-threshold free shipping is shown separately in the fee row).
    const qualifiesForFreeDelivery = Boolean(product?.freeShippingEligible);
    const deliveryPrefix = String(
      isArabic
        ? t('product.freeDelivery')
        : (productPageInfo.deliveryPrefix || t('product.freeDelivery')),
    ).trim();
    const deliverySuffix = String(
      isArabic
        ? t('product.firstOrderDelivery')
        : (productPageInfo.deliverySuffix || t('product.firstOrderDelivery')),
    ).trim();

    if (deliveryWindow.isFastDelivery) {
      return {
        primary: isArabic
          ? `توصيل سريع — يقدّر بحلول ${rangeText}`
          : `Fast delivery — estimated by ${rangeText}`,
        secondary: t('product.fastDeliveryQualifier'),
      };
    }

    if (isArabic) {
      const daysText = minDays === maxDays
        ? `خلال حوالي ${minDays} أيام`
        : `خلال حوالي ${minDays}-${maxDays} أيام`;
      return {
        primary: qualifiesForFreeDelivery
          ? 'شحن مجاني'
          : `${deliveryPrefix} ${rangeText}`.trim(),
        secondary: deliverySuffix || `اطلب الآن — ${daysText} (تقديري)`,
      };
    }

    const daysText = minDays === maxDays
      ? `within about ${minDays} days`
      : `in about ${minDays}-${maxDays} days`;

    return {
      primary: qualifiesForFreeDelivery
        ? 'Free shipping'
        : `${deliveryPrefix} ${rangeText}`.trim(),
      secondary: deliverySuffix || `Order now — get it ${daysText} (estimate)`,
    };
  }, [deliveryWindow, isArabic, product?.freeShippingEligible, productPageInfo.deliveryPrefix, productPageInfo.deliverySuffix, t]);

  const buyboxCopy = useMemo(() => {
    if (isArabic) {
      return {
        returnsText: t('product.freeReturns'),
        vatText: t('product.vatIncluded'),
        deliveryPrefix: t('product.freeDelivery'),
        deliverySuffix: t('product.firstOrderDelivery'),
      };
    }

    return {
      returnsText: productPageInfo.returnsText || t('product.freeReturns'),
      vatText: productPageInfo.vatText || t('product.vatIncluded'),
      deliveryPrefix: productPageInfo.deliveryPrefix || t('product.freeDelivery'),
      deliverySuffix: productPageInfo.deliverySuffix || t('product.firstOrderDelivery'),
    };
  }, [isArabic, productPageInfo, t]);

  const badgeStyleMap = useMemo(() => {
    const configuredBadges = Array.isArray(productPageInfo?.badgeSettings?.badges) && productPageInfo.badgeSettings.badges.length
      ? productPageInfo.badgeSettings.badges
      : DEFAULT_BADGE_STYLES;

    return configuredBadges.reduce((accumulator, badge) => {
      const label = String(badge?.label || '').trim().toLowerCase();
      if (!label) return accumulator;
      accumulator[label] = {
        backgroundColor: badge.backgroundColor || '#565959',
        color: badge.textColor || '#ffffff',
        borderRadius: `${Math.max(0, Math.min(24, Number(badge.borderRadius) || 0))}px`
      };
      return accumulator;
    }, {});
  }, [productPageInfo?.badgeSettings?.badges]);

  // Fetch all categories once to resolve IDs → {name, parentId}
  useEffect(() => {
    let mounted = true;
    const cacheKey = `product-category-map:v2:${language}`;
    const cacheTtlMs = 10 * 60 * 1000;

    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached?.expiresAt > Date.now() && cached?.map) {
          setCategoryMap(cached.map);
          return () => {
            mounted = false;
          };
        }
      }
    } catch {
      // Ignore cache read failures.
    }

    fetch('/api/categories', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data?.categories) return;
        const map = {};
        const visitCategory = (category) => {
          if (!category?._id) return;
          map[String(category._id)] = {
            name: category.name,
            nameAr: category.nameAr || '',
            parentId: category.parentId || null,
            slug: category.slug || '',
            url: category.url || '',
          };
          (Array.isArray(category.children) ? category.children : []).forEach(visitCategory);
        };
        (Array.isArray(data.categories) ? data.categories : []).forEach(visitCategory);
        setCategoryMap(map);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({
            map,
            expiresAt: Date.now() + cacheTtlMs,
          }));
        } catch {
          // Ignore cache write failures.
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [language]);
  const router = useRouter();
  const dispatch = useDispatch();
  const cartCount = useSelector((state) => state.cart.total);
  const allProducts = useSelector((state) => state.product.list || []);

  const cartItems = useSelector((state) => state.cart.cartItems);
  const cartProductId = String(product?._id || product?.id || '');
  const cartEntry = cartItems?.[cartProductId] ?? null;

  // Always read qty directly from Redux so product page matches sidebar
  const cartQty = (() => {
    if (!cartEntry) return 0;
    if (typeof cartEntry === 'number') return cartEntry;
    return Number(cartEntry?.quantity || 0);
  })();

  const relatedProducts = useMemo(() => {
    if (Array.isArray(recommendedProducts) && recommendedProducts.length > 0) {
      return sortStorefrontListing(
        recommendedProducts.filter((candidate) => candidate && candidate.name && candidate.slug && normalizeImages(candidate.images).length > 0),
      ).slice(0, 12);
    }

    const currentProductId = String(product?._id || '');
    const productTags = Array.isArray(product?.tags) ? product.tags : [];

    return sortStorefrontListing(allProducts.filter((candidate) => {
      if (!candidate || String(candidate._id || '') === currentProductId) return false;
      if (!candidate.name || !candidate.slug || normalizeImages(candidate.images).length === 0) return false;
      if (product?.category && candidate.category && String(candidate.category) === String(product.category)) return true;

      const candidateTags = Array.isArray(candidate.tags) ? candidate.tags : [];
      return productTags.length > 0 && candidateTags.length > 0 && productTags.some((tag) => candidateTags.includes(tag));
    })).slice(0, 12);
  }, [recommendedProducts, allProducts, product?._id, product?.category, product?.tags]);

  const pushDataLayerEvent = (event, ecommerce) => {
    pushGtmEcommerceEvent(event, ecommerce);
  };

  const trackCustomerBehavior = async (eventType, metadata = {}) => {
    if (typeof window === 'undefined') return;
    if (!product?.storeId) return;

    await trackCustomerEvent({
      storeId: String(product.storeId),
      eventType,
      firebaseUid: userId || null,
      userId: userId || null,
      productId: String(product._id || ''),
      pageType: 'product_detail',
      pagePath: window.location.pathname,
      value: Number(bundleTotal || effPrice || 0),
      currency: 'AED',
      metadata,
    });
  };

  // FBT (Frequently Bought Together) state
  const [fbtProducts, setFbtProducts] = useState(() => (fbtPreloaded && initialFbt?.products ? initialFbt.products : []));
  const [fbtEnabled, setFbtEnabled] = useState(() => Boolean(fbtPreloaded && initialFbt?.enableFBT));
  const [fbtBundlePrice, setFbtBundlePrice] = useState(() => (fbtPreloaded ? Number(initialFbt?.bundlePrice || 0) : 0));
  const [fbtBundleDiscount, setFbtBundleDiscount] = useState(() => (fbtPreloaded ? Number(initialFbt?.bundleDiscount || 0) : 0));
  const [selectedFbtProducts, setSelectedFbtProducts] = useState(() => {
    if (!fbtPreloaded || !initialFbt?.products?.length) return {};
    const initialSelection = {};
    initialFbt.products.forEach((item) => {
      initialSelection[item._id] = true;
    });
    return initialSelection;
  });
  const [loadingFbt, setLoadingFbt] = useState(() => !fbtPreloaded);
  const [showFbtPopup, setShowFbtPopup] = useState(false);
  const fbtViewedEventSent = useRef(false);
  const {
    scrollRef: fbtScrollRef,
    handlePointerDown: handleFbtPointerDown,
    handleCardClick: handleFbtCardClick,
    isDragging: fbtIsDragging,
    trackStyle: fbtTrackStyle,
  } = useHorizontalCarouselDrag({ enableSnap: false });
  const {
    scrollRef: fbtMobileScrollRef,
    handlePointerDown: handleFbtMobilePointerDown,
    handleCardClick: handleFbtMobileCardClick,
    isDragging: fbtMobileIsDragging,
    trackStyle: fbtMobileTrackStyle,
  } = useHorizontalCarouselDrag({ enableSnap: false });
  const {
    scrollRef: fbtPopupScrollRef,
    handlePointerDown: handleFbtPopupPointerDown,
    handleCardClick: handleFbtPopupCardClick,
    isDragging: fbtPopupIsDragging,
    trackStyle: fbtPopupTrackStyle,
  } = useHorizontalCarouselDrag({ enableSnap: false });

  const isValidFbtPrice = (value) => Number.isFinite(Number(value)) && Number(value) >= 0;

  // Review state and fetching logic
  const [fetchedReviews, setFetchedReviews] = useState(() => (reviewsPreloaded ? reviews : []));
  const [loadingReviewsLocal, setLoadingReviewsLocal] = useState(false);

  // Use fetched reviews if available, else prop
  const reviewsToUse = reviewsPreloaded
    ? reviews
    : (fetchedReviews.length > 0 ? fetchedReviews : reviews);
  const averageRating = reviewsToUse.length > 0
    ? reviewsToUse.reduce((acc, item) => acc + (item.rating || 0), 0) / reviewsToUse.length
    : (typeof product.averageRating === 'number' ? product.averageRating : 0);

  const reviewCount = reviewsToUse.length > 0
    ? reviewsToUse.length
    : (typeof product.ratingCount === 'number' ? product.ratingCount : 0);

  useEffect(() => {
    if (!product?._id) return;
    if (typeof window === 'undefined') return;

    const eventPrice = Number(product?.price || 0);

    trackViewContentDual({
      productId: product._id,
      name: product.name || product.title || 'Product',
      price: eventPrice,
      currency: 'AED',
      gtmItem: productToGa4Item(product, { price: eventPrice, quantity: 1 }),
    });
  }, [product?._id, product?.id, product?.name, product?.title, product?.price]);

  useEffect(() => {
    router.prefetch('/checkout');
    router.prefetch('/cart');
  }, [router]);

  useEffect(() => {
    if (reviewsPreloaded) return;

    const fetchReviews = async () => {
      try {
        setLoadingReviewsLocal(true);
        const { data } = await axios.get(`/api/review?productId=${product._id}`);
        setFetchedReviews(data.reviews || []);
      } catch (error) {
        console.error('Failed to fetch reviews:', error);
      } finally {
        setLoadingReviewsLocal(false);
      }
    };
    fetchReviews();
  }, [product._id, reviewsPreloaded]);

  // Fetch FBT products
  useEffect(() => {
    if (fbtPreloaded) return;

    fbtViewedEventSent.current = false;

    const fetchFbtProducts = async () => {
      // Only fetch if product has a valid ID
      if (!product?._id) {
        console.warn('No product ID available for FBT fetch');
        return;
      }
      
      try {
        setFbtEnabled(false);
        setFbtProducts([]);
        setSelectedFbtProducts({});
        setLoadingFbt(true);
        const { data } = await axios.get(`/api/products/${product._id}/fbt`);
        if (data.enableFBT && data.products && data.products.length > 0) {
          setFbtEnabled(true);
          setFbtProducts(data.products);
          setFbtBundlePrice(data.bundlePrice);
          setFbtBundleDiscount(data.bundleDiscount || 0);
          
          // Initially select all FBT products
          const initialSelection = {};
          data.products.forEach(p => {
            initialSelection[p._id] = true;
          });
          setSelectedFbtProducts(initialSelection);

          if (!fbtViewedEventSent.current) {
            pushDataLayerEvent('fbt_viewed', {
              currency: 'AED',
              items: data.products.map((p) => ({
                item_id: String(p._id),
                item_name: p.name || 'Product',
                price: Number(p.price || 0),
                quantity: 1,
              })),
            });
            trackCustomerBehavior('fbt_viewed', {
              relatedProductIds: data.products.map((p) => String(p._id)),
            });
            fbtViewedEventSent.current = true;
          }
        }
      } catch (error) {
        console.error('Failed to fetch FBT products:', error);
        // Silently fail - FBT is optional feature
      } finally {
        setLoadingFbt(false);
      }
    };
    
    fetchFbtProducts();
  }, [product._id, fbtPreloaded]);

  useEffect(() => {
    if (!fbtPreloaded || !fbtEnabled || fbtProducts.length === 0 || fbtViewedEventSent.current) return;

    pushDataLayerEvent('fbt_viewed', {
      currency: 'AED',
      items: fbtProducts.map((p) => ({
        item_id: String(p._id),
        item_name: p.name || 'Product',
        price: Number(p.price || 0),
        quantity: 1,
      })),
    });
    trackCustomerBehavior('fbt_viewed', {
      relatedProductIds: fbtProducts.map((p) => String(p._id)),
    });
    fbtViewedEventSent.current = true;
  }, [fbtPreloaded, fbtEnabled, fbtProducts, product?.storeId]);

  // Variants support — promote misplaced Option Label values so the picker shows them
  const variants = useMemo(
    () => (Array.isArray(product?.variants)
      ? product.variants.map((variant) => ({
          ...variant,
          stock: getVariantStock(variant),
          options: normalizeSellerVariantOptions(variant?.options),
        }))
      : []),
    [product?._id, product?.variants]
  );
  const isBulkBundleVariant = isBulkBundleVariantOption;
  const isMatrixProduct = useMemo(() => getProductBundleMode(product) === 'matrix', [product]);
  const isBulkBundleProduct = useMemo(() => getProductBundleMode(product) === 'bulk', [product]);
  const bulkVariants = useMemo(() => {
    if (isBulkBundleProduct) {
      return variants.filter((v) => {
        const qty = Number(v?.options?.bundleQty);
        return Number.isFinite(qty) && qty > 0;
      });
    }
    return variants.filter(isBulkBundleVariant);
  }, [variants, isBulkBundleProduct, isBulkBundleVariant]);
  const bulkBundleTiers = useMemo(() => {
    const all = bulkVariants
      .map((v) => Number(v.options?.bundleQty) || 1)
      .sort((a, b) => a - b);
    const inStock = bulkVariants
      .filter((v) => getAvailableBundlePacks(product, v.options, v.options?.bundleQty) > 0)
      .map((v) => Number(v.options?.bundleQty) || 1)
      .sort((a, b) => a - b);
    return inStock.length ? inStock : [...new Set(all)];
  }, [bulkVariants]);
  const matrixBundleTiers = useMemo(() => {
    const all = getMatrixBundleTiers(variants, { product });
    const inStock = getMatrixBundleTiers(variants, { inStockOnly: true, product });
    return inStock.length ? inStock : all;
  }, [variants, product]);
  const isBundleModeActive = isBulkBundleProduct || isMatrixProduct;
  const variantOptionGroups = useMemo(() => {
    if (isBulkBundleProduct) return [];
    const groups = buildVariantOptionGroups(variants, { isBulkBundleVariant });
    if (!isMatrixProduct) return groups;
    // Hide promo tags only; keep title/color/size — they are real product options in matrix mode.
    return groups.filter((g) => g.key !== 'tag');
  }, [variants, isMatrixProduct, isBulkBundleProduct]);
  const showVariantPicker = !isBulkBundleProduct && variantOptionGroups.length > 0;
  const productImagesArray = useMemo(() => normalizeImages(product.images), [product.images]);
  const [selectedOptions, setSelectedOptions] = useState(() => {
    const initial = getInitialSelectedOptions(variantOptionGroups);
    const colorValues = variantOptionGroups.find((group) => group.key === 'color')?.values || [];
    const sizeValues = variantOptionGroups.find((group) => group.key === 'size')?.values || [];
    if (!initial.color && product.colors?.[0] && colorValues.includes(product.colors[0])) {
      initial.color = product.colors[0];
    }
    if (!initial.size && product.sizes?.[0] && sizeValues.includes(product.sizes[0])) {
      initial.size = product.sizes[0];
    }
    return limitSelectedOptionsToGroups(
      sanitizeSelectedOptions(variants, initial, { isBulkBundleVariant }),
      variantOptionGroups,
    );
  });
  const [selectedBundleQty, setSelectedBundleQty] = useState(
    isBulkBundleProduct
      ? bulkBundleTiers[0]
      : (isMatrixProduct
        ? (matrixBundleTiers[0] || null)
        : (bulkVariants.length ? Number(bulkVariants[0].options.bundleQty) : null))
  );
  const activeBundleTier = useMemo(() => {
    if (!isBulkBundleProduct && !isMatrixProduct) return null;
    if (isMatrixProduct) {
      return Number(selectedBundleQty) || matrixBundleTiers[0] || 1;
    }
    return Number(selectedBundleQty) || bulkBundleTiers[0] || 1;
  }, [isBulkBundleProduct, isMatrixProduct, selectedBundleQty, bulkBundleTiers, matrixBundleTiers]);
  const handleSelectVariantOption = useCallback((key, value) => {
    setSelectedOptions((prev) => limitSelectedOptionsToGroups(
      sanitizeSelectedOptions(variants, { ...prev, [key]: value }, { isBulkBundleVariant }),
      variantOptionGroups,
    ));
  }, [variants, isBulkBundleVariant, variantOptionGroups]);
  const cartVariantOptions = useMemo(() => sanitizeVariantOptionsForCart({
    ...selectedOptions,
    bundleQty: selectedBundleQty || null,
  }, variants, { isBulkBundleVariant }), [selectedOptions, selectedBundleQty, variants, isBulkBundleVariant]);

  const selectBulkBundleTier = useCallback((tier) => {
    const qty = Number(tier) || 1;
    const tiers = isMatrixProduct ? matrixBundleTiers : bulkBundleTiers;
    if (!tiers.includes(qty)) return;
    setSelectedBundleQty(qty);
    if (isMatrixProduct) {
      setQuantity(1);
    } else if (isBulkBundleProduct) {
      setQuantity(qty);
    }
  }, [bulkBundleTiers, matrixBundleTiers, isMatrixProduct, isBulkBundleProduct]);

  const handleBundleTierSelect = useCallback((tier) => {
    selectBulkBundleTier(tier);
  }, [selectBulkBundleTier]);

  const cartLinePricing = useMemo(() => {
    if (!cartEntry || !Number.isFinite(cartQty) || cartQty <= 0) {
      return { displayQuantity: 0, isBulkBundle: false, bundleTier: null };
    }
    return resolveCartLinePricing(product, cartEntry, cartQty);
  }, [cartEntry, cartQty, product]);

  const isCartMatrixLine = Boolean(cartLinePricing.isMatrix);
  const isCartBundleLine = Boolean(cartLinePricing.isBulkBundle) && !isCartMatrixLine;
  const cartDisplayQty = useMemo(() => {
    if (!Number.isFinite(cartQty) || cartQty <= 0) return 0;
    if (isBulkBundleProduct || isMatrixProduct) {
      return resolveCartDisplayQuantity(product, cartEntry, cartQty, activeBundleTier);
    }
    const display = Number(cartLinePricing.displayQuantity);
    return Number.isFinite(display) && display > 0 ? display : cartQty;
  }, [
    cartQty,
    cartEntry,
    product,
    isBulkBundleProduct,
    isMatrixProduct,
    activeBundleTier,
    cartLinePricing.displayQuantity,
  ]);
  const cartBundleTier = Number(cartLinePricing.bundleTier)
    || Number(cartEntry?.variantOptions?.bundleQty)
    || null;

  const selectedVariant = (isBulkBundleProduct
    ? bulkVariants.find((v) => Number(v.options?.bundleQty) === Number(activeBundleTier))
    : (isMatrixProduct
      ? (matchMatrixVariant(variants, selectedOptions, activeBundleTier)
        || findVariantBySelectedOptions(variants, selectedOptions, { isBulkBundleVariant }))
      : findVariantBySelectedOptions(variants, selectedOptions, { isBulkBundleVariant }))
  ) || null;

  const variantMediaIndex = useMemo(() => {
    if (!selectedVariant || isBulkBundleProduct) return -1;
    return getVariantMediaIndex(selectedVariant, mediaGallery, productImagesArray);
  }, [selectedVariant, isBulkBundleProduct, mediaGallery, productImagesArray]);

  const getBundleOptionImage = useCallback((variant) => {
    if (!variant?.options) return null;
    if (variant.options.image) return variant.options.image;
    const slot = Number(variant.options.imageSlot);
    const productImagesArray = normalizeImages(product.images);
    if (Number.isFinite(slot) && slot > 0 && productImagesArray.length > 0) {
      return productImagesArray[slot - 1] || null;
    }
    return null;
  }, [product.images]);

  const basePrice = selectedVariant?.price ?? product.price;
  const baseAED = selectedVariant?.AED ?? product.AED ?? basePrice;
  const isSpecialOffer = !!product.specialOffer?.isSpecialOffer;
  const specialDiscountPercent = Number(product.specialOffer?.discountPercent);
  let effPrice = basePrice;
  let effAED = baseAED;

  if (isSpecialOffer && Number.isFinite(specialDiscountPercent) && specialDiscountPercent > 0) {
    const offerBase = Number(basePrice) > 0 ? Number(basePrice) : Number(baseAED) || 0;
    const discounted = offerBase * (1 - (specialDiscountPercent / 100));
    effAED = offerBase || effAED;
    effPrice = Number.isFinite(discounted) ? Math.round(discounted * 100) / 100 : effPrice;
  }
  
  // Debug logging for special offers
  if (product.specialOffer?.isSpecialOffer) {
    console.log('ProductDetails - Special Offer Prices:', {
      product_price: product.price,
      product_AED: product.AED,
      effPrice,
      effAED,
      specialOffer: product.specialOffer
    });
  }
  
  const availableStock = useMemo(() => {
    const productStockFallback = typeof product.stockQuantity === 'number'
      ? Math.max(0, product.stockQuantity)
      : 0;
    const anyVariantHasStock = variants.some((v) => getVariantStock(v) > 0);

    if (isMatrixProduct) {
      const match = matchMatrixVariant(variants, selectedOptions, activeBundleTier)
        || findVariantBySelectedOptions(variants, selectedOptions, { isBulkBundleVariant });
      const tier = Number(activeBundleTier || match?.options?.bundleQty) || 1;
      const packs = getAvailableBundlePacks(
        product,
        match?.options || { ...selectedOptions, bundleQty: tier },
        tier,
      );
      if (packs > 0) return packs;
      if (!anyVariantHasStock && productStockFallback > 0) {
        return Math.floor(productStockFallback / Math.max(1, tier));
      }
      return Math.max(0, packs);
    }

    if (isBulkBundleProduct) {
      const uiQty = Number(quantity) || 1;
      const stockTier = bulkBundleTiers.includes(uiQty) ? uiQty : bulkBundleTiers[0];
      const bundleVariant = bulkVariants.find(
        (v) => Number(v.options?.bundleQty) === Number(stockTier),
      ) || findBulkBundleVariant(product, stockTier);
      return getAvailableBundlePacks(
        product,
        bundleVariant?.options || { bundleQty: stockTier },
        stockTier,
      );
    }

    if (!isBulkBundleProduct && variants.length > 0) {
      const match = findVariantBySelectedOptions(variants, selectedOptions, { isBulkBundleVariant });
      if (match) {
        const rowStock = Number(match.stock);
        if (Number.isFinite(rowStock) && rowStock > 0) return rowStock;
        if (!anyVariantHasStock && productStockFallback > 0) return productStockFallback;
        return Math.max(0, rowStock || 0);
      }
    }

    if (typeof product.stockQuantity === 'number') {
      return Math.max(0, product.stockQuantity);
    }

    return product.inStock === false ? 0 : 999;
  }, [
    isBulkBundleProduct,
    isMatrixProduct,
    activeBundleTier,
    quantity,
    bulkBundleTiers,
    bulkVariants,
    variants,
    selectedOptions,
    product,
    product.stockQuantity,
    product.inStock,
  ]);
  const maxOrderQty = availableStock;
  const stockLimitMessage = t('product.onlyStockAvailable', { count: maxOrderQty });
  const {
    anchorRef: cartQtyAnchorRef,
    showStockNotice: showCartStockNotice,
    noticeNode: cartStockNotice,
  } = useStockLimitPopup(stockLimitMessage);

  const upsertProductCartLines = useCallback((requestedQty) => {
    const normalizedQty = Math.max(1, Number(requestedQty) || 1);

    if (isMatrixProduct) {
      const tier = matrixBundleTiers.includes(Number(selectedBundleQty))
        ? Number(selectedBundleQty)
        : matrixBundleTiers[0];
      const variant = matchMatrixVariant(variants, selectedOptions, tier)
        || findVariantBySelectedOptions(variants, selectedOptions, { isBulkBundleVariant });
      const anyVariantHasStock = variants.some((v) => getVariantStock(v) > 0);
      const productStockFallback = Number(product.stockQuantity) || 0;
      const rowStock = getAvailableBundlePacks(
        product,
        variant?.options || { ...selectedOptions, bundleQty: tier },
        tier,
      );
      const safeMax = rowStock > 0
        ? rowStock
        : (!anyVariantHasStock && productStockFallback > 0
          ? Math.floor(productStockFallback / Math.max(1, tier))
          : 0);
      if (!variant || safeMax <= 0) return 0;

      const offerFields = product.specialOffer?.offerToken
        ? {
            offerToken: product.specialOffer.offerToken,
            discountPercent: product.specialOffer.discountPercent,
          }
        : {};

      dispatch(setCartEntry({
        productId: cartProductId,
        entry: {
          quantity: Math.min(safeMax, normalizedQty),
          price: Number(variant.price),
          sku: String(variant.sku || product.sku || '').trim(),
          productName: product.name || product.title || 'Product',
          variantOptions: {
            ...cartVariantOptions,
            bundleQty: tier,
          },
          ...offerFields,
        },
      }));
      return Math.min(safeMax, normalizedQty);
    }

    if (isBulkBundleProduct) {
      const { bundleTier, packQty } = resolveBulkBundleCartFromUiQty(
        normalizedQty,
        product,
        bulkBundleTiers,
      );
      const variant = bulkVariants.find((v) => Number(v.options?.bundleQty) === bundleTier)
        || findBulkBundleVariant(product, bundleTier);
      const safeMax = getAvailableBundlePacks(
        product,
        variant?.options || { bundleQty: bundleTier },
        bundleTier,
      );
      if (!variant || safeMax <= 0) return 0;

      const offerFields = product.specialOffer?.offerToken
        ? {
            offerToken: product.specialOffer.offerToken,
            discountPercent: product.specialOffer.discountPercent,
          }
        : {};

      const packs = Math.min(safeMax, packQty);

      dispatch(setCartEntry({
        productId: cartProductId,
        entry: {
          quantity: packs,
          price: Number(variant.price),
          sku: String(variant.sku || product.sku || '').trim(),
          productName: product.name || product.title || 'Product',
          variantOptions: {
            ...cartVariantOptions,
            bundleQty: bundleTier,
          },
          ...offerFields,
        },
      }));
      return packs;
    }

    const safeMax = Math.max(0, maxOrderQty);
    if (safeMax <= 0) return 0;

    const targetQty = Math.min(safeMax, normalizedQty);

    const offerFields = product.specialOffer?.offerToken
      ? {
          offerToken: product.specialOffer.offerToken,
          discountPercent: product.specialOffer.discountPercent,
        }
      : {};

    dispatch(setCartEntry({
      productId: cartProductId,
      entry: {
        quantity: targetQty,
        price: effPrice,
        sku: String(selectedVariant?.sku || product.sku || '').trim(),
        productName: product.name || product.title || 'Product',
        variantOptions: cartVariantOptions,
        ...offerFields,
      },
    }));
    return targetQty;
  }, [
    isBulkBundleProduct,
    isMatrixProduct,
    matrixBundleTiers,
    variants,
    selectedOptions,
    bulkBundleTiers,
    maxOrderQty,
    selectedBundleQty,
    cartVariantOptions,
    effPrice,
    product,
    cartProductId,
    dispatch,
  ]);

  const handleCartQuantityInput = useCallback(async (value) => {
    const next = Math.max(1, Number(value) || 1);
    upsertProductCartLines(next);
    setQuantity(Math.min(next, Math.max(1, maxOrderQty || 1)));
    if (isSignedIn) {
      try { await dispatch(uploadCart()).unwrap(); } catch (_) {}
    }
  }, [upsertProductCartLines, maxOrderQty, isSignedIn, dispatch]);

  const handleProductQuantityChange = useCallback((value) => {
    const next = Math.max(1, Number(value) || 1);
    if (isBulkBundleProduct) {
      const capped = Math.max(1, Math.min(maxOrderQty || 1, next));
      if (bulkBundleTiers.includes(capped)) {
        setSelectedBundleQty(capped);
      } else {
        setSelectedBundleQty(bulkBundleTiers[0] || 1);
      }
      setQuantity(capped);
      return;
    }
    setQuantity(Math.max(1, Math.min(maxOrderQty || 1, next)));
  }, [maxOrderQty, isBulkBundleProduct, bulkBundleTiers]);

  const hasAnyVariantStock = variants.some((v) => getVariantStock(v) > 0);
  const hasProductStockQty = Number(product.stockQuantity) > 0;
  const hasBaseStock = typeof product.stockQuantity === 'number' ? product.stockQuantity > 0 : true;
  const sharedPackPool = isSingleSharedPackPool(product);
  // Matrix / variant products: treat as in-stock if any row has stock, or Stock Qty is set
  // (legacy rows often have stock 0 while Stock Qty still holds inventory).
  // Shared Buy 1 / Bundle packs use one Stock Qty — 0 / inStock false means out of stock
  // even if old pack rows still have a leftover stock number.
  const isGloballyOutOfStock = (() => {
    if (product.inStock === false) return true;
    if (typeof product.stockQuantity === 'number' && product.stockQuantity <= 0) {
      if (!variants.length || sharedPackPool || isBulkBundleProduct) return true;
    }
    if (variants.length > 0) {
      return !(hasAnyVariantStock || hasProductStockQty);
    }
    return !hasBaseStock;
  })();
  const discountPercent = effAED > effPrice
    ? Math.round(((effAED - effPrice) / effAED) * 100)
    : 0;
  const convertedEffPrice = convertPrice(effPrice);
  const convertedEffAED = convertPrice(effAED);
  const savingsAmount = Math.max(0, Number(convertedEffAED || 0) - Number(convertedEffPrice || 0));
  const pricingQuantity = isBulkBundleProduct
    ? (bulkBundleTiers.includes(Number(quantity)) ? 1 : Math.max(1, Number(quantity) || 1))
    : Math.max(1, Number(quantity) || 1);
  const convertedLineTotal = Number(convertedEffPrice || 0) * pricingQuantity;
  const convertedLineRegularTotal = Number(convertedEffAED || 0) * pricingQuantity;
  const buyBoxSalePrice = pricingQuantity > 1 ? convertedLineTotal : convertedEffPrice;
  const buyBoxRegularPrice = pricingQuantity > 1 ? convertedLineRegularTotal : convertedEffAED;
  const storedSalePriceAr = String(product?.attributes?.priceAr || '').trim();
  const storedRegularPriceAr = String(product?.attributes?.AEDAr || '').trim();
  const lineSavingsAmount = Math.max(0, convertedLineRegularTotal - convertedLineTotal);
  const usableSalePriceAr = arabicPriceLabelMatches(storedSalePriceAr, convertedEffPrice)
    ? storedSalePriceAr
    : '';
  const usableRegularPriceAr = arabicPriceLabelMatches(storedRegularPriceAr, convertedEffAED)
    ? storedRegularPriceAr
    : '';
  const displaySalePrice = isArabic && usableSalePriceAr
    ? usableSalePriceAr
    : formatMoney(convertedEffPrice, true);
  const displayRegularPrice = isArabic && usableRegularPriceAr
    ? usableRegularPriceAr
    : formatMoney(convertedEffAED, true);
  const displayMobileSalePrice = (isArabic && usableSalePriceAr && pricingQuantity <= 1)
    ? usableSalePriceAr
    : formatMoney(buyBoxSalePrice, true);
  const displayMobileRegularPrice = (isArabic && usableRegularPriceAr && pricingQuantity <= 1)
    ? usableRegularPriceAr
    : formatMoney(buyBoxRegularPrice, true);
  const displaySavingsAmount = formatMoney(savingsAmount, true);
  const displayMobileSavingsAmount = formatMoney(
    pricingQuantity > 1 ? lineSavingsAmount : savingsAmount,
    true,
  );

  const bundleOptionsPanel = useMemo(() => {
    if (!isBundleModeActive) return null;

    const getBundleTagLabel = (tag) => {
      if (tag === 'MOST_POPULAR') return t('product.mostPopular');
      if (tag === 'BEST_VALUE') return t('product.bestValue');
      return '';
    };

    let bundleRowVariants = [];

    if (isMatrixProduct) {
      const tiers = matrixBundleTiers.length
        ? matrixBundleTiers
        : [...new Set(
          variants
            .map((v) => Number(v?.options?.bundleQty))
            .filter((qty) => Number.isFinite(qty) && qty > 0),
        )].sort((a, b) => a - b);

      bundleRowVariants = tiers
        .map((qty) => matchMatrixVariant(variants, selectedOptions, qty)
          || { options: { bundleQty: qty }, price: product.price, sku: '', stock: 0 })
        .filter((row) => Number(row?.price) > 0);

      if (!bundleRowVariants.length) return null;
    } else if (bulkVariants.length) {
      bundleRowVariants = bulkVariants.slice();
      if (bulkBundleTiers.length) {
        bundleRowVariants = bundleRowVariants.filter(
          (v) => bulkBundleTiers.includes(Number(v.options?.bundleQty)),
        );
      }
    } else {
      return null;
    }

    if (!bundleRowVariants.length) return null;

    return (
      <div className="space-y-2">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-700">
          {t('product.bundleAndSave')}
        </p>
        {bundleRowVariants
          .sort((a, b) => Number(a.options.bundleQty) - Number(b.options.bundleQty))
          .map((v, idx) => {
            const qty = Number(v.options.bundleQty) || 1;
            const isSelected = Number(activeBundleTier) === qty;
            const price = Number(v.price);
            const convertedBundlePrice = convertPrice(price);
            const tag = v.tag || v.options?.tag || '';
            const tagLabel = getBundleTagLabel(tag);
            const bundleImage = getBundleOptionImage(v);
            const label = String(v.options?.bundleTitle || '').trim()
              || (isMatrixProduct
                ? formatBundleTierLabel(qty)
                : (String(v.options?.title || '').trim() || formatBundleTierLabel(qty)));
            const rowOutOfStock = Number(v.stock) <= 0;

            return (
              <button
                key={`${qty}-${idx}`}
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  handleBundleTierSelect(qty);
                }}
                disabled={rowOutOfStock}
                className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-all ${
                  rowOutOfStock
                    ? 'cursor-not-allowed border-gray-200 bg-gray-50 opacity-60'
                    : isSelected
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-gray-300 bg-white hover:border-gray-400'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {bundleImage ? (
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-white">
                      <Image
                        src={bundleImage}
                        alt={label}
                        fill
                        sizes="56px"
                        className="object-contain p-0.5"
                      />
                    </div>
                  ) : null}
                  <div className="flex min-w-0 items-center gap-3">
                    <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      isSelected ? 'border-orange-500' : 'border-gray-400'
                    }`}>
                      {isSelected ? <div className="h-2.5 w-2.5 rounded-full bg-orange-500" /> : null}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">{label}</p>
                        {tagLabel ? (
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wide text-white ${
                              tag === 'BEST_VALUE' ? 'bg-[#C8F404] text-[#05090D]' : 'bg-[#05090D] text-white'
                            }`}
                          >
                            {tagLabel}
                          </span>
                        ) : null}
                      </div>
                      {qty === 2 && !tag ? <p className="mt-0.5 text-xs text-gray-500">{t('product.perfectFor2Pack')}</p> : null}
                      {qty === 3 && !tag ? <p className="mt-0.5 text-xs text-gray-500">{t('product.bestValue')}</p> : null}
                      {rowOutOfStock ? <p className="mt-0.5 text-xs text-red-600">{t('common.outOfStock')}</p> : null}
                      {v.sku ? <p className="mt-0.5 text-[11px] text-gray-400">SKU: {v.sku}</p> : null}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="inline-flex items-baseline gap-1 text-base font-bold text-gray-900">
                    <CurrencySymbol currency={currency} />
                    {formatDisplay(convertedBundlePrice, language)}
                  </div>
                </div>
              </button>
            );
          })}
      </div>
    );
  }, [
    isBundleModeActive,
    isMatrixProduct,
    matrixBundleTiers,
    variants,
    selectedOptions,
    bulkVariants,
    bulkBundleTiers,
    activeBundleTier,
    product.price,
    t,
    convertPrice,
    currency,
    formatDisplay,
    language,
    getBundleOptionImage,
    handleBundleTierSelect,
  ]);

  const localizedProductName = (isArabic && String(product?.nameAr || '').trim())
    ? product.nameAr
    : (product?.name || product?.title || '');
  const safeProductName = sanitizeDisplayText(localizedProductName || t('common.untitledProduct'));
  const productHeading = sanitizeDisplayText(
    getProductPageHeading(product, language) || safeProductName,
  );
  const localizedShortDescription = sanitizeDisplayText(
    (isArabic && String(product?.shortDescriptionAr || '').trim())
      ? product.shortDescriptionAr
      : (product?.shortDescription || product?.attributes?.shortDescription || '')
  );
  const displaySku = sanitizeDisplayText(
    String(selectedVariant?.sku || product?.sku || '').trim(),
  );
  const shortDescription2Html = sanitizeProductRichHtml(
    isArabic
      ? (product?.attributes?.shortDescription2Ar || product?.shortDescription2Ar || product?.shortDescription2 || product?.attributes?.shortDescription2 || '')
      : (product?.shortDescription2 || product?.attributes?.shortDescription2 || '')
  );
  const localizedShortDescription2 = sanitizeDisplayText(shortDescription2Html.replace(/<[^>]*>/g, ' '));
  const aboutThisItemTitle = sanitizeDisplayText(
    (isArabic
      ? (product?.attributes?.aboutThisItemTitleAr || product?.aboutThisItemTitleAr)
      : (product?.attributes?.aboutThisItemTitle || product?.aboutThisItemTitle)
    ) || t('product.aboutThisItem')
  );
  const aboutThisItemBlock = localizedShortDescription2 ? (
    <div>
      <h3 className="hm-pdp-info-card__title">{aboutThisItemTitle}</h3>
      <ProductCollapsibleText
        html={shortDescription2Html}
        collapsible={localizedShortDescription2.length > 180}
        maxHeight={124}
      />
    </div>
  ) : null;

  const productBadgeItems = Array.isArray(product.attributes?.badges) ? product.attributes.badges : [];
  const productBadgesBlock = productBadgeItems.length > 0 ? (
    <div className="flex flex-wrap gap-2">
      {productBadgeItems.map((badge, index) => {
        const badgeLabel = typeof badge === 'string'
          ? badge.trim()
          : String(badge?.label || '').trim();
        if (!badgeLabel) return null;
        const mappedStyle = badgeStyleMap[badgeLabel.toLowerCase()] || {};
        const backgroundColor = badge?.backgroundColor || mappedStyle.backgroundColor || '#565959';
        const textColor = readableBadgeTextColor(
          backgroundColor,
          badge?.textColor || mappedStyle.color || '#ffffff',
        );
        const badgeStyle = {
          backgroundColor,
          color: textColor,
          borderRadius: mappedStyle.borderRadius || '0px',
          '--product-page-badge-color': textColor,
        };
        return (
          <span
            key={`${badgeLabel}-${index}`}
            className="product-page-badge inline-flex items-center px-2.5 py-[3px] text-[12px] font-bold tracking-normal"
            style={badgeStyle}
          >
            {badgeLabel}
          </span>
        );
      })}
    </div>
  ) : null;

  const openBuyboxInfo = () => setDeliveryInfoOpen(true);

  const renderBuyboxInfoTrigger = (className = '') => (
    <button
      type="button"
      onClick={openBuyboxInfo}
      dir={isArabic ? 'rtl' : 'ltr'}
      className={`flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2.5 text-start transition hover:border-slate-200 hover:bg-white md:gap-2 md:px-2 md:py-2 lg:gap-3 lg:px-3 lg:py-3 ${className}`.trim()}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">
          {t('product.deliveryReturnsWarrantyTitle')}
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug text-slate-600">
          {deliverySummary.primary}
        </span>
      </span>
      <ChevronRight
        size={18}
        className={`shrink-0 text-slate-400 ${isArabic ? 'rotate-180' : ''}`}
        aria-hidden="true"
      />
    </button>
  );

  const renderSoldByLine = (className = '', mobile = false) => (
    <div
      dir={isArabic ? 'rtl' : 'ltr'}
      className={`w-full space-y-4 text-start leading-snug text-slate-600 ${mobile ? 'text-xs' : 'text-sm'} ${className}`.trim()}
    >
      <div>
        <p className="font-semibold text-slate-900">{t('product.soldFulfilledTitle')}</p>
        <p className="mt-1">{t('product.trustLine')}</p>
      </div>
      <div>
        <p className="font-semibold text-slate-900">{t('product.warrantyTitle')}</p>
        <p className="mt-1">{t('product.warrantyLine')}</p>
      </div>
    </div>
  );

  const displaySoldCount = Math.max(0, Number(product?.soldCount) || 0);

  const soldProgressPercent = useMemo(() => {
    // Always show a strong "selling fast" fill (80–90%).
    const seed = String(product?._id || product?.slug || displaySoldCount || '0');
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = ((hash << 5) - hash) + seed.charCodeAt(i);
      hash |= 0;
    }
    return 80 + (Math.abs(hash) % 11);
  }, [product?._id, product?.slug, displaySoldCount]);

  const renderSoldCountLine = (className = '') => {
    if (displaySoldCount <= 0) return null;

    return (
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        className={`w-full max-w-[280px] ${className}`.trim()}
      >
        <div className="mb-1.5 flex items-center justify-end">
          <span
            className="inline-flex items-baseline gap-1.5 text-[13px] font-extrabold leading-none tracking-tight"
            style={{ color: '#05090D' }}
          >
            <span className="tabular-nums">{formatCount(displaySoldCount)}</span>
            <span className="uppercase tracking-[0.12em]">
              {isArabic ? 'مباعة' : 'SOLD'}
            </span>
          </span>
        </div>

        <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#eceef2]">
          <div
            className="product-sold-progress-fill absolute inset-y-0 start-0 rounded-full bg-[#C8F404]"
            style={{ width: `${soldProgressPercent}%` }}
            role="progressbar"
            aria-valuenow={soldProgressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('product.soldCount', { count: formatCount(displaySoldCount) })}
          />
        </div>
      </div>
    );
  };

  const mobileProductBrand = sanitizeDisplayText(
    (isArabic && String(product?.brandAr || '').trim())
      ? product.brandAr
      : (product?.brand || '')
  );
  const brandSlug = slugifyCategory(product?.brand || '');
  const brandPageHref = brandSlug ? `/brand/${brandSlug}` : '';
  const mobileArrivalDate = deliveryWindow.primaryArrivalText;
  const qualifiesForFreeMobileDelivery = Boolean(product?.freeShippingEligible)
    || (
      !product?.freeShippingEligible
      && Number(effPrice || 0) >= shippingPreview.freeShippingMin
    );
  const mobileDeliveryFeeLabel = qualifiesForFreeMobileDelivery
    ? t('product.mobile.freeDeliveryFee')
    : t('product.mobile.deliveryFee', {
      amount: formatMoney(convertPrice(shippingPreview.flatRate), true),
    });
  const selectedVariantLabel = formatVariantOptionsLabel(cartVariantOptions)
    || (selectedBundleQty ? `Bundle ${selectedBundleQty}` : 'Default');

  const isSelectionInStock = (() => {
    if (!isStorefrontProductInStock(product) || isGloballyOutOfStock) return false;
    if (!variants.length) {
      const hasStockQty = typeof product.stockQuantity === 'number' ? product.stockQuantity > 0 : true;
      return product.inStock !== false && hasStockQty;
    }
    if (!selectedVariant) {
      return !hasAnyVariantStock && hasProductStockQty;
    }
    if (isBulkBundleProduct || isMatrixProduct || sharedPackPool) {
      const tier = Number(activeBundleTier || selectedVariant?.options?.bundleQty) || 1;
      return getAvailableBundlePacks(product, selectedVariant.options, tier) > 0;
    }
    const variantStock = getVariantStock(selectedVariant);
    if (variantStock > 0) return true;
    // Legacy rows often have stock 0 while product Stock Qty still holds inventory.
    return !hasAnyVariantStock && hasProductStockQty;
  })();

  useEffect(() => {
    if (variantMediaIndex < 0) return;
    setActiveMediaIndex(variantMediaIndex);
    const carousel = mobileCarouselRef.current;
    if (carousel) {
      scrollCarouselToIndex(carousel, variantMediaIndex, 'auto');
    }
    const desktopCarousel = desktopCarouselRef.current;
    if (desktopCarousel?.clientWidth) {
      lockDesktopCarouselScroll();
      scrollCarouselToIndex(desktopCarousel, variantMediaIndex, 'smooth');
    }
  }, [variantMediaIndex]);

  useEffect(() => {
    const initial = getInitialSelectedOptions(variantOptionGroups);
    const colorValues = variantOptionGroups.find((group) => group.key === 'color')?.values || [];
    const sizeValues = variantOptionGroups.find((group) => group.key === 'size')?.values || [];
    if (!initial.color && product.colors?.[0] && colorValues.includes(product.colors[0])) {
      initial.color = product.colors[0];
    }
    if (!initial.size && product.sizes?.[0] && sizeValues.includes(product.sizes[0])) {
      initial.size = product.sizes[0];
    }

    const availableVariants = variants.filter((variant) => !isBulkBundleVariant(variant) && (variant?.stock ?? 0) > 0);
    if (availableVariants.length === 1) {
      const variant = availableVariants[0];
      variantOptionGroups.forEach((group) => {
        if (variant.options?.[group.key]) initial[group.key] = variant.options[group.key];
      });
      setSelectedOptions(limitSelectedOptionsToGroups(
        sanitizeSelectedOptions(variants, initial, { isBulkBundleVariant }),
        variantOptionGroups,
      ));
      return;
    }

    variantOptionGroups.forEach((group) => {
      const availableValues = group.values.filter((value) => isVariantOptionValueAvailable(
        variants,
        initial,
        group.key,
        value,
        { isBulkBundleVariant },
      ));
      if (availableValues.length === 1) initial[group.key] = availableValues[0];
    });
    setSelectedOptions(limitSelectedOptionsToGroups(
      sanitizeSelectedOptions(variants, initial, { isBulkBundleVariant }),
      variantOptionGroups,
    ));
  }, [product?._id]);

  const imageContainerRef = useRef(null);
  const [showZoom, setShowZoom] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 0.5, y: 0.5 });
  const [zoomPanelPos, setZoomPanelPos] = useState({ top: 0, left: 0, height: 0, width: 0, panelSize: 420 });
  const [zoomPortalReady, setZoomPortalReady] = useState(false);
  const [showFullViewGallery, setShowFullViewGallery] = useState(false);
  const [fullViewIndex, setFullViewIndex] = useState(0);

  useEffect(() => {
    setZoomPortalReady(true);
  }, []);

  useEffect(() => {
    if (!showFbtPopup) return undefined;

    setShowZoom(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setShowFbtPopup(false);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showFbtPopup]);

  const isRtlLayout = useCallback(() => {
    if (typeof document === 'undefined') return isArabic;
    return document.documentElement.getAttribute('dir') === 'rtl' || isArabic;
  }, [isArabic]);

  const computeZoomPanelPosition = useCallback((rect) => {
    const panelSize = Math.min(Math.max(rect.height, 360), 520);
    const gap = 12;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const rtl = isRtlLayout();

    const spaceOnLeft = rect.left - gap;
    const spaceOnRight = viewportWidth - rect.right - gap;

    let left;
    if (rtl) {
      left = spaceOnLeft >= panelSize
        ? rect.left - panelSize - gap
        : rect.right + gap;
    } else {
      left = spaceOnRight >= panelSize
        ? rect.right + gap
        : rect.left - panelSize - gap;
    }

    left = Math.max(gap, Math.min(left, viewportWidth - panelSize - gap));
    const top = Math.max(gap, Math.min(rect.top, viewportHeight - panelSize - gap));

    return { top, left, height: rect.height, width: rect.width, panelSize };
  }, [isRtlLayout]);

  const handleImageMouseMove = (e) => {
    const rect = imageContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const y = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    setZoomPos({ x, y });
    setZoomPanelPos(computeZoomPanelPosition(rect));
  };

  const renderZoomPanel = () => {
    if (!showZoom || showFbtPopup || !mainImage || activeMedia?.type === 'video' || !zoomPortalReady) return null;

    const panelSize = zoomPanelPos.panelSize || Math.min(Math.max(zoomPanelPos.height, 360), 520);

    return createPortal(
      <div
        style={{
          position: 'fixed',
          top: zoomPanelPos.top,
          left: zoomPanelPos.left,
          width: panelSize,
          height: panelSize,
          backgroundImage: `url(${mainImage})`,
          backgroundSize: '400% 400%',
          backgroundPosition: `${zoomPos.x * 100}% ${zoomPos.y * 100}%`,
          backgroundRepeat: 'no-repeat',
          backgroundColor: '#fff',
          zIndex: 99999,
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
          pointerEvents: 'none',
        }}
      />,
      document.body
    );
  };

  const renderFbtPopup = () => {
    if (!showFbtPopup || !fbtEnabled || fbtProducts.length === 0 || !zoomPortalReady) return null;

    const closeFbtPopup = () => setShowFbtPopup(false);

    return createPortal(
      <div
        className="fixed inset-0 z-[10050] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:bg-black/60 sm:p-4 sm:backdrop-blur-[2px]"
        onClick={closeFbtPopup}
        role="dialog"
        aria-modal="true"
        aria-label={isArabic ? 'يُشترى معًا غالبًا' : 'Frequently bought together'}
      >
        <div
          className="flex w-full max-w-md max-h-[82vh] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[min(88vh,720px)] sm:max-w-4xl sm:rounded-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold leading-snug text-gray-900 sm:text-xl">
                {isArabic ? 'يُشترى معًا غالبًا' : 'Frequently Bought Together'}
              </h3>
              <p className="mt-0.5 text-[11px] text-gray-500 sm:mt-1 sm:text-sm">
                {isArabic ? `${totalBundleItems} عناصر · ` : `${totalBundleItems} items · `}
                <span className="inline-flex items-baseline gap-1">
                  <CurrencySymbol currency={currency} />
                  {formatDisplay(convertPrice(bundleTotal), language)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={closeFbtPopup}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 sm:h-9 sm:w-9"
              aria-label={isArabic ? 'إغلاق' : 'Close'}
            >
              <X size={18} className="sm:hidden" />
              <X size={20} className="hidden sm:block" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:overflow-hidden sm:px-6 sm:py-5">
            <div className="space-y-2 sm:hidden">
              {allFbtCards.map((card) => (
                <label
                  key={`popup-mobile-${card._id}`}
                  onClick={handleFbtPopupCardClick}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
                    card.checked
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-gray-200 bg-white opacity-80'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={card.checked}
                    readOnly={card.isMain}
                    onChange={card.isMain ? undefined : () => toggleFbtProduct(card._id)}
                    className="h-4 w-4 shrink-0 rounded accent-blue-600"
                  />
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                    <div className="relative h-11 w-11">
                      <Image
                        src={card.image || PLACEHOLDER_IMAGE}
                        alt={card.name}
                        fill
                        className="pointer-events-none object-contain"
                        draggable={false}
                      />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[12px] leading-snug text-gray-800">{card.name}</p>
                    {card.isMain ? (
                      <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-400">
                        {isArabic ? 'هذا المنتج' : 'This item'}
                      </p>
                    ) : null}
                    <p className="mt-1 inline-flex items-baseline gap-1 text-[13px] font-bold text-gray-900">
                      <CurrencySymbol currency={currency} />
                      {formatDisplay(convertPrice(card.price), language)}
                    </p>
                  </div>
                </label>
              ))}
            </div>

            <div
              ref={fbtPopupScrollRef}
              role="region"
              aria-label={isArabic ? 'منتجات الحزمة' : 'Bundle products'}
              onPointerDown={handleFbtPopupPointerDown}
              className={`hidden overflow-x-auto scrollbar-hide overscroll-x-contain select-none sm:block ${
                fbtPopupIsDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={fbtPopupTrackStyle}
            >
              <div className="flex min-w-max items-stretch gap-2 pb-1">
                {allFbtCards.map((card, index, arr) => (
                  <div key={card._id} className="flex items-center gap-2">
                    <label
                      onClick={handleFbtPopupCardClick}
                      className={`relative flex w-[164px] flex-col rounded-xl border-2 p-3 transition ${
                        card.checked
                          ? 'border-slate-900 bg-slate-50 shadow-sm'
                          : 'border-gray-200 bg-white opacity-80'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={card.checked}
                        readOnly={card.isMain}
                        onChange={card.isMain ? undefined : () => toggleFbtProduct(card._id)}
                        className="absolute left-3 top-3 h-4 w-4 rounded accent-blue-600"
                      />
                      <div className="mx-auto mt-2 flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-lg bg-gray-50">
                        <div className="relative h-[72px] w-[72px]">
                          <Image
                            src={card.image || PLACEHOLDER_IMAGE}
                            alt={card.name}
                            fill
                            className="pointer-events-none object-contain"
                            draggable={false}
                          />
                        </div>
                      </div>
                      <p className="mt-3 min-h-[36px] text-[12px] leading-snug text-gray-700 line-clamp-2">
                        {card.name}
                      </p>
                      {card.isMain ? (
                        <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-gray-400">
                          {isArabic ? 'هذا المنتج' : 'This item'}
                        </p>
                      ) : null}
                      <p className="mt-1 inline-flex items-baseline gap-1 text-[15px] font-bold text-gray-900">
                        <CurrencySymbol currency={currency} />
                        {formatDisplay(convertPrice(card.price), language)}
                      </p>
                    </label>
                    {index < arr.length - 1 ? (
                      <span className="px-1 text-2xl font-light text-gray-300" aria-hidden="true">+</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 bg-gray-50 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 shrink-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 sm:text-[11px]">
                  {isArabic ? 'الإجمالي' : 'Total'}
                </p>
                <p className="inline-flex items-baseline gap-1 text-[17px] font-bold text-gray-900 sm:text-xl">
                  <CurrencySymbol currency={currency} />
                  {formatDisplay(convertPrice(bundleTotal), language)}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await handleAddBundleToCart();
                  closeFbtPopup();
                }}
                disabled={selectedAddonProducts.length === 0}
                className="h-10 min-w-0 flex-1 rounded-lg bg-yellow-400 px-4 text-[13px] font-bold text-gray-900 transition hover:bg-yellow-500 disabled:cursor-not-allowed disabled:opacity-50 sm:h-12 sm:flex-none sm:rounded-xl sm:px-6 sm:text-sm sm:min-w-[220px]"
              >
                {isArabic
                  ? `اشترِ ${totalBundleItems} معًا`
                  : `Buy ${totalBundleItems} together`}
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  const openFullViewGallery = useCallback(() => {
    setFullViewIndex(activeMediaIndex);
    setShowZoom(false);
    setShowFullViewGallery(true);
  }, [activeMediaIndex]);

  const closeFullViewGallery = useCallback(() => {
    setActiveMediaIndex(fullViewIndex);
    setShowFullViewGallery(false);
  }, [fullViewIndex]);

  const goToPreviousFullView = useCallback(() => {
    if (mediaGallery.length <= 1) return;
    setFullViewIndex((prev) => (prev - 1 + mediaGallery.length) % mediaGallery.length);
  }, [mediaGallery.length]);

  const goToNextFullView = useCallback(() => {
    if (mediaGallery.length <= 1) return;
    setFullViewIndex((prev) => (prev + 1) % mediaGallery.length);
  }, [mediaGallery.length]);

  useEffect(() => {
    if (!showFullViewGallery) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeFullViewGallery();
      if (event.key === 'ArrowLeft') goToPreviousFullView();
      if (event.key === 'ArrowRight') goToNextFullView();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showFullViewGallery, closeFullViewGallery, goToPreviousFullView, goToNextFullView]);

  const renderFullViewGallery = () => {
    if (!showFullViewGallery || !zoomPortalReady || mediaGallery.length === 0) return null;

    const current = mediaGallery[fullViewIndex] || mediaGallery[0];

    return createPortal(
      <div
        className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/92 p-4"
        onClick={closeFullViewGallery}
        role="dialog"
        aria-modal="true"
        aria-label="Product image gallery"
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            closeFullViewGallery();
          }}
          className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          aria-label="Close gallery"
        >
          <X size={22} />
        </button>

        {mediaGallery.length > 1 ? (
          <>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                goToPreviousFullView();
              }}
              className="absolute left-3 top-1/2 z-10 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:left-6"
              aria-label="Previous image"
            >
              <ChevronLeft size={28} />
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                goToNextFullView();
              }}
              className="absolute right-3 top-1/2 z-10 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:right-6"
              aria-label="Next image"
            >
              <ChevronRight size={28} />
            </button>
          </>
        ) : null}

        <div
          className="relative flex h-[min(85vh,900px)] w-full max-w-5xl items-center justify-center"
          onClick={(event) => event.stopPropagation()}
        >
          {current?.type === 'video' ? (
            <video
              key={current.src}
              src={current.src}
              poster={current.poster || PLACEHOLDER_IMAGE}
              controls
              playsInline
              preload="metadata"
              className="max-h-[85vh] max-w-full rounded-lg"
            />
          ) : (
            <Image
              src={current?.src || PLACEHOLDER_IMAGE}
              alt={`${safeProductName} ${fullViewIndex + 1}`}
              width={1200}
              height={1200}
              quality={75}
              className="max-h-[85vh] w-auto max-w-full object-contain"
              priority
              onError={(event) => { event.currentTarget.src = PLACEHOLDER_IMAGE; }}
            />
          )}

          {mediaGallery.length > 1 ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden flex-col items-center bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-4 pt-14 md:flex">
              <div className="pointer-events-auto mb-3 rounded-full bg-black/45 px-4 py-1 text-sm font-medium text-white">
                {fullViewIndex + 1} / {mediaGallery.length}
              </div>
              <div className="pointer-events-auto flex max-w-full gap-2 overflow-x-auto px-1 py-1 scrollbar-hide">
                {mediaGallery.map((item, index) => (
                  <button
                    key={`fullview-thumb-${item.src}-${index}`}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFullViewIndex(index);
                    }}
                    className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 transition ${
                      fullViewIndex === index ? 'border-orange-500' : 'border-white/35 hover:border-white/70'
                    }`}
                    aria-label={`View image ${index + 1}`}
                  >
                    <Image
                      src={item.poster || item.src || PLACEHOLDER_IMAGE}
                      alt=""
                      width={56}
                      height={56}
                      className="h-full w-full object-cover"
                      onError={(event) => { event.currentTarget.src = PLACEHOLDER_IMAGE; }}
                    />
                    {item.type === 'video' ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {mediaGallery.length > 1 ? (
          <>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1.5 text-sm font-medium text-white md:hidden">
              {fullViewIndex + 1} / {mediaGallery.length}
            </div>
            <div className="absolute bottom-16 left-1/2 flex max-w-[min(90vw,640px)] -translate-x-1/2 gap-2 overflow-x-auto px-2 py-1 scrollbar-hide md:hidden">
              {mediaGallery.map((item, index) => (
                <button
                  key={`fullview-thumb-mobile-${item.src}-${index}`}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setFullViewIndex(index);
                  }}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 transition ${
                    fullViewIndex === index ? 'border-orange-500' : 'border-white/30 hover:border-white/60'
                  }`}
                  aria-label={`View image ${index + 1}`}
                >
                  <Image
                    src={item.poster || item.src || PLACEHOLDER_IMAGE}
                    alt=""
                    width={56}
                    height={56}
                    className="h-full w-full object-cover"
                    onError={(event) => { event.currentTarget.src = PLACEHOLDER_IMAGE; }}
                  />
                  {item.type === 'video' ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>,
      document.body
    );
  };

  const aspectRatioClass = getProductImageAspectRatioClass(product.imageAspectRatio);
  const aspectRatioValue = getProductImageAspectRatioValue(product.imageAspectRatio);
  const aspectRatioFactor = getProductImageAspectRatioFactor(product.imageAspectRatio);

  const activeImageIndex = useMemo(() => {
    if (!mediaGallery.length) return 0;
    return activeMediaIndex;
  }, [mediaGallery.length, activeMediaIndex]);

  const goToMobileImage = (index, smooth = true) => {
    if (!mediaGallery.length) return;
    const safeIndex = Math.max(0, Math.min(index, mediaGallery.length - 1));
    setShowZoom(false);
    setActiveMediaIndex(safeIndex);
    const carousel = mobileCarouselRef.current;
    if (carousel) {
      scrollCarouselToIndex(carousel, safeIndex, smooth ? 'smooth' : 'auto');
    }
  };

  const handleMobileCarouselScroll = () => {
    if (mobileCarouselScrollRaf.current) {
      cancelAnimationFrame(mobileCarouselScrollRaf.current);
    }
    mobileCarouselScrollRaf.current = requestAnimationFrame(() => {
      const carousel = mobileCarouselRef.current;
      if (!carousel || !mediaGallery.length) return;
      const index = getCarouselIndexFromScroll(carousel);
      const safeIndex = Math.max(0, Math.min(index, mediaGallery.length - 1));
      setActiveMediaIndex(safeIndex);
    });
  };

  useEffect(() => {
    setActiveMediaIndex(0);
    const mobileCarousel = mobileCarouselRef.current;
    if (mobileCarousel) {
      mobileCarousel.scrollLeft = 0;
    }
    const desktopCarousel = desktopCarouselRef.current;
    if (desktopCarousel) {
      desktopCarousel.scrollLeft = 0;
    }
  }, [product._id]);

  const lockDesktopCarouselScroll = useCallback(() => {
    desktopCarouselLockRef.current = true;
    if (desktopCarouselLockTimer.current) clearTimeout(desktopCarouselLockTimer.current);
    desktopCarouselLockTimer.current = setTimeout(() => {
      desktopCarouselLockRef.current = false;
    }, 700);
  }, []);

  const selectGalleryIndex = useCallback((index, smooth = true) => {
    if (!mediaGallery.length) return;
    const safeIndex = Math.max(0, Math.min(index, mediaGallery.length - 1));
    setShowZoom(false);
    setActiveMediaIndex(safeIndex);
    const carousel = desktopCarouselRef.current;
    if (carousel?.clientWidth) {
      lockDesktopCarouselScroll();
      scrollCarouselToIndex(carousel, safeIndex, smooth ? 'smooth' : 'auto');
    }
  }, [lockDesktopCarouselScroll, mediaGallery.length]);

  const handleDesktopCarouselScroll = () => {
    if (desktopCarouselLockRef.current) return;
    if (desktopCarouselScrollRaf.current) {
      cancelAnimationFrame(desktopCarouselScrollRaf.current);
    }
    desktopCarouselScrollRaf.current = requestAnimationFrame(() => {
      if (desktopCarouselLockRef.current) return;
      const carousel = desktopCarouselRef.current;
      if (!carousel?.clientWidth || !mediaGallery.length) return;
      const index = getCarouselIndexFromScroll(carousel);
      const safeIndex = Math.max(0, Math.min(index, mediaGallery.length - 1));
      setActiveMediaIndex(safeIndex);
    });
  };

  const goToPreviousDesktopImage = useCallback(() => {
    if (mediaGallery.length <= 1) return;
    selectGalleryIndex((activeMediaIndex - 1 + mediaGallery.length) % mediaGallery.length);
  }, [activeMediaIndex, mediaGallery.length, selectGalleryIndex]);

  const goToNextDesktopImage = useCallback(() => {
    if (mediaGallery.length <= 1) return;
    selectGalleryIndex((activeMediaIndex + 1) % mediaGallery.length);
  }, [activeMediaIndex, mediaGallery.length, selectGalleryIndex]);

  const goToPreviousMobileImage = () => {
    if (mediaGallery.length <= 1) return;
    goToMobileImage((activeMediaIndex - 1 + mediaGallery.length) % mediaGallery.length);
  };

  const goToNextMobileImage = () => {
    if (mediaGallery.length <= 1) return;
    goToMobileImage((activeMediaIndex + 1) % mediaGallery.length);
  };

  useEffect(() => {
    if (showFullViewGallery || mediaGallery.length <= 1) return undefined;

    const onKeyDown = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches) return;
      event.preventDefault();
      if (event.key === 'ArrowLeft') goToPreviousDesktopImage();
      if (event.key === 'ArrowRight') goToNextDesktopImage();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFullViewGallery, mediaGallery.length, goToPreviousDesktopImage, goToNextDesktopImage]);

  useLayoutEffect(() => {
    const strip = mobileThumbnailsRef.current;
    if (!strip || typeof ResizeObserver === 'undefined') return undefined;

    const update = () => {
      if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) return;
      const layout = getMobileThumbLayout(getMobileThumbAvailableWidth(strip), mediaGallery.length);
      mobileThumbVisibleCountRef.current = layout.visibleCount;
      setMobileThumbSize((current) => (Math.abs(current - layout.size) < 0.5 ? current : layout.size));
      setMobileThumbFit(layout.fit);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    const frame = strip.parentElement?.parentElement?.querySelector('.product-mobile-frame');
    if (frame) observer.observe(frame);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [mediaGallery.length]);

  useEffect(() => {
    const container = mobileThumbnailsRef.current;
    if (!container) return;
    alignMobileThumbStrip(
      container,
      activeImageIndex,
      mobileThumbVisibleCountRef.current,
    );
  }, [activeImageIndex, mobileThumbSize, mobileThumbFit, isArabic]);

  useEffect(() => {
    const container = desktopThumbnailsRef.current;
    if (!container) return;
    scrollThumbnailInStrip(container, container.children[activeMediaIndex]);
  }, [activeMediaIndex]);

  useEffect(() => {
    const carousel = desktopCarouselRef.current;
    if (!carousel?.clientWidth || !mediaGallery.length) return;
    if (getCarouselIndexFromScroll(carousel) === activeMediaIndex) return;
    lockDesktopCarouselScroll();
    scrollCarouselToIndex(carousel, activeMediaIndex, 'smooth');
  }, [activeMediaIndex, lockDesktopCarouselScroll, mediaGallery.length]);

  useEffect(() => {
    const carousel = desktopCarouselRef.current;
    if (!carousel || typeof ResizeObserver === 'undefined') return undefined;
    let lastWidth = carousel.clientWidth;
    const syncCarouselSize = () => {
      if (!carousel.clientWidth || carousel.clientWidth === lastWidth) return;
      lastWidth = carousel.clientWidth;
      lockDesktopCarouselScroll();
      scrollCarouselToIndex(carousel, activeMediaIndex, 'auto');
    };
    const observer = new ResizeObserver(syncCarouselSize);
    observer.observe(carousel);
    return () => observer.disconnect();
  }, [activeMediaIndex, lockDesktopCarouselScroll, mediaGallery.length]);

  useEffect(() => () => {
    if (mobileCarouselScrollRaf.current) {
      cancelAnimationFrame(mobileCarouselScrollRaf.current);
    }
    if (desktopCarouselScrollRaf.current) {
      cancelAnimationFrame(desktopCarouselScrollRaf.current);
    }
    if (desktopCarouselLockTimer.current) {
      clearTimeout(desktopCarouselLockTimer.current);
    }
  }, []);

  // Check wishlist status
  useEffect(() => {
    checkWishlistStatus();
  }, [isSignedIn, product._id]);

  useEffect(() => {
    const handleWishlistUpdate = () => {
      checkWishlistStatus();
    };

    window.addEventListener('wishlistUpdated', handleWishlistUpdate);
    return () => window.removeEventListener('wishlistUpdated', handleWishlistUpdate);
  }, [isSignedIn, product._id, user]);

  const checkWishlistStatus = async () => {
    const productId = String(product?._id || product?.id || '').trim();
    if (!productId) {
      setIsInWishlist(false);
      return;
    }

    try {
      if (isSignedIn) {
        // Check server wishlist for signed-in users
        const token = await getToken();
        if (!token) return;
        const { data } = await axios.get('/api/wishlist', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const isInList = data.wishlist?.some((item) => String(item?.productId) === productId);
        setIsInWishlist(isInList);
      } else {
        // Check localStorage for guests
        const guestWishlist = JSON.parse(localStorage.getItem('guestWishlist') || '[]');
        const isInList = guestWishlist.some((item) => item && String(item.productId) === productId);
        setIsInWishlist(isInList);
      }
    } catch (error) {
      console.error('Error checking wishlist status:', error);
    }
  };

  const showActionToast = (payload) => {
    if (actionToastTimerRef.current) {
      clearTimeout(actionToastTimerRef.current);
    }
    setActionToast(payload);
    actionToastTimerRef.current = setTimeout(() => {
      setActionToast(null);
      actionToastTimerRef.current = null;
    }, payload.duration || 4500);
  };

  const notifyCartAdded = () => {
    openAddToCartPopup(product);
  };

  const notifyWishlistUpdate = (type) => {
    if (type === 'added') {
      showActionToast({
        variant: 'wishlist',
        title: t('product.addedToWishlistToast'),
        subtitle: t('product.addedToWishlistSubtitle'),
        actionLabel: t('product.viewWishlist'),
        actionHref: '/wishlist',
        duration: 4500,
      });
      return;
    }

    if (type === 'removed') {
      showActionToast({
        variant: 'wishlist-removed',
        title: t('product.removedFromWishlistToast'),
        duration: 4500,
      });
      return;
    }

    showActionToast({
      variant: 'wishlist-removed',
      title: t('common.wishlistUpdateFailed'),
      duration: 4500,
    });
  };

  const handleWishlist = async (event) => {
    if (wishlistLoading) return;
    const flyFrom = event?.currentTarget || null;
    const adding = !isInWishlist;

    try {
      setWishlistLoading(true);

      if (isSignedIn) {
        // Handle server wishlist for signed-in users
        const action = isInWishlist ? 'remove' : 'add';
        const token = await getToken();
        if (!token) throw new Error('No auth token');
        await axios.post('/api/wishlist', { 
          productId: String(product._id || product.id), 
          action 
        }, {
          headers: { Authorization: `Bearer ${token}` },
        });
        
        setIsInWishlist(!isInWishlist);
        notifyWishlistUpdate(isInWishlist ? 'removed' : 'added');
        window.dispatchEvent(new Event('wishlistUpdated'));
        if (adding) playWishlistFlyAnimation(flyFrom);
      } else {
        // Handle localStorage wishlist for guests
        const guestWishlist = JSON.parse(localStorage.getItem('guestWishlist') || '[]');
        
        if (isInWishlist) {
          // Remove from wishlist
          const productId = String(product._id || product.id);
          const updatedWishlist = guestWishlist.filter((item) => item && String(item.productId) !== productId);
          localStorage.setItem('guestWishlist', JSON.stringify(updatedWishlist));
          setIsInWishlist(false);
          notifyWishlistUpdate('removed');
        } else {
          // Add to wishlist with product details
          const wishlistItem = {
            productId: String(product._id || product.id),
            slug: product.slug,
            name: product.name,
            price: effPrice,
            AED: effAED,
            images: normalizeImages(product.images),
            discount: discountPercent,
            inStock: product.inStock,
            addedAt: new Date().toISOString()
          };
          guestWishlist.push(wishlistItem);
          localStorage.setItem('guestWishlist', JSON.stringify(guestWishlist));
          setIsInWishlist(true);
          notifyWishlistUpdate('added');
          playWishlistFlyAnimation(flyFrom);
        }
        
        window.dispatchEvent(new Event('wishlistUpdated'));
      }
    } catch (error) {
      console.error('Error updating wishlist:', error);
      notifyWishlistUpdate('error');
    } finally {
      setWishlistLoading(false);
    }
  };

  const trackSelectionAddedToCart = (packsAdded) => {
    const packs = Math.max(1, Number(packsAdded) || 1);
    let unitPrice = Number(effPrice || product.price || 0);
    if (isBulkBundleProduct) {
      const { bundleTier } = resolveBulkBundleCartFromUiQty(quantity, product, bulkBundleTiers);
      unitPrice = Number(findBulkBundleVariant(product, bundleTier)?.price ?? unitPrice);
    } else if (isMatrixProduct) {
      unitPrice = Number(
        matchMatrixVariant(variants, selectedOptions, activeBundleTier)?.price ?? unitPrice,
      );
    }

    trackProductAddToCart({
      product,
      productId: product._id || product.id,
      name: product.name || product.title || 'Product',
      price: unitPrice,
      quantity: packs,
      currency: 'AED',
      variantOptions: selectedOptions,
    });
  };

  const handleOrderNow = () => {
    if (isOrderingNow || addingToCartRef.current || !isSelectionInStock || maxOrderQty <= 0) return;
    setIsOrderingNow(true);
    try {
      const packsAdded = upsertProductCartLines(quantity);
      if (packsAdded) trackSelectionAddedToCart(packsAdded);
      router.push('/checkout');
    } catch (error) {
      console.error('Order now failed:', error);
      setIsOrderingNow(false);
    }
  };

  const handleAddToCart = async () => {
    if (isOrderingNow || addingToCartRef.current || !isSelectionInStock || maxOrderQty <= 0) return;
    addingToCartRef.current = true;
    setIsAddingToCart(true);

    try {
      const minimumWait = new Promise((resolve) => window.setTimeout(resolve, ADD_TO_CART_LOADER_MS));
      const packsAdded = upsertProductCartLines(quantity);
      if (packsAdded) trackSelectionAddedToCart(packsAdded);

      if (isSignedIn) {
        try {
          await dispatch(uploadCart()).unwrap();
        } catch (error) {
          console.error('Error uploading cart:', error);
        }
      }

      await minimumWait;
    } finally {
      addingToCartRef.current = false;
      setIsAddingToCart(false);
    }

    notifyCartAdded();
  };

  const cartMatchesSelection = useMemo(() => {
    if (!Number.isFinite(cartQty) || cartQty <= 0) return false;
    if (isBulkBundleProduct) {
      if (!bundleCartSelectionMatches(cartEntry, product, selectedBundleQty)) {
        return false;
      }
      const lineDisplay = resolveCartDisplayQuantity(
        product,
        cartEntry,
        cartQty,
        selectedBundleQty,
      );
      if (Number(quantity) !== lineDisplay) return false;
    }
    return cartVariantOptionsMatch(cartEntry?.variantOptions, cartVariantOptions);
  }, [
    cartQty,
    cartEntry,
    cartVariantOptions,
    isBulkBundleProduct,
    product,
    selectedBundleQty,
    quantity,
  ]);

  const isBuyActionPending = isOrderingNow || isAddingToCart;
  const showCartMatchedUi = cartUiReady && cartMatchesSelection && !isBuyActionPending;

  // Reset quantity/tier when switching products — not when the user picks a bundle tier.
  useEffect(() => {
    prevSelectedOptionsKeyRef.current = null;
    if (isBulkBundleProduct && bulkBundleTiers.length > 0) {
      const initialTier = bulkBundleTiers[0];
      setSelectedBundleQty(initialTier);
      setQuantity(initialTier);
    } else if (isMatrixProduct && matrixBundleTiers.length > 0) {
      setSelectedBundleQty(matrixBundleTiers[0]);
      setQuantity(1);
    } else {
      setQuantity(1);
    }
  }, [product?._id]);

  // Matrix only: reset bundle tier when color/size (or other option) changes.
  const selectedOptionsKey = useMemo(
    () => JSON.stringify(selectedOptions),
    [selectedOptions],
  );

  useEffect(() => {
    if (!isMatrixProduct || matrixBundleTiers.length === 0) return;
    if (prevSelectedOptionsKeyRef.current === null) {
      prevSelectedOptionsKeyRef.current = selectedOptionsKey;
      return;
    }
    if (prevSelectedOptionsKeyRef.current === selectedOptionsKey) return;
    prevSelectedOptionsKeyRef.current = selectedOptionsKey;
    setSelectedBundleQty(matrixBundleTiers[0]);
    setQuantity(1);
  }, [isMatrixProduct, selectedOptionsKey, matrixBundleTiers]);

  // Keep the selected pack tier when only stock/availability recalculates tiers.
  useEffect(() => {
    if (!isMatrixProduct || matrixBundleTiers.length === 0) return;
    setSelectedBundleQty((prev) => {
      const current = Number(prev);
      if (current && matrixBundleTiers.includes(current)) return prev;
      return matrixBundleTiers[0];
    });
  }, [isMatrixProduct, matrixBundleTiers]);

  useEffect(() => {
    if (!isBulkBundleProduct || bulkBundleTiers.length === 0) return;
    setSelectedBundleQty((prev) => {
      const current = Number(prev);
      if (current && bulkBundleTiers.includes(current)) return prev;
      return bulkBundleTiers[0];
    });
  }, [isBulkBundleProduct, bulkBundleTiers]);

  useEffect(() => {
    if (!cartMatchesSelection) return;
    if (isBulkBundleProduct && cartBundleTier) {
      setSelectedBundleQty(cartBundleTier);
      setQuantity(cartDisplayQty);
      return;
    }
    if (isCartMatrixLine && cartBundleTier) {
      setSelectedBundleQty(cartBundleTier);
      setQuantity(cartQty);
      return;
    }
    setQuantity(cartQty);
  }, [
    cartMatchesSelection,
    product?._id,
    cartQty,
    cartDisplayQty,
    isCartMatrixLine,
    isBulkBundleProduct,
    cartBundleTier,
  ]);

  const isBulkSingleTierPack = isBulkBundleProduct
    && cartQty === 1
    && bulkBundleTiers.includes(Number(cartEntry?.variantOptions?.bundleQty));

  const stepProductBulkTier = useCallback(async (direction) => {
    if (!isBulkBundleProduct || !cartEntry || cartQty <= 0) return;

    const result = adjustBundleCartTier(cartEntry, product, direction === 1 ? 'up' : 'down');
    if (result === 'remove') {
      dispatch(deleteItemFromCart({ productId: cartProductId }));
    } else if (result) {
      dispatch(setCartEntry({ productId: cartProductId, entry: result }));
    }

    if (isSignedIn) {
      try { await dispatch(uploadCart()).unwrap(); } catch (_) {}
    }
  }, [
    isBulkBundleProduct,
    cartEntry,
    cartQty,
    product,
    cartProductId,
    dispatch,
    isSignedIn,
  ]);

  const isAtMaxBulkTier = isBulkBundleProduct
    && bulkBundleTiers.length > 0
    && Number(activeBundleTier) >= bulkBundleTiers[bulkBundleTiers.length - 1]
    && isBulkSingleTierPack;

  // Toggle FBT product selection
  const toggleFbtProduct = (productId) => {
    const nextSelected = !selectedFbtProducts[productId];
    const selectedProduct = fbtProducts.find((p) => String(p._id) === String(productId));
    pushDataLayerEvent(nextSelected ? 'fbt_item_selected' : 'fbt_item_unselected', {
      currency: 'AED',
      items: selectedProduct ? [{
        item_id: String(selectedProduct._id),
        item_name: selectedProduct.name || 'Product',
        price: Number(selectedProduct.price || 0),
        quantity: 1,
      }] : [],
    });
    trackCustomerBehavior(nextSelected ? 'fbt_item_selected' : 'fbt_item_unselected', {
      selectedProductId: selectedProduct?._id ? String(selectedProduct._id) : null,
      selectedProductPrice: selectedProduct?.price ?? null,
    });

    setSelectedFbtProducts(prev => ({
      ...prev,
      [productId]: nextSelected
    }));
  };

  // Calculate FBT bundle total
  const calculateFbtTotal = () => calculateFbtBundleTotal({
    mainPrice: effPrice,
    addonProducts: fbtProducts.filter((p) => selectedFbtProducts[p._id] && isValidFbtPrice(p.price)),
    bundlePrice: fbtBundlePrice,
    bundleDiscount: fbtBundleDiscount,
  });

  // Add all selected FBT products to cart
  const handleAddBundleToCart = async () => {
    const selectedBundleProducts = fbtProducts.filter((p) => selectedFbtProducts[p._id] && isValidFbtPrice(p.price));
    if (selectedBundleProducts.length === 0) return;

    const bundleTotal = calculateFbtTotal();

    pushDataLayerEvent('fbt_add_bundle_clicked', {
      currency: 'AED',
      value: Number(bundleTotal || 0),
      items: [
        {
          item_id: String(product._id || ''),
          item_name: product.name || 'Main product',
          price: Number(effPrice || 0),
          quantity: 1,
        },
        ...selectedBundleProducts.map((p) => ({
            item_id: String(p._id),
            item_name: p.name || 'Product',
            price: Number(p.price || 0),
            quantity: 1,
          })),
      ],
    });
    trackCustomerBehavior('fbt_add_bundle_clicked', {
      relatedProductIds: selectedBundleProducts.map((p) => String(p._id)),
    });

    const priceByProductId = distributeFbtLinePrices({
      mainProductId: cartProductId,
      mainPrice: effPrice,
      addonProducts: selectedBundleProducts,
      bundleTotal,
    });
    const fbtBundle = buildFbtBundleCartMeta(
      cartProductId,
      selectedBundleProducts.map((p) => p._id),
    );

    trackProductAddToCart({
      product,
      productId: cartProductId,
      name: product.name || product.title || 'Product',
      price: Number(priceByProductId.get(cartProductId) ?? effPrice ?? 0),
      quantity: 1,
      currency: 'AED',
    });

    dispatch(setCartEntry({
      productId: cartProductId,
      entry: {
        quantity: 1,
        price: priceByProductId.get(cartProductId) ?? effPrice,
        variantOptions: cartVariantOptions,
        maxQty: maxOrderQty,
        fbtBundle,
      },
    }));

    selectedBundleProducts.forEach((p) => {
      const productId = String(p._id);
      trackProductAddToCart({
        product: p,
        productId,
        name: p.name || 'Product',
        price: Number(priceByProductId.get(productId) ?? p.price ?? 0),
        quantity: 1,
        currency: 'AED',
      });
      dispatch(setCartEntry({
        productId,
        entry: {
          quantity: 1,
          price: priceByProductId.get(productId) ?? p.price,
          fbtBundle,
        },
      }));
    });
    
    // Upload to server if signed in
    if (isSignedIn) {
      try {
        await dispatch(uploadCart()).unwrap();
      } catch (error) {
        console.error('Error uploading cart:', error);
      }
    }
    
    notifyCartAdded();

    pushDataLayerEvent('fbt_add_bundle_success', {
      currency: 'AED',
      value: Number(bundleTotal || 0),
      items: [
        {
          item_id: String(product._id || ''),
          item_name: product.name || 'Main product',
          price: Number(effPrice || 0),
          quantity: 1,
        },
        ...selectedBundleProducts.map((p) => ({
            item_id: String(p._id),
            item_name: p.name || 'Product',
            price: Number(p.price || 0),
            quantity: 1,
          })),
      ],
    });
    trackCustomerBehavior('fbt_add_bundle_success', {
      relatedProductIds: selectedBundleProducts.map((p) => String(p._id)),
    });

    // Send customer directly to checkout with the selected bundle in cart
    router.push('/checkout');
  };

  const selectedAddonProducts = fbtProducts.filter(p => selectedFbtProducts[p._id]);
  const validSelectedAddonProducts = selectedAddonProducts.filter((p) => {
    const ok = isValidFbtPrice(p.price);
    if (!ok) {
      console.warn('Skipping invalid FBT product from summary total', { productId: p._id, price: p.price });
    }
    return ok;
  });
  const addonTotal = validSelectedAddonProducts.reduce((sum, p) => sum + Number(p.price), 0);
  const baseBundleTotal = effPrice + addonTotal;
  const bundleTotal = calculateFbtTotal();
  const bundleSavings = Math.max(baseBundleTotal - bundleTotal, 0);
  const totalBundleItems = 1 + validSelectedAddonProducts.length;
  const allFbtCards = [{
    _id: 'main-product',
    name: product.name,
    image: normalizeImages(product.images)?.[0],
    price: Number(effPrice || 0),
    createdAt: product.createdAt,
    isMain: true,
    checked: true,
    badge: product.fastDelivery ? 'express' : null,
  }, ...fbtProducts.map((item) => ({
    _id: item._id,
    name: item.name,
    image: normalizeImages(item.images)?.[0],
    price: Number(item.price || 0),
    createdAt: item.createdAt,
    isMain: false,
    checked: Boolean(selectedFbtProducts[item._id]),
    badge: item.fastDelivery ? 'express' : (String(item.tags?.[0] || '').toLowerCase() === 'supermall' ? null : (item.tags?.[0] || null)),
  }))];

  const renderFbtSection = (variant = 'desktop') => {
    if (!fbtEnabled || fbtProducts.length === 0) return null;

    const isMobile = variant === 'mobile';
    const scrollRef = isMobile ? fbtMobileScrollRef : fbtScrollRef;
    const handlePointerDown = isMobile ? handleFbtMobilePointerDown : handleFbtPointerDown;
    const handleCardClick = isMobile ? handleFbtMobileCardClick : handleFbtCardClick;
    const isDragging = isMobile ? fbtMobileIsDragging : fbtIsDragging;
    const trackStyle = isMobile ? fbtMobileTrackStyle : fbtTrackStyle;
    const outerClassName = isMobile
      ? 'overflow-hidden rounded-xl border border-gray-200 bg-white lg:hidden'
      : 'pt-4 mt-3 border-t border-gray-200 hidden lg:block';
    const innerClassName = isMobile
      ? 'p-3'
      : 'rounded-lg border border-gray-200 bg-white p-4 sm:p-5';

    return (
      <div className={outerClassName}>
        <div className={innerClassName}>
          <div className={`flex items-start justify-between gap-2 ${isMobile ? '' : 'items-center gap-4'}`}>
            <div className="min-w-0">
              <h2 className={`font-bold text-gray-900 ${isMobile ? 'text-[15px] leading-snug' : 'text-[18px]'}`}>
                {isArabic ? 'يُشترى معًا غالبًا' : 'Frequently Bought Together'}
              </h2>
              <p className={`text-gray-500 ${isMobile ? 'mt-0.5 text-[11px] leading-snug' : 'mt-1 text-sm'}`}>
                {isArabic ? `${totalBundleItems} عناصر · ` : `${totalBundleItems} items · `}
                <span className="inline-flex items-baseline gap-1">
                  <CurrencySymbol currency={currency} />
                  {formatDisplay(convertPrice(bundleTotal), language)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowFbtPopup(true)}
              className={`shrink-0 rounded-md border border-gray-300 font-semibold text-gray-800 transition hover:bg-gray-50 ${
                isMobile ? 'h-7 px-2.5 text-[11px]' : 'h-10 px-4 text-sm'
              }`}
            >
              {isArabic ? 'عرض الكل' : 'View All'}
            </button>
          </div>

          <div
            ref={scrollRef}
            role="region"
            aria-label={isArabic ? 'يُشترى معًا غالبًا' : 'Frequently bought together products'}
            onPointerDown={handlePointerDown}
            className={`overflow-x-auto scrollbar-hide overscroll-x-contain select-none ${
              isMobile ? 'mt-2.5' : 'mt-4'
            } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={trackStyle}
          >
            <div className={`flex min-w-max items-start ${isMobile ? 'gap-2 pb-1' : 'gap-3 pb-2'}`}>
              {allFbtCards.map((card, index, arr) => (
                <div key={`${variant}-${card._id}`} className={`flex items-center ${isMobile ? 'gap-1.5' : 'gap-3'}`}>
                  <label
                    onClick={handleCardClick}
                    className={`relative flex-shrink-0 cursor-pointer rounded-md border transition ${
                      isMobile ? 'w-[104px] p-2' : 'w-[136px] p-2.5'
                    } ${card.checked ? 'border-gray-300 bg-white' : 'border-gray-200 bg-white opacity-60'}`}
                  >
                    <input
                      type="checkbox"
                      checked={card.checked}
                      readOnly={card.isMain}
                      onChange={card.isMain ? undefined : () => toggleFbtProduct(card._id)}
                      className={`absolute rounded accent-blue-600 ${isMobile ? 'left-1.5 top-1.5 h-3 w-3' : 'left-2 top-2 h-3.5 w-3.5'}`}
                    />
                    <div className={`flex items-center justify-center overflow-hidden rounded bg-gray-50 ${
                      isMobile ? 'mb-1.5 mt-0.5 h-[56px]' : 'mb-2 mt-1 h-[82px]'
                    }`}>
                      <div className={`relative ${isMobile ? 'h-[44px] w-[44px]' : 'h-[66px] w-[66px]'}`}>
                        <Image
                          src={card.image || 'https://hamody-images.s3.ap-south-1.amazonaws.com/uploads/placeholder.png'}
                          alt={card.name}
                          fill
                          className="pointer-events-none object-contain"
                          draggable={false}
                        />
                        <NewProductTagBadge product={card} size="thumb" />
                      </div>
                    </div>
                    <p className={`line-clamp-2 leading-snug text-gray-600 ${
                      isMobile ? 'mb-0.5 min-h-[26px] text-[10px]' : 'mb-0.5 min-h-[30px] text-[11px]'
                    }`}>{card.name}</p>
                    <p className={`inline-flex items-baseline gap-1 font-bold text-gray-900 ${isMobile ? 'text-[11px]' : 'text-[13px]'}`}>
                      <CurrencySymbol currency={currency} />
                      {formatDisplay(convertPrice(card.price), language)}
                    </p>
                  </label>
                  {index < arr.length - 1 ? (
                    <span className={`pointer-events-none flex-shrink-0 font-light text-gray-400 ${isMobile ? 'text-lg' : 'text-2xl'}`}>+</span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddBundleToCart}
            disabled={selectedAddonProducts.length === 0}
            className={`w-full rounded-md bg-yellow-400 font-bold text-gray-900 transition hover:bg-yellow-500 disabled:cursor-not-allowed disabled:opacity-50 ${
              isMobile ? 'mt-2 h-9 text-[12px]' : 'mt-3 h-11 text-[15px]'
            }`}
          >
            {isArabic ? `اشترِ ${totalBundleItems} معًا · ` : `Buy ${totalBundleItems} together · `}
            <span className="inline-flex items-baseline gap-1">
              <CurrencySymbol currency={currency} />
              {formatDisplay(convertPrice(bundleTotal), language)}
            </span>
          </button>
        </div>
      </div>
    );
  };

  if (!product) {
    return (
      <div className="min-h-[400px] flex items-center justify-center text-gray-400 text-lg">Product not found.</div>
    );
  }
  return (
    <div
      className="hm-product-page bg-white"
      style={{
        '--product-image-ratio': aspectRatioValue,
        '--product-image-ratio-factor': String(aspectRatioFactor),
      }}
    >
      {/* Breadcrumb */}
      <div
        ref={productBreadcrumbRef}
        className="hm-product-breadcrumb sticky z-40 bg-white"
      >
        <div className="storefront-navbar-inner">
          <nav className="hm-product-breadcrumb__nav" aria-label="Breadcrumb" dir={isArabic ? 'rtl' : 'ltr'}>
            <Link href="/" className="hm-product-breadcrumb__link">{t('common.home')}</Link>
            {(() => {
              const breadcrumbSep = isArabic ? '‹' : '›';
              const getCategoryLabel = (category) => (
                isArabic && String(category?.nameAr || '').trim()
                  ? category.nameAr
                  : category.name
              );
              const chain = resolveProductCategoryChainFromMap(product, categoryMap)
                .map((category) => ({
                  id: category._id || category.id || category.slug,
                  name: getCategoryLabel(category),
                  slug: category.slug || '',
                  url: category.url || '',
                }))
                .filter((category) => category.name);
              if (chain.length === 0 && (product.category || product.categories?.[0]) && !Object.keys(categoryMap).length) {
                return null;
              }
              if (chain.length === 0) {
                return (
                  <>
                    <span className="hm-product-breadcrumb__sep" aria-hidden="true">{breadcrumbSep}</span>
                    <Link href="/shop" className="hm-product-breadcrumb__link">{t('common.products')}</Link>
                  </>
                );
              }
              return chain.map((c, index) => {
                const href = resolveCategoryHref(chain.slice(0, index + 1));
                return (
                <span key={c.id || `${c.slug}-${index}`} className="hm-product-breadcrumb__item">
                  <span className="hm-product-breadcrumb__sep" aria-hidden="true">{breadcrumbSep}</span>
                  <Link href={href} className="hm-product-breadcrumb__link">{c.name}</Link>
                </span>
                );
              });
            })()}
            <span className="hm-product-breadcrumb__item">
              <span className="hm-product-breadcrumb__sep" aria-hidden="true">{isArabic ? '‹' : '›'}</span>
              <span className="hm-product-breadcrumb__current">{productHeading}</span>
            </span>
          </nav>
        </div>
      </div>

      <div className="storefront-navbar-inner pt-0 max-lg:pb-28 lg:py-6">
        <div
          className="product-page-grid grid grid-cols-1 items-start gap-0 lg:gap-x-[10px]"
          dir={isArabic ? 'rtl' : 'ltr'}
        >
          {/* LEFT: Media gallery */}
          <div className="relative z-20 w-full min-w-0 lg:self-stretch">
          <div className="hm-product-gallery-sticky space-y-3 lg:sticky lg:space-y-4">
            <div className="hm-product-gallery-side hidden w-full min-w-0 lg:flex lg:items-stretch lg:gap-2">
              {mediaGallery.length > 1 ? (
                <div className="hm-product-thumb-rail flex w-[52px] shrink-0 flex-col items-center xl:w-[60px]">
                  <div
                    ref={desktopThumbnailsRef}
                    className="hm-product-thumb-strip flex min-h-0 w-full flex-col gap-1.5 overflow-x-hidden overflow-y-auto overscroll-contain scrollbar-hide"
                  >
                    {mediaGallery.map((item, index) => (
                      <button
                        key={`${item.src}-${index}`}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectGalleryIndex(index)}
                        className={`relative h-[44px] w-[44px] flex-shrink-0 cursor-pointer overflow-hidden rounded border-2 bg-white transition-all duration-300 ease-out xl:h-[48px] xl:w-[48px] ${
                          activeMediaIndex === index ? '' : 'border-gray-200 hover:border-gray-300'
                        }`}
                        style={activeMediaIndex === index ? { borderColor: navbarColor } : undefined}
                      >
                        <Image
                          src={item.poster || PLACEHOLDER_IMAGE}
                          alt={`${safeProductName} ${index + 1}`}
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                          onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE; }}
                        />
                        {item.type === 'video' && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                            <svg className="h-5 w-5 text-white drop-shadow" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <div
                  data-wishlist-fly-source="true"
                  className={`product-main-frame relative w-full max-w-none overflow-hidden bg-white lg:rounded-none ${aspectRatioClass}`}
                  style={{ aspectRatio: aspectRatioValue }}
                >
                <NewProductTagBadge product={product} size="page" />
                {product.attributes?.condition === 'used' && (
                  <div className="absolute top-4 left-16 z-10">
                    <span className="bg-green-500 text-white text-xs font-semibold px-3 py-1 rounded flex items-center gap-1">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Used
                    </span>
                  </div>
                )}

                <div className="absolute bottom-3 right-3 z-20">
                  <ProductShareButton
                    productName={safeProductName}
                    productId={product._id}
                    productImage={mainImage || PLACEHOLDER_IMAGE}
                    productBrand={mobileProductBrand || product.store?.name || ''}
                    productPrice={displaySalePrice}
                    variant="overlay"
                  />
                </div>

                <div
                  ref={imageContainerRef}
                  className={`absolute inset-0 overflow-hidden rounded ${activeMedia?.type === 'video' ? '' : 'cursor-crosshair'}`}
                  onMouseEnter={() => {
                    if (activeMedia?.type === 'video') return;
                    setShowZoom(true);
                    const rect = imageContainerRef.current?.getBoundingClientRect();
                    if (rect) setZoomPanelPos(computeZoomPanelPosition(rect));
                  }}
                  onMouseLeave={() => setShowZoom(false)}
                  onMouseMove={activeMedia?.type === 'video' ? undefined : handleImageMouseMove}
                >
                  {mediaGallery.length > 1 ? (
                    <div
                      ref={desktopCarouselRef}
                      onScroll={handleDesktopCarouselScroll}
                      className="absolute inset-0 flex overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-hide touch-pan-x"
                    >
                      {mediaGallery.map((item, index) => (
                        <div
                          key={`${item.src}-${index}-desktop`}
                          className="relative h-full w-full flex-shrink-0 snap-center snap-always"
                        >
                          {item.type === 'video' ? (
                            <video
                              src={item.src}
                              poster={item.poster || PLACEHOLDER_IMAGE}
                              controls
                              playsInline
                              preload="metadata"
                              className="absolute inset-0 h-full w-full object-contain bg-white"
                            />
                          ) : (
                            <Image
                              src={item.src || PLACEHOLDER_IMAGE}
                              alt={`${safeProductName} ${index + 1}`}
                              fill
                              unoptimized
                              sizes="(max-width: 1024px) 100vw, 50vw"
                              quality={75}
                              className="object-contain object-center bg-white pointer-events-none"
                              priority={index === 0}
                              draggable={false}
                              onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE; }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : activeMedia?.type === 'video' ? (
                    <CrossfadeProductMedia
                      mediaKey={`${activeMediaIndex}-${activeMedia.src}`}
                      type="video"
                      src={activeMedia.src}
                      poster={activeMedia.poster || PLACEHOLDER_IMAGE}
                      alt={safeProductName}
                    />
                  ) : (
                    <CrossfadeProductMedia
                      mediaKey={`${activeMediaIndex}-${mainImage}`}
                      type="image"
                      src={mainImage || PLACEHOLDER_IMAGE}
                      alt={safeProductName}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      imageClassName="object-contain object-center bg-white pointer-events-none"
                      priority
                    />
                  )}
                </div>

                {renderZoomPanel()}

                {mediaGallery.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        goToPreviousDesktopImage();
                      }}
                      onMouseEnter={() => setShowZoom(false)}
                      className="absolute left-2 top-1/2 z-30 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-gray-700 shadow-sm transition hover:bg-white hover:text-gray-900"
                      aria-label="Previous image"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        goToNextDesktopImage();
                      }}
                      onMouseEnter={() => setShowZoom(false)}
                      className="absolute right-3 top-1/2 z-30 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-gray-700 shadow-sm transition hover:bg-white hover:text-gray-900"
                      aria-label="Next image"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                ) : null}
              </div>
              </div>
            </div>

            {/* Mobile: Swipeable image slider */}
            <div className="relative overflow-x-clip lg:hidden">
              <div
                data-wishlist-fly-source="true"
                className={`product-mobile-frame relative w-full ${aspectRatioClass} overflow-hidden rounded-none border border-gray-200 bg-white sm:rounded-lg`}
                style={{ aspectRatio: aspectRatioValue }}
              >
                <NewProductTagBadge product={product} size="page" />
                {product.attributes?.condition === 'used' && (
                  <div className="absolute top-4 left-16 z-10">
                    <span className="bg-green-500 text-white text-xs font-semibold px-3 py-1 rounded flex items-center gap-1">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Used
                    </span>
                  </div>
                )}

                <div className="absolute bottom-3 right-3 z-20">
                  <ProductShareButton
                    productName={safeProductName}
                    productId={product._id}
                    productImage={mainImage || PLACEHOLDER_IMAGE}
                    productBrand={mobileProductBrand || product.store?.name || ''}
                    productPrice={displaySalePrice}
                    variant="overlay"
                  />
                </div>

                {mediaGallery.length > 1 ? (
                  <div
                    ref={mobileCarouselRef}
                    onScroll={handleMobileCarouselScroll}
                    className="absolute inset-0 flex overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-hide touch-pan-x"
                  >
                    {mediaGallery.map((item, index) => (
                      <div
                        key={`${item.src}-${index}`}
                        className="relative h-full w-full flex-shrink-0 snap-center snap-always"
                      >
                        {item.type === 'video' ? (
                          <video
                            src={item.src}
                            poster={item.poster || PLACEHOLDER_IMAGE}
                            controls
                            playsInline
                            preload="metadata"
                            className="absolute inset-0 h-full w-full object-contain bg-white"
                          />
                        ) : (
                          <Image
                            src={item.src || PLACEHOLDER_IMAGE}
                            alt={`${safeProductName} ${index + 1}`}
                            fill
                            unoptimized
                            sizes="100vw"
                            quality={75}
                            className="object-contain bg-white"
                            priority={index === 0}
                            draggable={false}
                            onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE; }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ) : activeMedia?.type === 'video' ? (
                  <CrossfadeProductMedia
                    mediaKey={`mobile-${activeMediaIndex}-${activeMedia.src}`}
                    type="video"
                    src={activeMedia.src}
                    poster={activeMedia.poster || PLACEHOLDER_IMAGE}
                    alt={safeProductName}
                  />
                ) : (
                  <CrossfadeProductMedia
                    mediaKey={`mobile-${activeMediaIndex}-${mainImage}`}
                    type="image"
                    src={mainImage || PLACEHOLDER_IMAGE}
                    alt={safeProductName}
                    sizes="100vw"
                    imageClassName="object-contain object-center bg-white"
                    priority
                  />
                )}
              </div>
            </div>

            {/* Mobile Thumbnail Gallery */}
            <div className={`hm-product-mobile-thumbs overflow-x-clip lg:hidden${mobileThumbFit ? ' hm-product-mobile-thumbs--fit' : ''}`}>
            {mediaGallery.length > 1 ? (
              <button
                type="button"
                onClick={goToPreviousMobileImage}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm"
                aria-label="Previous image"
              >
                {isArabic ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
            ) : null}
            <div
              ref={mobileThumbnailsRef}
              className={`flex min-w-0 gap-2 overflow-x-auto overflow-y-hidden pb-2 scrollbar-hide scroll-smooth snap-x snap-mandatory ${
                mobileThumbFit ? 'flex-none' : 'flex-1'
              }`}
            >
              {mediaGallery.map((item, index) => (
                <button
                  key={`${item.src}-${index}-thumb`}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => goToMobileImage(index)}
                  className={`relative flex-shrink-0 snap-start border-2 rounded overflow-hidden transition-all duration-300 ease-out bg-white cursor-pointer ${
                    activeImageIndex === index
                      ? ''
                      : 'border-gray-200 opacity-80 hover:opacity-100'
                  }`}
                  style={{
                    width: mobileThumbSize,
                    height: mobileThumbSize,
                    ...(activeImageIndex === index ? { borderColor: navbarColor } : {}),
                  }}
                >
                  <Image
                    src={item.poster || PLACEHOLDER_IMAGE}
                    alt={`${safeProductName} ${index + 1}`}
                    fill
                    unoptimized
                    sizes={`${Math.round(mobileThumbSize)}px`}
                    className="object-cover"
                    onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE; }}
                  />
                  {item.type === 'video' && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <svg className="w-4 h-4 text-white drop-shadow" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  )}
                </button>
              ))}
            </div>
            {mediaGallery.length > 1 ? (
              <button
                type="button"
                onClick={goToNextMobileImage}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm"
                aria-label="Next image"
              >
                {isArabic ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            ) : null}
            </div>

          </div>
          </div>

            {/* Phone and tablet: title, price, brand card, services */}
            <div className="hm-product-phone-info lg:hidden relative z-30 mt-3 w-full min-w-0 max-w-full space-y-2" dir={isArabic ? 'rtl' : 'ltr'}>
              <div className="space-y-1.5">
                <ExpandableProductName
                  as="p"
                  name={productHeading}
                  dir={isArabic ? 'rtl' : 'ltr'}
                  className="w-full min-w-0 text-[18px] font-semibold leading-snug text-gray-900 break-words whitespace-normal [overflow-wrap:anywhere] lg:hidden"
                />
                <TimeDeliveryBadge productId={product?._id} arabic={isArabic} page="productPage" />
                {localizedShortDescription ? (
                  <p className="hm-pdp-copy w-full min-w-0 text-[13px] leading-relaxed text-gray-600">
                    {localizedShortDescription}
                  </p>
                ) : null}
                {mobileProductBrand ? (
                  <p className="text-[13px] leading-snug text-gray-600">
                    <span className="hm-pdp-meta">{t('product.brandLabel')}: </span>
                    {brandPageHref ? (
                      <Link href={brandPageHref} className="font-medium text-gray-800 underline-offset-2 hover:underline">
                        {mobileProductBrand}
                      </Link>
                    ) : (
                      <span className="font-medium text-gray-800">{mobileProductBrand}</span>
                    )}
                  </p>
                ) : null}
                {displaySku ? (
                  <p className="text-[13px] leading-snug text-gray-600">
                    <span className="hm-pdp-meta">{t('product.skuLabel')}: </span>
                    <span className="font-medium text-gray-800" dir="ltr">{displaySku}</span>
                  </p>
                ) : null}
                {productBadgesBlock}
              </div>

              <div className="space-y-2">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <bdi dir={isArabic ? 'rtl' : 'ltr'} className="hm-pdp-sale min-w-0 text-[clamp(22px,6.4vw,32px)] font-semibold leading-none text-[#E52721]">
                    {displayMobileSalePrice}
                  </bdi>
                  {effAED > effPrice ? (
                    <>
                      <StruckPrice className="text-sm text-gray-400">
                        <bdi dir={isArabic ? 'rtl' : 'ltr'}>
                          {displayMobileRegularPrice}
                        </bdi>
                      </StruckPrice>
                      <span className="hm-pdp-sale hm-pdp-save-pill inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-semibold text-[#E52721]">
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z" />
                        </svg>
                        {t('product.mobile.savePercent', { percent: formatCount(discountPercent) })}
                      </span>
                    </>
                  ) : null}
                </div>
                {pricingQuantity > 1 ? (
                  <p className="text-[13px] text-gray-500">
                    <AedText>{formatMoney(convertedEffPrice, true)}</AedText> × {formatCount(pricingQuantity)}
                  </p>
                ) : null}
                {(pricingQuantity > 1 ? lineSavingsAmount : savingsAmount) > 0 ? (
                  <p className="hm-pdp-sale flex items-center gap-1.5 text-[13px] font-semibold text-[#E52721]">
                    <span aria-hidden="true">🔥</span>
                    {t('product.mobile.saveAmount', { amount: displayMobileSavingsAmount })}
                  </p>
                ) : null}
              </div>

              {buyBoxSalePrice > 0 ? (
                <div className="space-y-2">
                  <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-[13px] leading-snug text-gray-800">
                        {t('product.bnpl.tabbyLead', { amount: formatMoney(buyBoxSalePrice / 12, true) })}{' '}
                        <button
                          type="button"
                          className="hm-pdp-bnpl__link font-medium underline underline-offset-2"
                          onClick={() => setBnplModal('tabby')}
                        >
                          {t('product.mobile.learnMore')}
                        </button>
                      </p>
                      <BnplLogo provider="tabby" size="md" />
                    </div>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-[13px] leading-snug text-gray-800">
                        {t('product.bnpl.tamaraLead', { amount: formatMoney(buyBoxSalePrice / 4, true) })}{' '}
                        <button
                          type="button"
                          className="hm-pdp-bnpl__link font-medium underline underline-offset-2"
                          onClick={() => setBnplModal('tamara')}
                        >
                          {t('product.bnpl.moreOptions')}
                        </button>
                      </p>
                      <BnplLogo provider="tamara" size="md" />
                    </div>
                  </div>
                </div>
              ) : null}

              {aboutThisItemBlock}

              {showVariantPicker ? (
                <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <ProductVariantPicker
                    groups={variantOptionGroups}
                    variants={variants}
                    selectedOptions={selectedOptions}
                    onSelect={handleSelectVariantOption}
                    productImages={productImagesArray}
                    isBulkBundleVariant={isBulkBundleVariant}
                  />
                </div>
              ) : null}

              {bundleOptionsPanel ? (
                <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  {bundleOptionsPanel}
                </div>
              ) : null}

              {renderSoldCountLine('mt-1')}

              {isSelectionInStock ? (
                <ProductQuantitySelector
                  quantity={quantity}
                  maxOrderQty={maxOrderQty}
                  onChange={handleProductQuantityChange}
                  stockLimitMessage={stockLimitMessage}
                  quantityLabel={t('product.quantityLabel').replace(':', '')}
                  isArabic={isArabic}
                />
              ) : null}

              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                <div className="grid grid-cols-2 divide-x divide-y divide-gray-100">
                  <div className="flex items-start gap-2 px-3 py-2.5">
                    <svg className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#E52721]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 015 5v2M3 10l4 4m-4-4l4-4" />
                    </svg>
                    <span className="text-[12px] font-medium leading-snug text-[#1e293b]">{t('product.mobile.freeReturns')}</span>
                  </div>
                  <div className="flex items-start gap-2 px-3 py-2.5">
                    <svg className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#E52721]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {deliveryWindow.isFastDelivery ? (
                      <button
                        type="button"
                        onClick={() => setDeliveryInfoOpen(true)}
                        className="text-start text-[12px] leading-snug text-[#1e293b]"
                      >
                        {isArabic ? 'توصيل سريع' : 'Fast delivery'}{' '}
                        <span className="font-semibold text-[#E52721]">{mobileArrivalDate}</span>
                      </button>
                    ) : (
                      <span className="text-[12px] leading-snug text-[#1e293b]">
                        {t('product.mobile.arrivesInDays', { days: formatCount(deliveryWindow.minDays) })}{' '}
                        <span className="font-semibold text-[#E52721]">{mobileArrivalDate}</span>
                      </span>
                    )}
                  </div>
                  <div className={`flex items-start gap-2 px-3 py-2.5 ${qualifiesForFreeMobileDelivery ? 'bg-[#C8F404]' : ''}`}>
                    <Truck className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${qualifiesForFreeMobileDelivery ? 'text-[#05090D]' : 'text-[#E52721]'}`} strokeWidth={1.75} aria-hidden="true" />
                    <span className={`text-[12px] leading-snug ${qualifiesForFreeMobileDelivery ? 'font-semibold text-[#05090D]' : 'text-[#1e293b]'}`}>{mobileDeliveryFeeLabel}</span>
                  </div>
                  <div className="flex items-start gap-2 px-3 py-2.5">
                    <svg className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#E52721]" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span className="text-[12px] font-medium leading-snug text-[#1e293b]">{t('product.mobile.cashOnDelivery')}</span>
                  </div>
                </div>
              </div>
              {renderBuyboxInfoTrigger('mt-2')}

              {renderFbtSection('mobile')}

              <div className="bg-white">
                <ProductDescription
                  product={product}
                  reviews={reviews}
                  loadingReviews={loadingReviewsLocal || loadingReviews}
                  onReviewAdded={onReviewAdded}
                  showSuggestedProducts={false}
                  showMainDescription={true}
                  showOverviewSections={true} showAboutThisItem={false}
                  compactMobile={true}
                  aPlusViewport="mobile"
                  showAPlusContent={false}
                />
              </div>

              <div className="hm-aplus-band lg:hidden">
                <ProductDescription
                  product={product}
                  reviews={reviews}
                  loadingReviews={loadingReviewsLocal || loadingReviews}
                  onReviewAdded={onReviewAdded}
                  showSuggestedProducts={false}
                  showMainDescription={false}
                  showOverviewSections={false}
                  showAPlusContent={true}
                  compactMobile={true}
                  aPlusViewport="mobile"
                />
              </div>

              <div className="mt-2 lg:hidden">
                <ProductReviewsSection
                  product={product}
                  reviews={reviewsToUse}
                  loading={loadingReviewsLocal || loadingReviews}
                  compactMobile
                  sectionId="product-reviews-mobile"
                />
              </div>

            </div>

          {/* MIDDLE: Product details — desktop only */}
          <div className="relative z-0 hidden min-w-0 lg:block">
            <div className="hidden lg:block bg-white space-y-4" dir={isArabic ? 'rtl' : 'ltr'}>
              <div>
                <ExpandableProductName
                  as="h1"
                  name={productHeading}
                  dir={isArabic ? 'rtl' : 'ltr'}
                  className="min-w-0 text-2xl font-medium leading-snug text-gray-900"
                />
                <TimeDeliveryBadge productId={product?._id} arabic={isArabic} page="productPage" className="mt-2" />
                {localizedShortDescription ? (
                  <p className="hm-pdp-copy mt-2 text-sm leading-relaxed text-gray-600">
                    {localizedShortDescription}
                  </p>
                ) : null}
                {mobileProductBrand ? (
                  <p className="mt-2 text-sm leading-snug text-gray-600">
                    <span className="hm-pdp-meta">{t('product.brandLabel')}: </span>
                    {brandPageHref ? (
                      <Link href={brandPageHref} className="font-medium text-gray-800 underline-offset-2 hover:underline">
                        {mobileProductBrand}
                      </Link>
                    ) : (
                      <span className="font-medium text-gray-800">{mobileProductBrand}</span>
                    )}
                  </p>
                ) : null}
                {displaySku ? (
                  <p className={`${mobileProductBrand ? 'mt-1' : 'mt-2'} text-sm leading-snug text-gray-600`}>
                    <span className="hm-pdp-meta">{t('product.skuLabel')}: </span>
                    <span className="font-medium text-gray-800" dir="ltr">{displaySku}</span>
                  </p>
                ) : null}
              </div>

              {reviewCount > 0 ? (
              <div
                className="relative"
                ref={ratingBreakdownRef}
                onMouseEnter={() => setShowRatingBreakdown(true)}
                onMouseLeave={() => setShowRatingBreakdown(false)}
              >
                <div
                  className="flex items-center justify-start text-sm text-gray-700 border-b border-gray-200 pb-3 cursor-pointer hover:bg-gray-50 px-2 -mx-2 rounded transition"
                >
                  <span dir="ltr" className="inline-flex items-center gap-2">
                    <span className={`font-semibold ${reviewCount > 0 ? 'text-amber-600' : 'text-gray-500'}`}>
                      {Number(averageRating).toFixed(1)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <StarIcon
                          key={i}
                          size={16}
                          fill={reviewCount > 0 && i < Math.round(averageRating) ? '#f59e0b' : 'none'}
                          className={reviewCount > 0 && i < Math.round(averageRating) ? 'text-amber-500' : 'text-gray-300'}
                          strokeWidth={1.5}
                        />
                      ))}
                    </div>
                    <span className="text-[#007185] font-medium">
                      {reviewCount > 0
                        ? t('product.ratingsCount', {
                            count: reviewCount,
                            label: reviewCount === 1 ? t('product.ratingSingular') : t('product.ratingPlural'),
                          })
                        : t('product.noRatingsYet')}
                    </span>
                  </span>
                </div>

                {showRatingBreakdown && reviewCount > 0 && (
                  <div className="absolute left-0 top-full z-50 w-80 pt-1">
                    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-lg">
                    <div className="mb-4">
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <StarIcon
                              key={i}
                              size={18}
                              fill={i < Math.round(averageRating) ? '#f59e0b' : 'none'}
                              className={i < Math.round(averageRating) ? 'text-amber-500' : 'text-gray-300'}
                            />
                          ))}
                        </span>
                        <span className="font-bold text-lg">
                          {t('product.outOf5Stars', { rating: Number(averageRating).toFixed(1) })}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        {t('product.globalRatings', {
                          count: reviewCount,
                          label: reviewCount === 1 ? t('product.ratingSingular') : t('product.ratingPlural'),
                        })}
                      </p>
                    </div>

                    <div className="space-y-2 mb-4 border-t border-gray-100 pt-4">
                      {[5, 4, 3, 2, 1].map((stars) => {
                        const count = reviewsToUse.filter(r => Math.round(r.rating) === stars).length;
                        const percentage = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
                        return (
                          <div key={stars} className="flex items-center gap-2 text-sm">
                            <span className="w-10 text-gray-600 text-right">{t('product.starLabel', { count: stars })}</span>
                            <div className="flex-1 h-2 bg-gray-200 rounded overflow-hidden">
                              <div
                                className="h-full bg-amber-500 transition-all"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-gray-600 text-sm">{percentage}%</span>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={scrollToProductReviews}
                      className="w-full text-center text-sm text-[#007185] hover:text-blue-600 font-medium py-2 border-t border-gray-100"
                    >
                      {t('product.seeCustomerReviews')}
                    </button>
                    </div>
                  </div>
                )}
              </div>
              ) : null}

              {/* Product Badges (middle column) */}
              {productBadgesBlock}

              {aboutThisItemBlock}

              {showVariantPicker ? (
                <div className="mt-4">
                  <ProductVariantPicker
                    groups={variantOptionGroups}
                    variants={variants}
                    selectedOptions={selectedOptions}
                    onSelect={handleSelectVariantOption}
                    productImages={productImagesArray}
                    isBulkBundleVariant={isBulkBundleVariant}
                  />
                </div>
              ) : null}

              {bundleOptionsPanel ? (
                <div className="mt-3 rounded-lg border border-gray-200 bg-white p-4">
                  {bundleOptionsPanel}
                </div>
              ) : null}
            </div>

            {renderFbtSection('desktop')}

            <div className="mt-6 hidden lg:block" dir={isArabic ? 'rtl' : 'ltr'}>
              <ProductDescription
                product={product}
                reviews={reviews}
                loadingReviews={loadingReviewsLocal || loadingReviews}
                onReviewAdded={onReviewAdded}
                showSuggestedProducts={false}
                showMainDescription={true}
                showOverviewSections={true} showAboutThisItem={false}
                showAPlusContent={false}
                aPlusViewport="desktop"
              />
            </div>
          </div>

          {/* RIGHT: Product Info (buy box) — desktop/tablet only; mobile uses fixed bar below */}
          <div ref={buyBoxRef} className="hm-product-buybox min-w-0 w-full self-start max-lg:hidden">
          <div className="relative z-0 min-w-0 w-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:p-4 xl:p-5" dir={isArabic ? 'rtl' : 'ltr'}>

            {/* Special Offer - Countdown Timer */}
            {offerData?.countdownTimer && (
              <div className="mb-2">
                {offerData.countdownTimer}
              </div>
            )}

            {/* Store Link with Logo */}
            {/* <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center">
                <svg className="w-5 h-5 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z"/>
                </svg>
              </div>
              <a 
                href={`/shop/${product.store?.username}`} 
                className="text-orange-500 text-sm font-medium hover:underline"
              >
                Shop for {product.store?.name || 'Seller'} &gt;
              </a>
            </div> */}

            {/* Product Title intentionally hidden in buybox */}


            {/* Special Offer - Discount Badge */}
            {offerData?.discountBadge && (
              <div className="mb-4">
                {offerData.discountBadge}
              </div>
            )}

            {/* Special Offer - Price Comparison */}
            {offerData?.priceComparison && (
              <div className="mb-4">
                {offerData.priceComparison}
              </div>
            )}

            {/* Short Description hidden to match reference layout */}

            {isGloballyOutOfStock ? (
              <div className="mb-2">
                <span className="inline-flex items-center px-2 py-0.5 bg-red-50 text-red-700 text-[12px] font-medium rounded-sm border border-red-200">
                  {t('common.outOfStock')}
                </span>
              </div>
            ) : null}

            {renderSoldCountLine('mb-2')}

            {/* Price Section */}
            <div className="space-y-3">
              {!isSelectionInStock && !isGloballyOutOfStock && (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 text-sm font-medium rounded-lg border border-red-200">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  {t('common.outOfStock')}
                </div>
              )}
              <div className="flex min-w-0 flex-wrap items-end gap-x-2 gap-y-1.5">
                <span className={`min-w-0 ${isSpecialOffer ? 'text-green-600' : 'text-gray-900'}`}>
                  {renderSplitPrice(buyBoxSalePrice, {
                    currencyClass: `text-[15px] font-medium ${isSpecialOffer ? 'text-green-600' : 'text-gray-900'}`,
                    mainClass: `text-[clamp(24px,2.1vw,36px)] font-semibold leading-none ${isSpecialOffer ? 'text-green-600' : 'text-gray-900'}`,
                    decimalClass: `text-[clamp(12px,1.1vw,16px)] font-semibold leading-none ${isSpecialOffer ? 'text-green-600' : 'text-gray-900'}`,
                    wrapperClass: 'inline-flex max-w-full flex-wrap items-start leading-none tracking-[-0.01em]'
                  })}
                </span>

                {effAED > effPrice && (
                  <StruckPrice className="pb-1 text-sm text-gray-500">
                    <AedText>{formatMoney(buyBoxRegularPrice, true)}</AedText>
                  </StruckPrice>
                )}

                {effAED > effPrice && (
                  <span className="inline-flex max-w-full items-center rounded-sm border border-orange-400 bg-orange-50 px-2 py-0.5 text-[12px] font-medium leading-snug text-orange-500">
                    {t('common.offPercent', {
                      discount: formatCount(discountPercent, { maximumFractionDigits: 0 }),
                    })} {t('product.limitedTime')}
                  </span>
                )}

                {Number(availableStock) > 0 && Number(availableStock) <= 20 && (
                  <span className="inline-flex max-w-full items-center rounded-sm border border-orange-400 bg-orange-50 px-2 py-0.5 text-[12px] font-medium leading-snug text-orange-500">
                    {t('product.limitedStockAvailable', { count: availableStock })}
                  </span>
                )}
              </div>
              {pricingQuantity > 1 ? (
                <p className="text-[13px] text-gray-500">
                  <AedText>{formatMoney(convertedEffPrice, true)}</AedText> × {formatCount(pricingQuantity)}
                </p>
              ) : null}
              {qualifiesForFreeMobileDelivery ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8F404] px-2.5 py-1 text-[12px] font-semibold leading-none text-[#05090D]">
                  <Truck size={14} strokeWidth={2.25} aria-hidden="true" />
                  {t('product.mobile.freeDeliveryFee')}
                </span>
              ) : null}
            </div>

            {renderBuyboxInfoTrigger('mt-4')}

            {/* Quantity */}
            {isSelectionInStock && !showCartMatchedUi ? (
              <ProductQuantitySelector
                quantity={quantity}
                maxOrderQty={maxOrderQty}
                onChange={handleProductQuantityChange}
                stockLimitMessage={stockLimitMessage}
                quantityLabel={t('product.quantityLabel').replace(':', '')}
                isArabic={isArabic}
              />
            ) : null}

            {/* Action Buttons */}
            <div className="mt-3" dir={isArabic ? 'rtl' : 'ltr'}>
              {!showCartMatchedUi ? (
                !isSelectionInStock ? (
                  <ProductNotifyMeForm
                    productId={product._id}
                    sku={String(selectedVariant?.sku || product.sku || '').trim()}
                    defaultEmail={user?.email || ''}
                  />
                ) : (
                <div className="space-y-3">
                  <button
                    onClick={handleAddToCart}
                    disabled={!isSelectionInStock}
                    aria-busy={isAddingToCart}
                    aria-disabled={isBuyActionPending}
                    className={`h-9 w-full rounded-lg px-3 text-[13px] font-semibold transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.99] ${
                      !isSelectionInStock
                        ? 'cursor-not-allowed bg-slate-200 text-slate-500 shadow-none'
                        : 'bg-[#F8FEE6] text-[#05090D] shadow-sm hover:bg-[#E5FA94] hover:shadow-[0_6px_16px_rgba(5,9,13,0.12)]'
                    }`}
                  >
                    <ButtonLoader loading={isAddingToCart}>
                      {!isSelectionInStock
                        ? t('common.outOfStock')
                        : t('common.addToCart')}
                    </ButtonLoader>
                  </button>

                  <button
                    onClick={handleOrderNow}
                    disabled={!isSelectionInStock}
                    aria-busy={isOrderingNow}
                    aria-disabled={isBuyActionPending}
                    className={isMansoryNoonProduct(product)
                      ? 'flex h-[52px] w-full flex-col items-center justify-center rounded-xl bg-[#C8F404] px-4 text-[#05090D] shadow-[0_8px_18px_rgba(5,9,13,0.28)] transition hover:bg-[#ADD300] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none'
                      : `h-9 w-full rounded-lg px-3 text-[13px] font-semibold transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.99] ${
                        !isSelectionInStock
                          ? 'cursor-not-allowed bg-slate-200 text-slate-500 shadow-none'
                          : 'bg-[#C8F404] text-[#05090D] shadow-sm hover:bg-[#ADD300] hover:shadow-[0_6px_16px_rgba(5,9,13,0.28)]'
                      }`}
                  >
                    <ButtonLoader loading={isOrderingNow} className={isMansoryNoonProduct(product) ? 'text-[15px] font-bold leading-none' : ''}>
                      {t('common.buyNow')}
                    </ButtonLoader>
                  </button>
                </div>
                )
              ) : (
                <div className="product-cart-matched space-y-2.5">
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <p className="text-sm font-medium text-emerald-900">
                      {t('product.addedToCartSummary', {
                        count: cartDisplayQty,
                        items: cartDisplayQty === 1 ? t('product.itemSingular') : t('product.itemPlural'),
                      })}
                    </p>
                  </div>

                  <div ref={cartQtyAnchorRef} className="product-cart-matched-qty overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                    {cartStockNotice}
                    <div
                      className="grid grid-cols-[1fr_auto_1fr] items-stretch"
                      style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'stretch' }}
                    >
                      <button
                        type="button"
                        onClick={async () => {
                          if (cartQty <= 0) return;
                          if (isBulkBundleProduct) {
                            if (isBulkSingleTierPack) {
                              await stepProductBulkTier(-1);
                            } else if (cartQty > 1) {
                              dispatch(setCartEntry({
                                productId: cartProductId,
                                entry: { ...cartEntry, quantity: cartQty - 1 },
                              }));
                            } else {
                              dispatch(deleteItemFromCart({ productId: cartProductId }));
                            }
                            if (isSignedIn) { try { await dispatch(uploadCart()).unwrap(); } catch (_) {} }
                            return;
                          }
                          const pid = cartProductId;
                          if (cartQty <= 1) {
                            dispatch(deleteItemFromCart({ productId: pid }));
                          } else {
                            decrementCartItem(dispatch, { productId: pid, entry: cartEntry, product });
                          }
                          if (isSignedIn) { try { await dispatch(uploadCart()).unwrap(); } catch (_) {} }
                        }}
                        className="flex h-11 items-center justify-center border-r border-gray-200 text-gray-700 transition hover:bg-gray-50"
                        aria-label={cartQty <= 1 && !isBulkBundleProduct ? 'Remove from cart' : 'Decrease quantity'}
                      >
                        {(cartQty <= 1 && !isBulkBundleProduct)
                          || (isBulkBundleProduct && isBulkSingleTierPack && bulkBundleTiers[0] === Number(activeBundleTier))
                          ? <Trash2 size={16} className="text-red-500" />
                          : <MinusIcon size={16} />}
                      </button>

                      <div className="flex min-w-[88px] flex-col items-center justify-center border-r border-gray-200 bg-gray-50 px-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                          {t('product.qty')}
                        </span>
                        <div className="h-6 w-full">
                          <EditableQuantityInput
                            quantity={cartDisplayQty || 1}
                            maxOrderQty={maxOrderQty}
                            onCommit={handleCartQuantityInput}
                            onExceed={showCartStockNotice}
                            label={t('product.qty')}
                            className="bg-transparent text-lg font-bold leading-none"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (cartQty <= 0) return;
                          if (isBulkBundleProduct) {
                            if (isBulkSingleTierPack) {
                              await stepProductBulkTier(1);
                            } else if (cartQty < Math.max(1, maxOrderQty)) {
                              dispatch(setCartEntry({
                                productId: cartProductId,
                                entry: { ...cartEntry, quantity: cartQty + 1 },
                              }));
                            }
                            if (isSignedIn) { try { await dispatch(uploadCart()).unwrap(); } catch (_) {} }
                            return;
                          }
                          if (cartQty < Math.max(1, maxOrderQty)) {
                            incrementCartItem(dispatch, {
                              productId: cartProductId,
                              entry: cartEntry,
                              product,
                              price: effPrice,
                              maxQty: maxOrderQty,
                            });
                          }
                          if (isSignedIn) { try { await dispatch(uploadCart()).unwrap(); } catch (_) {} }
                        }}
                        className={`flex h-11 items-center justify-center transition hover:bg-gray-50 ${
                          (isBulkBundleProduct
                            ? (isBulkSingleTierPack ? isAtMaxBulkTier : cartQty >= Math.max(1, maxOrderQty))
                            : cartQty >= Math.max(1, maxOrderQty))
                            ? 'cursor-not-allowed text-slate-300'
                            : 'text-gray-700'
                        }`}
                        aria-label="Increase quantity"
                        onClickCapture={(event) => {
                          const atMax = isBulkBundleProduct
                            ? (isBulkSingleTierPack ? isAtMaxBulkTier : cartQty >= Math.max(1, maxOrderQty))
                            : cartQty >= Math.max(1, maxOrderQty);
                          if (!atMax) return;
                          event.preventDefault();
                          event.stopPropagation();
                          showCartStockNotice();
                        }}
                      >
                        <PlusIcon size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => router.push('/cart')}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      {t('product.viewCart')}
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push('/checkout')}
                      className="h-10 rounded-lg bg-[#C8F404] px-4 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300]"
                    >
                      {t('cart.checkout')}
                    </button>
                  </div>
                </div>
              )}

              {isMansoryNoonProduct(product) ? (
                <div className={`mt-2 grid gap-2 ${amazonOrderHref ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <a
                    href={MANSORY_NOON_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('product.orderOnNoon')}
                    className="flex h-11 items-center justify-center rounded-xl border border-black/10 bg-[#FEEE00] px-3 text-black shadow-sm transition hover:bg-[#FFE14A] active:scale-[0.99]"
                  >
                    <img src="/logo/noon.png" alt="" className="h-8 w-auto max-w-full object-contain" />
                  </a>
                  <a
                    href={MANSORY_JOMLA_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('product.orderOnJomla')}
                    className="partner-brand flex h-11 items-center justify-center rounded-xl bg-[#E52D27] px-3 text-white shadow-sm transition hover:bg-[#B31217] active:scale-[0.99]"
                  >
                    <img src="/logo/jomla.png" alt="" className="h-7 w-auto max-w-full object-contain" />
                  </a>
                  {amazonOrderHref ? (
                    <a
                      href={amazonOrderHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('product.orderOnAmazon')}
                      className="flex h-11 items-center justify-center rounded-xl bg-[#232F3E] px-1.5 shadow-sm transition hover:bg-[#1a2533] active:scale-[0.99]"
                    >
                      <img src="/logo/amazon.png" alt="" className="h-6 w-auto max-w-full object-contain" />
                    </a>
                  ) : null}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleWishlist}
                disabled={wishlistLoading}
                className={`mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-lg border text-[13px] font-medium transition ${
                  isInWishlist
                    ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <HeartIcon size={16} fill={isInWishlist ? 'currentColor' : 'none'} />
                {isInWishlist ? t('product.inWishlist') : t('product.wishlist')}
              </button>

            </div>

          </div>
          {relatedAdProduct ? (
            <div className="mt-3 min-w-0 w-full overflow-hidden">
              <RelatedProductAdCard
                product={relatedAdProduct}
                headline={relatedProductAd?.headline}
                marketplaces={relatedProductAd?.marketplaces}
                links={{
                  noon: relatedProductAd?.noonUrl,
                  jomla: relatedProductAd?.jomlaUrl,
                  amazon: relatedProductAd?.amazonUrl,
                }}
              />
            </div>
          ) : null}
          </div>
        </div>
      </div>

      <div className="hm-aplus-band hidden lg:block">
        <div className="storefront-navbar-inner" dir={isArabic ? 'rtl' : 'ltr'}>
          <ProductDescription
            product={product}
            reviews={reviews}
            loadingReviews={loadingReviewsLocal || loadingReviews}
            onReviewAdded={onReviewAdded}
            showSuggestedProducts={false}
            showMainDescription={false}
            showOverviewSections={false}
            showAPlusContent={true}
            aPlusViewport="desktop"
          />
        </div>
      </div>

      <div className="storefront-navbar-inner hidden pb-8 lg:block lg:pt-0">
        <ProductReviewsSection
          product={product}
          reviews={reviewsToUse}
          loading={loadingReviewsLocal || loadingReviews}
          sectionId="product-reviews-desktop"
        />
      </div>

      <ProductPageRelatedSection
        relatedProducts={relatedProducts}
        currentProductId={product?._id}
      />


      <FastDeliveryInfoPopup
        open={deliveryInfoOpen}
        onClose={() => setDeliveryInfoOpen(false)}
        isArabic={isArabic}
        title={t('product.deliveryReturnsWarrantyTitle')}
        showFastDeliverySection={deliveryWindow.isFastDelivery}
      >
        {!deliveryWindow.isFastDelivery ? (
          <div className="mb-4 border-b border-slate-100 pb-4">
            <p className="font-semibold text-slate-900">{deliverySummary.primary}</p>
            <p className="mt-1 text-[13px] text-slate-600">{deliverySummary.secondary}</p>
          </div>
        ) : null}
        {renderSoldByLine('text-[13px] text-slate-600')}
        <p className="mt-4 text-[12px] text-slate-500">
          <Link href="/return-policy" className="font-medium text-[#E52721] hover:underline">
            {t('product.returnsTitle')}
          </Link>
          <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
          <Link href="/shipping-policy" className="font-medium text-slate-700 hover:underline">
            {isArabic ? 'سياسة الشحن' : 'Shipping Policy'}
          </Link>
          <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
          <Link href="/warranty-policy" className="font-medium text-slate-700 hover:underline">
            {t('product.warrantyTitle')}
          </Link>
          <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
          {buyboxCopy.vatText}
        </p>
      </FastDeliveryInfoPopup>

      {bnplModal ? (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-gray-900">{t(`bnpl.modal.${bnplModal}.title`)}</p>
                <p className="mt-1 text-sm text-gray-600">{t(`bnpl.modal.${bnplModal}.subtitle`)}</p>
              </div>
              <button
                type="button"
                onClick={() => setBnplModal(null)}
                aria-label={t('bnpl.modal.close')}
                className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
              >
                <X size={16} />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-gray-700">{t(`bnpl.modal.${bnplModal}.intro`)}</p>
            <p className="mt-2 text-sm font-medium text-gray-900">
              {t(`bnpl.modal.${bnplModal}.line`, {
                amount: formatMoney(bnplModal === 'tabby' ? buyBoxSalePrice / 12 : buyBoxSalePrice / 4, true),
              })}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-gray-500">{t(`bnpl.modal.${bnplModal}.terms`)}</p>
          </div>
        </div>
      ) : null}

      {isMansoryNoonProduct(product) && noonOfferOpen ? (
        <div className="hidden lg:block">
          <aside
            className="fixed bottom-28 right-4 z-[90] w-[248px] rounded-xl border border-slate-200 bg-white p-4 shadow-[0_12px_40px_rgba(15,23,42,0.16)]"
            dir={isArabic ? 'rtl' : 'ltr'}
          >
            <button
              type="button"
              onClick={() => setNoonOfferOpen(false)}
              aria-label={t('product.noonOfferClose')}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X size={16} />
            </button>
            <p className="pe-6 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('product.noonOfferTitle')}
            </p>
            <p className="mt-1 text-base font-bold text-slate-900">
              {t('product.noonOfferDetail')}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={copyNoonCoupon}
                className="inline-flex rounded-md bg-[#FEEE00] px-2.5 py-1 text-sm font-bold tracking-wide text-black transition hover:bg-[#FFE14A]"
                aria-label={t('product.noonOfferCopy')}
              >
                {MANSORY_NOON_CODE}
              </button>
              <span className="text-[11px] font-medium text-slate-500">
                {noonCodeCopied ? t('product.noonOfferCopied') : t('product.noonOfferCopy')}
              </span>
            </div>
            <a
              href={MANSORY_NOON_HREF}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('product.orderOnNoon')}
              className="mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-[#FEEE00] text-sm font-semibold text-black transition hover:bg-[#FFE14A]"
            >
              <img src="/logo/noon.png" alt="" className="h-[28px] w-auto" />
            </a>
          </aside>
        </div>
      ) : null}

      {actionToast ? (
        <StorefrontActionToast
          floating
          visible
          variant={actionToast.variant}
          title={actionToast.title}
          subtitle={actionToast.subtitle}
          actionLabel={actionToast.actionLabel}
          actionHref={actionToast.actionHref}
          duration={actionToast.duration || 4500}
          onDismiss={() => {
            if (actionToastTimerRef.current) {
              clearTimeout(actionToastTimerRef.current);
              actionToastTimerRef.current = null;
            }
            setActionToast(null);
          }}
        />
      ) : null}

      {renderFullViewGallery()}
      {renderFbtPopup()}

      {showDesktopBuyBar ? (
        <div className="hm-product-desktop-buybar fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur" dir={isArabic ? 'rtl' : 'ltr'}>
          <div className="storefront-navbar-inner flex items-center gap-4 py-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden border border-slate-200 bg-white">
              <Image
                src={mainImage || PLACEHOLDER_IMAGE}
                alt=""
                fill
                unoptimized
                sizes="48px"
                className="object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">{productHeading}</p>
              <p className="mt-0.5 text-sm font-semibold text-gray-900">
                {renderSplitPrice(buyBoxSalePrice, {
                  currencyClass: 'text-[12px] font-medium text-gray-900',
                  mainClass: 'text-[18px] font-semibold leading-none text-gray-900',
                  decimalClass: 'text-[11px] font-semibold leading-none text-gray-900',
                  wrapperClass: 'inline-flex max-w-full items-start leading-none',
                })}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {!isSelectionInStock ? (
                <ProductNotifyMeForm
                  productId={product._id}
                  sku={String(selectedVariant?.sku || product.sku || '').trim()}
                  defaultEmail={user?.email || ''}
                />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    aria-busy={isAddingToCart}
                    aria-disabled={isBuyActionPending}
                    className="h-10 rounded-lg bg-[#F8FEE6] px-4 text-[13px] font-semibold text-[#05090D] shadow-sm hover:bg-[#E5FA94]"
                  >
                    <ButtonLoader loading={isAddingToCart}>{t('common.addToCart')}</ButtonLoader>
                  </button>
                  <button
                    type="button"
                    onClick={handleOrderNow}
                    aria-busy={isOrderingNow}
                    aria-disabled={isBuyActionPending}
                    className="h-10 rounded-lg bg-[#C8F404] px-4 text-[13px] font-semibold text-[#05090D] shadow-sm hover:bg-[#ADD300]"
                  >
                    <ButtonLoader loading={isOrderingNow}>{t('common.buyNow')}</ButtonLoader>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Actions Bar */}
      <MobileProductActions
        onOrderNow={handleOrderNow}
        onAddToCart={handleAddToCart}
        isOutOfStock={!isSelectionInStock}
        isOrdering={isOrderingNow}
        isAddingToCart={isAddingToCart}
        quantity={quantity}
        formatQuantity={(value) => formatCount(value)}
        notifyProductId={product._id}
        notifySku={String(selectedVariant?.sku || product.sku || '').trim()}
        notifyEmail={user?.email || ''}
        noonHref={isMansoryNoonProduct(product) ? MANSORY_NOON_HREF : ''}
        jomlaHref={isMansoryNoonProduct(product) ? MANSORY_JOMLA_HREF : ''}
        amazonHref={amazonOrderHref}
      />

      <style jsx>{`
        @keyframes slide-up {
          from {
            transform: translateY(100px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
        @keyframes added-cta-pop {
          0% {
            transform: scale(0.98);
            filter: brightness(0.95);
          }
          55% {
            transform: scale(1.015);
            filter: brightness(1.05);
          }
          100% {
            transform: scale(1);
            filter: brightness(1);
          }
        }
        @keyframes added-cta-shine {
          0% {
            transform: translateX(-130%);
            opacity: 0;
          }
          20% {
            opacity: 0.35;
          }
          100% {
            transform: translateX(130%);
            opacity: 0;
          }
        }
        .added-cart-cta {
          animation: added-cta-pop 360ms ease-out;
        }
        .added-cart-cta::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 42%;
          height: 100%;
          background: linear-gradient(
            100deg,
            rgba(255, 255, 255, 0) 0%,
            rgba(255, 255, 255, 0.42) 50%,
            rgba(255, 255, 255, 0) 100%
          );
          animation: added-cta-shine 720ms ease-out;
          pointer-events: none;
        }
        @keyframes sold-progress-grow {
          from {
            width: 0;
          }
        }
        .product-sold-progress-fill {
          animation: sold-progress-grow 1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .scrollbar-thin::-webkit-scrollbar {
          width: 4px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 2px;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }
        .scrollbar-thin {
          scrollbar-width: thin;
          scrollbar-color: #d1d5db transparent;
        }
        .product-page-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          column-gap: 0;
          row-gap: 12px;
          align-items: start;
        }
        .product-mobile-frame {
          width: min(100%, calc(72dvh * var(--product-image-ratio-factor, 1)));
          max-width: 100%;
          margin-inline: auto;
        }
        @media (min-width: 768px) and (max-width: 1023px) {
          .product-mobile-frame,
          .hm-product-mobile-thumbs {
            width: min(100%, calc(72dvh * var(--product-image-ratio-factor, 1)));
            max-width: 100%;
            margin-inline: auto;
          }
          .hm-product-mobile-thumbs--fit {
            width: max-content;
            max-width: 100%;
          }
        }
        @media (min-width: 1024px) {
          .product-page-grid {
            grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.92fr) minmax(190px, 0.68fr) !important;
            align-items: stretch;
            column-gap: 16px !important;
            row-gap: 0 !important;
            gap: 0 16px !important;
          }
          .product-page-grid > * {
            width: 100%;
            min-width: 0;
            margin: 0;
            padding-left: 0;
            padding-right: 0;
          }
          .product-main-frame {
            width: min(100%, calc((100dvh - 8.5rem) * var(--product-image-ratio-factor, 1)));
            max-width: 100%;
            margin-inline: 0;
          }
        }
      `}</style>
      <ProductWhatsAppWidget
        productId={product?._id}
        productSku={product?.sku}
        productName={isArabic ? (product?.nameAr || product?.name) : product?.name}
        widget={whatsappProductWidget}
      />
    </div>
  );
};

export default ProductDetails;
