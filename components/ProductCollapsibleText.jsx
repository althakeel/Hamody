'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { PRODUCT_RICH_CONTENT_CLASS } from '@/lib/productRichContent'
import { useStorefrontI18n } from '@/lib/useStorefrontI18n'

// Find the bottom of the last text line that fits fully inside maxHeight.
function measureLineCutoff(node, maxHeight) {
    const top = node.getBoundingClientRect().top
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    let cutoff = 0
    while (walker.nextNode()) {
        if (!walker.currentNode.textContent.trim()) continue
        range.selectNodeContents(walker.currentNode)
        for (const rect of range.getClientRects()) {
            const bottom = rect.bottom - top
            if (bottom > maxHeight) return cutoff || maxHeight
            cutoff = Math.max(cutoff, Math.ceil(bottom))
        }
    }
    return cutoff || maxHeight
}

// Animates a container's height when toggled. `closing` stays true until the
// collapse finishes, so callers can keep the extra content mounted.
function useSmoothExpand(ref, getCollapsedHeight) {
    const [expanded, setExpanded] = useState(false)
    const [closing, setClosing] = useState(false)
    const fromRef = useRef(null)
    const animationRef = useRef(null)

    const stop = () => {
        animationRef.current?.cancel()
        animationRef.current = null
    }

    useEffect(() => () => animationRef.current?.cancel(), [])

    useLayoutEffect(() => {
        const node = ref.current
        const from = fromRef.current
        fromRef.current = null
        if (!node || from == null) return

        const to = expanded ? node.getBoundingClientRect().height : getCollapsedHeight(node)
        const distance = Math.abs(to - from)
        const finish = () => { if (!expanded) setClosing(false) }
        if (
            distance < 1
            || typeof node.animate !== 'function'
            || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ) {
            finish()
            return
        }

        const frame = (height) => ({ height: `${height}px`, maxHeight: 'none', overflow: 'hidden' })
        const animation = node.animate([frame(from), frame(to)], {
            duration: Math.min(500, Math.max(300, distance * 0.6)),
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: expanded ? 'none' : 'forwards',
        })
        animationRef.current = animation
        animation.onfinish = () => {
            if (expanded) animationRef.current = null
            finish()
        }
    }, [expanded])

    // Release the held height once the collapsed content has rendered.
    useLayoutEffect(() => {
        if (!closing && !expanded) stop()
    }, [closing, expanded])

    const toggle = () => {
        const node = ref.current
        fromRef.current = node ? node.getBoundingClientRect().height : null
        stop()
        setClosing(expanded)
        setExpanded(!expanded)
    }

    return { expanded, showAll: expanded || closing, toggle }
}

function ReadMoreButton({ expanded, onToggle }) {
    const { t } = useStorefrontI18n()
    return (
        <button type="button" onClick={onToggle} className="hm-pdp-readmore" aria-expanded={expanded}>
            {expanded ? <Minus size={16} strokeWidth={1.8} /> : <Plus size={16} strokeWidth={1.8} />}
            <span>{expanded ? t('product.readLess') : t('product.readMore')}</span>
        </button>
    )
}

export function ProductCollapsibleSpecs({ collapsible, limit, children }) {
    const ref = useRef(null)
    const { expanded, showAll, toggle } = useSmoothExpand(ref, (node) => {
        const top = node.getBoundingClientRect().top
        const rows = [...node.querySelectorAll('.hm-pdp-spec-item, tr')].slice(0, limit)
        return Math.max(0, ...rows.map((row) => row.getBoundingClientRect().bottom - top))
    })

    return (
        <>
            <div ref={ref} className="hm-pdp-spec-viewport">{children(!collapsible || showAll)}</div>
            {collapsible ? <ReadMoreButton expanded={expanded} onToggle={toggle} /> : null}
        </>
    )
}

export default function ProductCollapsibleText({ html, collapsible = false, maxHeight = 100 }) {
    const { isArabic } = useStorefrontI18n()
    const bodyRef = useRef(null)
    const [cutoff, setCutoff] = useState(maxHeight)
    const [overflows, setOverflows] = useState(true)
    const { expanded, toggle } = useSmoothExpand(bodyRef, () => cutoff)

    useEffect(() => {
        const node = bodyRef.current
        if (!collapsible || !node) return undefined
        const measure = () => {
            if (!node.offsetWidth) return
            setOverflows(node.scrollHeight > maxHeight + 24)
            setCutoff(measureLineCutoff(node, maxHeight))
        }
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
    }, [html, collapsible, maxHeight])

    const canCollapse = collapsible && overflows
    const collapsed = canCollapse && !expanded

    return (
        <>
            <div
                ref={bodyRef}
                className={`${PRODUCT_RICH_CONTENT_CLASS} hm-pdp-info-card__body ${collapsed ? 'hm-pdp-info-card__body--collapsed' : ''}`}
                style={collapsed ? { maxHeight: cutoff } : undefined}
                dir={isArabic ? 'rtl' : 'ltr'}
                dangerouslySetInnerHTML={{ __html: html }}
            />
            {canCollapse ? <ReadMoreButton expanded={expanded} onToggle={toggle} /> : null}
        </>
    )
}
