'use client'
import { ArrowRight, StarIcon } from "lucide-react"
import Image from "@/components/SafeNextImage"
import Link from "next/link"
import { useState, useEffect, useMemo } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { sortTraditionalFirst } from "@/lib/productVisibility"
import ProductCard from "./ProductCard"
import ProductCollapsibleText, { ProductCollapsibleSpecs } from "./ProductCollapsibleText"
import { useSelector } from "react-redux"
import { PRODUCT_RICH_CONTENT_CLASS, sanitizeProductRichHtml } from "@/lib/productRichContent"
import { pickAPlusModules } from "@/lib/aPlusContent"
import { useStorefrontI18n } from "@/lib/useStorefrontI18n"
import { getProductAbsoluteUrl } from "@/lib/productUrl"
import { slugifyCategory, toPublicCategoryPath } from "@/lib/categorySlug"

const formatReviewDate = (dateString) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const maskReviewerName = (name) => {
    const safeName = (name || 'Guest User').trim()
    if (safeName.length <= 2) return `${safeName[0] || 'U'}***`
    if (safeName.length <= 5) return `${safeName.slice(0, 2)}***`
    return `${safeName.slice(0, 3)}***${safeName.slice(-1)}`
}

const isBrandSpecLabel = (label) => {
    const normalized = String(label || '').trim().toLowerCase()
    return normalized === 'brand'
        || normalized === 'العلامة'
        || normalized === 'العلامة التجارية'
        || normalized === 'الماركة'
}

const toTitleCase = (value) => value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

function stripEmbeddedSpecTable(html = '') {
    return String(html || '')
        .replace(/<h2[^>]*>[^<]*(?:product\s+information|product\s+specifications|specifications)[^<]*<\/h2>\s*/gi, '')
        .replace(/<h3[^>]*>[^<]*(?:product\s+information|product\s+specifications|specifications)[^<]*<\/h3>\s*/gi, '')
        .replace(/<table[\s\S]*?<\/table>/gi, '')
        .trim()
}

const REPORT_REASONS = {
    'incorrect-information': 'Incorrect product information',
    'counterfeit': 'Suspected counterfeit item',
    'offensive': 'Offensive or inappropriate content',
    'other': 'Other issue',
}

// Updated design - Noon.com style v2
const ProductDescription = ({
    product,
    reviews = [],
    loadingReviews = false,
    onReviewAdded,
    showSuggestedProducts = true,
    showMainDescription = true,
    showOverviewSections = true,
    showAboutThisItem = true,
    showAPlusContent = true,
    compactMobile = false,
    compactOverview = false,
    aPlusViewport = 'auto',
}) => {

    const router = useRouter()
    const { t, isArabic } = useStorefrontI18n()
    const [showReportModal, setShowReportModal] = useState(false)
    const [reportReason, setReportReason] = useState('incorrect-information')
    const [reportDetails, setReportDetails] = useState('')

    const handleSubmitReport = (event) => {
        event.preventDefault()
        const productLabel = product?.name || 'Unknown product'
        const productRef = product?.slug || product?._id || ''
        const reasonLabel = REPORT_REASONS[reportReason] || reportReason
        const message = [
            `Report type: ${reasonLabel}`,
            `Product: ${productLabel}`,
            productRef ? `Product link: ${getProductAbsoluteUrl(product, typeof window !== 'undefined' ? window.location.origin : '')}` : '',
            reportDetails.trim() ? `Details: ${reportDetails.trim()}` : '',
        ].filter(Boolean).join('\n')

        if (typeof window !== 'undefined') {
            sessionStorage.setItem('productReportDraft', JSON.stringify({
                subject: 'Product report',
                message,
            }))
        }

        setShowReportModal(false)
        setReportDetails('')
        router.push('/contact-us?source=product-report')
    }

    // Use reviews and loadingReviews from props only
    const [suggestedProducts, setSuggestedProducts] = useState([])
    const allProducts = useSelector((state) => state.product.list || [])
    const [lightboxImage, setLightboxImage] = useState(null)
    const [showVerifiedInfo, setShowVerifiedInfo] = useState(false)
    const [visibleReviews] = useState(2)
    const [showAllReviewsModal, setShowAllReviewsModal] = useState(false)
    const rawDescription = (isArabic && product?.descriptionAr) ? product.descriptionAr : (product?.description || '')
    const normalizedDescription = useMemo(
        () => sanitizeProductRichHtml(rawDescription),
        [rawDescription]
    )

    // Calculate rating distribution
    const ratingCounts = [0, 0, 0, 0, 0]
    reviews.forEach(review => {
        if (review.rating >= 1 && review.rating <= 5) {
            ratingCounts[review.rating - 1]++
        }
    })

    const averageRating = reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : 0

    const reviewKeywordPills = useMemo(() => {
        // No fallback pills - only show real reviews from backend
        if (!Array.isArray(reviews) || reviews.length === 0) return []

        const stopWords = new Set([
            'the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'are', 'was', 'were', 'from', 'have',
            'has', 'had', 'not', 'but', 'very', 'just', 'also', 'really', 'will', 'would', 'could', 'should',
            'its', 'it', 'they', 'them', 'their', 'our', 'out', 'into', 'onto', 'about', 'after', 'before',
            'been', 'being', 'can', 'cant', 'did', 'didnt', 'does', 'doesnt', 'dont', 'get', 'got', 'gotten',
            'item', 'product', 'order', 'delivery', 'shipping', 'arrived', 'good', 'nice', 'great', 'best',
            'bad', 'poor', 'ok', 'okay', 'use', 'used', 'using', 'one', 'two', 'buy', 'bought'
        ])

        const wordFrequency = new Map()
        const phraseFrequency = new Map()

        reviews.forEach((review) => {
            const rawText = String(review?.review || '').toLowerCase()
            if (!rawText.trim()) return

            const tokens = rawText
                .replace(/[^a-z0-9\s]/g, ' ')
                .split(/\s+/)
                .map((w) => w.trim())
                .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w))

            if (tokens.length === 0) return

            const uniqueWordsInReview = new Set(tokens)
            uniqueWordsInReview.forEach((word) => {
                wordFrequency.set(word, (wordFrequency.get(word) || 0) + 1)
            })

            const uniquePhrasesInReview = new Set()
            for (let i = 0; i < tokens.length - 1; i++) {
                const phrase = `${tokens[i]} ${tokens[i + 1]}`
                uniquePhrasesInReview.add(phrase)
            }

            uniquePhrasesInReview.forEach((phrase) => {
                phraseFrequency.set(phrase, (phraseFrequency.get(phrase) || 0) + 1)
            })
        })

        const phraseCandidates = [...phraseFrequency.entries()]
            .filter(([, count]) => count >= 2)
            .map(([label, count]) => ({ label: toTitleCase(label), count }))

        const wordCandidates = [...wordFrequency.entries()]
            .filter(([, count]) => count >= 2)
            .map(([label, count]) => ({ label: toTitleCase(label), count }))

        const pills = [...phraseCandidates, ...wordCandidates]
            .sort((a, b) => b.count - a.count || a.label.length - b.label.length)
            .filter((pill, idx, arr) => arr.findIndex((x) => x.label === pill.label) === idx)
            .slice(0, 3)

        return pills  // Return only real pills from backend reviews, no fallback
    }, [reviews])

    const openReviewImage = (img, fromAllReviewsModal = false) => {
        if (fromAllReviewsModal) {
            setShowAllReviewsModal(false)
        }
        setLightboxImage(img)
    }

    const renderReviewItem = (item, idx, fromAllReviewsModal = false) => {
        const reviewerName = item.user?.name || item.userId?.name || item.customerName || 'Guest User'

        return (
            <div key={item.id || item._id || idx}>
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 h-8 w-8 rounded-full bg-gray-200 text-gray-600 text-xs font-semibold flex items-center justify-center overflow-hidden">
                        {reviewerName[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="flex-1">
                        <div className="text-sm text-gray-700">
                            <span className="font-medium text-gray-900">{maskReviewerName(reviewerName)}</span>
                            <span className="mx-1">in 🇦🇪 on {formatReviewDate(item.createdAt)}</span>
                        </div>

                        <div className="mt-2 flex items-center gap-0.5">
                            {Array(5).fill('').map((_, i) => (
                                <StarIcon
                                    key={i}
                                    size={17}
                                    className="text-transparent"
                                    fill={i < (item.rating || 0) ? '#111827' : '#D1D5DB'}
                                />
                            ))}
                        </div>

                        <p className="mt-2 text-[15px] leading-7 text-gray-900">{item.review}</p>

                        {item.images && item.images.length > 0 && (
                            <div className="mt-3 flex gap-2 flex-wrap">
                                {item.images.map((img, imageIdx) => (
                                    <Image
                                        key={imageIdx}
                                        src={img}
                                        alt={`Review image ${imageIdx + 1}`}
                                        width={76}
                                        height={76}
                                        className="rounded-md object-cover border border-gray-200 cursor-pointer"
                                        onClick={() => openReviewImage(img, fromAllReviewsModal)}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )
    }

    const descriptionHasTable = /<table[\s>]/i.test(normalizedDescription)
    const specTableColumns = (() => {
        const englishColumns = Array.isArray(product?.specTableColumns) && product.specTableColumns.length > 0
            ? product.specTableColumns
            : (Array.isArray(product?.attributes?.specTableColumns) && product.attributes.specTableColumns.length > 0
                ? product.attributes.specTableColumns
                : ['Property', 'Value'])
        const arabicColumns = Array.isArray(product?.attributes?.specTableColumnsAr) && product.attributes.specTableColumnsAr.length > 0
            ? product.attributes.specTableColumnsAr
            : ['الخاصية', 'القيمة']
        return isArabic ? arabicColumns : englishColumns
    })()
    const specTableRows = (() => {
        const englishRows = Array.isArray(product?.specTableRows)
            ? product.specTableRows
            : (Array.isArray(product?.attributes?.specRows) ? product.attributes.specRows : [])
        const arabicRows = Array.isArray(product?.attributes?.specRowsAr) ? product.attributes.specRowsAr : []
        const sourceRows = isArabic && arabicRows.length > 0 ? arabicRows : englishRows
        return sourceRows
            .filter((row) => Array.isArray(row) && row.some((cell) => String(cell || '').trim().length > 0))
            .map((row) => Array.from({ length: specTableColumns.length }, (_, idx) => String(row[idx] || '').trim()))
    })()
    const hasStructuredSpecData = Boolean(
        (product?.specTableEnabled ?? product?.attributes?.specTableEnabled) && specTableRows.length > 0
    )
    const showSpecTable = hasStructuredSpecData
    const descriptionForDisplay = useMemo(() => {
        if (!descriptionHasTable || !hasStructuredSpecData) return normalizedDescription
        return stripEmbeddedSpecTable(normalizedDescription)
    }, [normalizedDescription, descriptionHasTable, hasStructuredSpecData])
    const descriptionPlainTextForCollapse = descriptionForDisplay.replace(/<[^>]*>/g, '').trim()
    const shouldCollapseDescription = descriptionPlainTextForCollapse.length > 280
    const normalizedShortDescription2 = useMemo(
        () => sanitizeProductRichHtml(
            isArabic
                ? (product?.attributes?.shortDescription2Ar || product?.shortDescription2Ar || product?.shortDescription2 || product?.attributes?.shortDescription2 || '')
                : (product?.shortDescription2 || product?.attributes?.shortDescription2 || '')
        ),
        [isArabic, product?.shortDescription2, product?.attributes?.shortDescription2, product?.attributes?.shortDescription2Ar, product?.shortDescription2Ar]
    )
    const aboutPlainText = normalizedShortDescription2.replace(/<[^>]*>/g, '').trim()
    const hasShortDescription2 = showAboutThisItem && aboutPlainText.length > 0
    const shouldCollapseAbout = aboutPlainText.length > 180

    const resolvedAPlusViewport = aPlusViewport === 'auto'
        ? (compactMobile ? 'mobile' : 'desktop')
        : aPlusViewport
    const aPlusModules = useMemo(
        () => pickAPlusModules({
            product,
            viewport: resolvedAPlusViewport,
            isArabic,
        }),
        [
            product,
            resolvedAPlusViewport,
            isArabic,
        ],
    )
    const aPlusHtml = useMemo(() => sanitizeProductRichHtml(aPlusModules.html), [aPlusModules.html])
    const hasAPlusContent = aPlusModules.hasContent || Boolean(aPlusHtml)

    useEffect(() => {
        if (!showSuggestedProducts) return
        fetchSuggestedProducts()
    }, [product._id, allProducts, showSuggestedProducts])

    const fetchSuggestedProducts = () => {
        // Filter products by same category or tags, exclude current product
        const related = allProducts.filter(p => {
            if (p._id === product._id) return false
            
            // Match by category
            if (p.category === product.category) return true
            
            // Match by tags if they exist
            if (product.tags && p.tags) {
                const productTags = Array.isArray(product.tags) ? product.tags : []
                const pTags = Array.isArray(p.tags) ? p.tags : []
                return productTags.some(tag => pTags.includes(tag))
            }
            
            return false
        })
        
        // Shuffle and take first 8 products
        const shuffled = related.sort(() => 0.5 - Math.random())
        setSuggestedProducts(sortTraditionalFirst(shuffled).slice(0, 8))
    }

    // Remove fetchReviews and handleReviewAdded, use parent handler

    const aboutThisItemTitle = (
        isArabic
            ? (product?.attributes?.aboutThisItemTitleAr || product?.aboutThisItemTitleAr)
            : (product?.attributes?.aboutThisItemTitle || product?.aboutThisItemTitle)
    ) || t('product.aboutThisItem')
    const detailsTabTitle = (
        isArabic
            ? (product?.attributes?.descriptionTabTitleAr || product?.descriptionTabTitleAr)
            : (product?.attributes?.descriptionTabTitle || product?.descriptionTabTitle)
    ) || t('product.productDetails')
    const canShowSpecTab = Boolean(showOverviewSections && showSpecTable)
    const canShowDetailsTab = Boolean(showMainDescription)
    const shouldCollapseSpecs = specTableRows.length > 8
    const customSpecificationsTitle = (
        isArabic
            ? (product?.attributes?.specificationTabTitleAr || product?.specificationTabTitleAr)
            : (product?.attributes?.specificationTabTitle || product?.specificationTabTitle)
    )
    const specificationsTitle = (
        customSpecificationsTitle && !/^(specification|specifications|المواصفات)$/i.test(String(customSpecificationsTitle).trim())
            ? customSpecificationsTitle
            : t('product.specificationsTitle')
    )

    const renderSpecValue = (row, colIdx) => {
        const value = row[colIdx]
        if (!value) return '-'
        if (!isBrandSpecLabel(row[0])) return value
        const slug = slugifyCategory(value) || slugifyCategory(product?.brand || '')
        if (!slug) return value
        return (
            <Link
                href={`/brand/${slug}`}
                className="underline decoration-slate-300 underline-offset-2"
            >
                {value}
            </Link>
        )
    }

    const specTableBlock = (showAll) => !canShowSpecTab ? null : (
        specTableColumns.length > 2 ? (
            <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                    <tbody>
                        {(showAll ? specTableRows : specTableRows.slice(0, 8)).map((row, rowIdx) => (
                            <tr key={`spec-row-${rowIdx}`}>
                                {specTableColumns.map((_, colIdx) => (
                                    colIdx === 0 ? (
                                        <th key={`spec-cell-${rowIdx}-${colIdx}`} scope="row" className="hm-pdp-spec-label py-2 pe-3 text-start align-top">
                                            {row[colIdx] || '-'}
                                        </th>
                                    ) : (
                                        <td key={`spec-cell-${rowIdx}-${colIdx}`} className="hm-pdp-spec-value py-2 align-top break-words">
                                            {renderSpecValue(row, colIdx)}
                                        </td>
                                    )
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        ) : (
            <dl className="hm-pdp-spec-grid">
                {(showAll ? specTableRows : specTableRows.slice(0, 8)).map((row, rowIdx) => (
                    <div key={`spec-row-${rowIdx}`} className="hm-pdp-spec-item">
                        <dt className="hm-pdp-spec-label">{row[0] || '-'}</dt>
                        <dd className="hm-pdp-spec-value">{renderSpecValue(row, 1)}</dd>
                    </div>
                ))}
            </dl>
        )
    )

    return (
        <div className={compactMobile ? 'flex flex-col' : 'mt-3 flex flex-col gap-2 sm:gap-3'} dir={isArabic ? 'rtl' : 'ltr'}>

            {(canShowDetailsTab || canShowSpecTab) ? (
                <section className={`hm-pdp-overview ${compactMobile ? 'order-1 py-3' : 'order-3 pt-2'}`} dir={isArabic ? 'rtl' : 'ltr'}>
                    <div className="hm-pdp-overview__head">
                        <h2 className="hm-pdp-overview__title">{t('product.productOverview')}</h2>
                        {canShowDetailsTab ? (
                            <button
                                type="button"
                                onClick={() => setShowReportModal(true)}
                                className="hm-pdp-overview__report"
                            >
                                {t('product.reportItem')}
                            </button>
                        ) : null}
                    </div>

                    {canShowDetailsTab ? (
                        <div className="hm-pdp-info-card">
                            <h3 className="hm-pdp-info-card__title">{detailsTabTitle}</h3>
                            <ProductCollapsibleText html={descriptionForDisplay} collapsible={shouldCollapseDescription} />

                            {hasShortDescription2 ? (
                                <div className="hm-pdp-info-card__highlights">
                                    <h3 className="hm-pdp-info-card__title">{aboutThisItemTitle}</h3>
                                    <ProductCollapsibleText html={normalizedShortDescription2} collapsible={shouldCollapseAbout} maxHeight={124} />
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    {canShowSpecTab ? (
                        <div className="hm-pdp-info-card">
                            <h3 className="hm-pdp-info-card__title">{specificationsTitle}</h3>
                            <ProductCollapsibleSpecs collapsible={shouldCollapseSpecs} limit={8}>
                                {specTableBlock}
                            </ProductCollapsibleSpecs>
                        </div>
                    ) : null}
                </section>
            ) : null}

            {showAPlusContent && hasAPlusContent ? (
                <section
                    className={`hm-aplus ${compactMobile ? 'order-1 hm-aplus--compact' : 'order-3'}`}
                    dir={isArabic ? 'rtl' : 'ltr'}
                >
                    <h2 className="hm-aplus__title">{t('product.productDescription')}</h2>
                    <div className="hm-aplus__modules">
                        {aPlusModules.images.length > 0 ? (
                            aPlusModules.images.map((src, index) => (
                                <figure key={`${src}-${index}`} className="hm-aplus__module">
                                    <img
                                        src={src}
                                        alt=""
                                        className="hm-aplus__image"
                                        loading="lazy"
                                    />
                                </figure>
                            ))
                        ) : null}
                        {aPlusHtml ? (
                            <div
                                className={`hm-aplus__html ${PRODUCT_RICH_CONTENT_CLASS}`}
                                dir={isArabic ? 'rtl' : 'ltr'}
                                dangerouslySetInnerHTML={{ __html: aPlusHtml }}
                            />
                        ) : null}
                    </div>
                </section>
            ) : null}

            {/* Suggested Products Section */}
            {showSuggestedProducts && suggestedProducts.length > 0 && (
                <div className="order-4 bg-white border-0 md:border md:border-gray-200 mt-6">
                    <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                        <h2 className="text-xl font-bold text-gray-900">{t('product.youMayAlsoLike')}</h2>
                        {product.category && (
                            <Link 
                                href={toPublicCategoryPath(product.category)}
                                className="text-sm text-orange-500 hover:text-orange-600 font-medium flex items-center gap-1"
                            >
                                {t('product.viewAllLink')} <ArrowRight size={16} className={isArabic ? 'rotate-180' : ''} />
                            </Link>
                        )}
                    </div>
                    <div className="p-6">
                        <div className="grid grid-cols-2 items-stretch gap-3 md:grid-cols-3 lg:grid-cols-6">
                            {suggestedProducts.map((suggestedProduct) => (
                                <ProductCard key={suggestedProduct._id} product={suggestedProduct} />
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Image Lightbox Modal */}
            {lightboxImage && (
                <div 
                    className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
                    onClick={() => setLightboxImage(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh]">
                        <button
                            onClick={() => setLightboxImage(null)}
                            className="absolute -top-10 right-0 text-white hover:text-gray-300 text-2xl font-bold"
                        >
                            ×
                        </button>
                        <Image
                            src={lightboxImage}
                            alt="Review image full size"
                            width={800}
                            height={800}
                            className="rounded-lg max-h-[85vh] w-auto object-contain"
                        />
                    </div>
                </div>
            )}

            {/* Verified Purchase Info Modal */}
            {showVerifiedInfo && (
                <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center p-4" onClick={() => setShowVerifiedInfo(false)}>
                    <div className="w-full max-w-[430px] rounded-md bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end">
                            <button
                                onClick={() => setShowVerifiedInfo(false)}
                                className="-mt-2 -mr-2 h-8 w-8 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <h3 className="mt-1 px-4 text-center text-[18px] sm:text-[20px] leading-[1.35] font-semibold text-green-700">
                            All reviews are from customers who have purchased this item.
                        </h3>

                        <div className="mt-4 space-y-4">
                            {[
                                'Customers purchase items on this store.',
                                'Customers will be able to leave a review directly from the order details page after delivery.',
                                'Only verified-purchase reviews are shown for this item.'
                            ].map((line) => (
                                <div key={line} className="flex items-start gap-3 text-[14px] leading-6 font-normal text-gray-800">
                                    <span className="mt-1 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-green-600 text-white text-[11px]">✓</span>
                                    <p>{line}</p>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={() => setShowVerifiedInfo(false)}
                            className="mt-6 w-full rounded-full bg-orange-500 py-3 text-lg font-semibold text-white hover:bg-orange-600 transition"
                        >
                            OK
                        </button>

                        <p className="mt-4 text-center text-[14px] text-gray-600">
                            To learn more, please refer to the Review Guidelines &gt;
                        </p>
                    </div>
                </div>
            )}

            {showAllReviewsModal && (
                <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center p-4" onClick={() => setShowAllReviewsModal(false)}>
                    <div className="w-full max-w-3xl max-h-[85vh] overflow-hidden rounded-xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
                            <h3 className="text-lg font-semibold text-gray-900">{t('reviews.allReviewsTitle', { count: reviews.length })}</h3>
                            <button
                                onClick={() => setShowAllReviewsModal(false)}
                                className="h-8 w-8 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                                aria-label="Close all reviews"
                            >
                                ×
                            </button>
                        </div>

                        <div className="overflow-y-auto max-h-[calc(85vh-70px)] px-5 py-4 space-y-7">
                            {reviews.map((item, idx) => renderReviewItem(item, idx, true))}
                        </div>
                    </div>
                </div>
            )}

            {/* Portal to body so the sticky gallery and buy box cannot cover the dialog. */}
            {showReportModal && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[10050] bg-black/45 flex items-center justify-center p-4"
                    onClick={() => setShowReportModal(false)}
                    role="dialog"
                    aria-modal="true"
                    aria-label={t('product.reportItem')}
                    dir={isArabic ? 'rtl' : 'ltr'}
                >
                    <div className="w-full max-w-md max-h-full overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-gray-900">{t('product.reportItem')}</h3>
                            <button
                                type="button"
                                onClick={() => setShowReportModal(false)}
                                className="h-8 w-8 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                                aria-label="Close report dialog"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleSubmitReport} className="space-y-4">
                            <fieldset>
                                <legend className="block text-sm font-medium text-gray-700 mb-1.5">
                                    Reason
                                </legend>
                                <div className="divide-y divide-gray-200 border border-gray-300">
                                    {Object.entries(REPORT_REASONS).map(([value, label]) => (
                                        <label
                                            key={value}
                                            className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm text-gray-900 transition-colors ${reportReason === value ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
                                        >
                                            <input
                                                type="radio"
                                                name="report-reason"
                                                value={value}
                                                checked={reportReason === value}
                                                onChange={() => setReportReason(value)}
                                                className="h-4 w-4 shrink-0 cursor-pointer accent-neutral-900"
                                            />
                                            <span>{label}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>

                            <div>
                                <label htmlFor="report-details" className="block text-sm font-medium text-gray-700 mb-1.5">
                                    Additional details (optional)
                                </label>
                                <textarea
                                    id="report-details"
                                    value={reportDetails}
                                    onChange={(event) => setReportDetails(event.target.value)}
                                    rows={3}
                                    placeholder="Tell us what is wrong with this listing..."
                                    className="w-full border border-gray-300 px-3 py-2 text-sm text-gray-900"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowReportModal(false)}
                                    className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-orange-500 text-sm font-semibold text-white hover:bg-orange-600"
                                >
                                    Continue to contact form
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
           
        </div>
    )
}

export default ProductDescription
