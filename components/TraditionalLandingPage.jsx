'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Filter } from 'lucide-react';
import {
  TRADITIONAL_CAMPAIGN_PAGE_COLORS,
  TRADITIONAL_CAMPAIGN_PAGE_DESIGN,
  normalizeCampaignPageSections,
  resolveCampaignPageBannerSources,
} from '@/lib/emailCampaignPageHelpers';
import { readableUploadUrl } from '@/lib/readableUploadUrl';
import styles from './TraditionalLandingPage.module.css';

const PAGE_SIZE = 12;
const WIDTHS = { narrow: 720, normal: 960, wide: 1200 };
const ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end' };

const cx = (...names) => names.filter(Boolean).join(' ');
const safeColor = (value, fallback) => (/^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : fallback);

function alignStyle(alignment, isArabic) {
  const align = ALIGN[alignment] || 'center';
  // flex alignment follows writing direction, while text-align values are physical.
  const flip = isArabic && alignment !== 'center' && ALIGN[alignment];
  return {
    textAlign: ALIGN[alignment] ? alignment : 'center',
    '--align-items': flip ? (align === 'flex-start' ? 'flex-end' : 'flex-start') : align,
  };
}

function Star({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <rect x="5" y="5" width="14" height="14" />
      <rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function Ornament({ star = false }) {
  return (
    <div className={styles.ornament} aria-hidden="true">
      {star ? <Star /> : <span />}
    </div>
  );
}

function Placeholder({ label }) {
  return (
    <div className={cx(styles.placeholder, styles.soft)}>
      <Star size={32} />
      {label}
    </div>
  );
}

function MaybeLink({ href, preview, children }) {
  if (!href || preview) return <div>{children}</div>;
  return <a href={href}>{children}</a>;
}

function ThemeButton({ href, preview, variant = 'solid', size = 'medium', onClick, children }) {
  const props = { className: styles.button, 'data-variant': variant, 'data-size': size };
  if (onClick) return <button type="button" onClick={onClick} {...props}>{children}</button>;
  if (preview) return <span {...props}>{children}</span>;
  return <a href={href} {...props}>{children}</a>;
}

function Slider({ slides, title, preview, isArabic }) {
  const [active, setActive] = useState(0);
  const count = slides.length;
  useEffect(() => {
    if (count < 2) return undefined;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [count]);
  const index = active < count ? active : 0;
  const slide = slides[index];
  return (
    <div className={styles.frame}>
      <MaybeLink href={slide.linkUrl} preview={preview}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={readableUploadUrl((isArabic && slide.imageUrlAr) || slide.imageUrl) || ((isArabic && slide.imageUrlAr) || slide.imageUrl)} alt={slide.alt || title} />
      </MaybeLink>
      {count > 1 ? (
        <div className={styles.dots}>
          {slides.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className={styles.dot}
              aria-label={isArabic ? `عرض البانر ${i + 1}` : `Show banner ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setActive(i)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ProductGrid({ section, products, renderProduct, toolbar, preview, isArabic, emptyLabel }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  const shown = products.slice(0, preview ? section.gridColumns : visible);
  return (
    <>
      {toolbar ? toolbar(shown.length, products.length) : null}
      {shown.length || preview ? (
        <div
          className={styles.grid}
          style={{
            '--cols-m': section.mobileGridColumns,
            '--cols-t': section.tabletGridColumns,
            '--cols-d': section.gridColumns,
            '--gap': `${section.gridGap}px`,
          }}
        >
          {shown.length
            ? shown.map((product, index) => renderProduct(product, index, section))
            : Array.from({ length: section.gridColumns }, (_, index) => (
              <article key={index} className={styles.card}>
                <Placeholder label="Product" />
                <div className={cx(styles.cardBody, styles.soft)}>Product name</div>
              </article>
            ))}
        </div>
      ) : (
        <p className={cx(styles.empty, styles.soft)}>{emptyLabel}</p>
      )}
      {!preview && visible < products.length ? (
        <div className={styles.more}>
          <ThemeButton variant="outline" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
            {isArabic ? 'عرض المزيد' : 'Show more'}
          </ThemeButton>
        </div>
      ) : null}
    </>
  );
}

function PreviewCard({ product }) {
  return (
    <article className={styles.card}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {product.image ? <img src={product.image} alt="" /> : <Placeholder label="" />}
      <div className={styles.cardBody}>
        <span className={cx(styles.ink, 'line-clamp-2')}>{product.name}</span>
        {product.price ? <span className={styles.accent}>{product.price}</span> : null}
      </div>
    </article>
  );
}

// Consecutive image sections sit side by side.
function groupSections(sections) {
  const groups = [];
  sections.forEach((section) => {
    const last = groups[groups.length - 1];
    if (section.type === 'image' && last?.type === 'image' && last.items.length < 2) last.items.push(section);
    else groups.push({ type: section.type, items: [section] });
  });
  return groups;
}

export default function TraditionalLandingPage({
  page,
  productsBySection = {},
  renderProduct,
  isArabic = false,
  preview = false,
  previewDevice = 'desktop',
  labels = {},
  onOpenFilters,
  keepEmptyGrids = false,
}) {
  const pick = (source, key) => (isArabic && source[key + 'Ar']) || source[key] || '';
  const design = { ...TRADITIONAL_CAMPAIGN_PAGE_DESIGN, ...page.design };
  const accent = safeColor(page.accentColor, TRADITIONAL_CAMPAIGN_PAGE_COLORS.accentColor);
  const bg = safeColor(page.backgroundColor, TRADITIONAL_CAMPAIGN_PAGE_COLORS.backgroundColor);
  const ink = safeColor(design.titleColor, TRADITIONAL_CAMPAIGN_PAGE_DESIGN.titleColor);
  const title = pick(page, 'title') || (preview ? 'Your page title' : '');
  const subtitle = pick(page, 'subtitle');
  const banners = resolveCampaignPageBannerSources(page, isArabic ? 'ar' : 'en');
  const ctaUrl = /^(\/(?!\/)|https?:\/\/)/i.test(page.ctaUrl || '') ? page.ctaUrl : '';

  const sections = (normalizeCampaignPageSections(page.sections) || []).filter((section) => {
    if (preview) return true;
    if (section.type === 'image') return Boolean(section.imageUrl || (isArabic && section.imageUrlAr));
    if (section.type === 'bannerSlider') return section.slides.length > 0;
    if (section.type === 'video') return Boolean(section.videoUrl);
    if (section.type === 'button') return Boolean(section.label && section.url);
    if (section.type === 'textBlock') return Boolean(section.heading || section.content.trim());
    if (section.type === 'productGrid') {
      return (productsBySection[section.id] || []).length > 0 || (keepEmptyGrids && section.productIds.length > 0);
    }
    return true;
  });
  const firstGridId = sections.find((section) => section.type === 'productGrid')?.id;
  const hasSlider = sections.some((section) => section.type === 'bannerSlider' && section.slides.length);
  const renderCard = renderProduct || ((product, index) => <PreviewCard key={`${product.id}-${index}`} product={product} />);

  const wrap = (section, children, extraClass) => {
    const { backgroundColor, textColor, alignment, padding, contentWidth } = section.style;
    return (
      <section
        key={section.id}
        className={cx(styles.section, extraClass)}
        data-panel={backgroundColor ? '' : undefined}
        style={{
          ...alignStyle(alignment, isArabic),
          '--pad': `${padding}px`,
          '--ink': textColor || undefined,
          '--soft': textColor ? 'color-mix(in srgb, var(--ink) 80%, transparent)' : undefined,
          '--line': textColor ? 'color-mix(in srgb, var(--ink) 22%, transparent)' : undefined,
          backgroundColor: backgroundColor || undefined,
          maxWidth: WIDTHS[contentWidth],
        }}
      >
        {children}
      </section>
    );
  };

  const imageNode = (section) => {
    const src = pick(section, 'imageUrl');
    if (!src) return <Placeholder label="Banner image" />;
    return (
      <MaybeLink href={section.linkUrl} preview={preview}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={readableUploadUrl(src) || src} alt={section.alt} loading="lazy" style={{ objectFit: section.imageFit }} />
      </MaybeLink>
    );
  };

  const renderGroup = ({ type, items }) => {
    const section = items[0];
    if (type === 'image') {
      if (items.length === 2) {
        return (
          <div key={section.id} className={styles.pair}>
            {items.map((item) => wrap(item, <div className={styles.arch}>{imageNode(item)}</div>))}
          </div>
        );
      }
      return wrap(section, <div className={styles.frame}>{imageNode(section)}</div>);
    }
    if (type === 'bannerSlider') {
      if (!section.slides.length && banners.fallback) return null;
      return wrap(section, section.slides.length
        ? <Slider slides={section.slides} title={title} preview={preview} isArabic={isArabic} />
        : <div className={styles.frame}><Placeholder label="Main banner" /></div>);
    }
    if (type === 'textBlock') {
      const heading = pick(section, 'heading');
      return wrap(section, (
        <>
          {heading ? <><h2 className={cx(styles.heading, styles.ink)}>{heading}</h2><Ornament /></> : null}
          <p className={cx(styles.copy, styles.soft)} data-size={section.textSize}>
            {pick(section, 'content') || (preview ? 'Add your text here.' : '')}
          </p>
        </>
      ), styles.stack);
    }
    if (type === 'button') {
      return wrap(section, (
        <ThemeButton href={section.url} preview={preview} variant={section.variant} size={section.size}>
          {pick(section, 'label') || 'Button label'}
        </ThemeButton>
      ));
    }
    if (type === 'video') {
      return wrap(section, (
        <>
          <div className={styles.frame}>
            {section.videoUrl
              ? <iframe src={section.videoUrl} title={section.caption || title} className={styles.video} loading="lazy" allowFullScreen />
              : <Placeholder label="Add a YouTube or Vimeo URL" />}
          </div>
          {section.caption ? <p className={cx(styles.soft, 'mt-2 text-sm')}>{section.caption}</p> : null}
        </>
      ));
    }
    if (type === 'spacer') {
      return <div key={section.id} aria-hidden="true" style={{ height: section.height, backgroundColor: section.style.backgroundColor || undefined }} />;
    }
    const heading = pick(section, 'title');
    const toolbar = section.id === firstGridId && onOpenFilters
      ? (shown, total) => (
        <div className={styles.toolbar}>
          <p className={styles.soft}>{labels.range(shown, total)}</p>
          <button type="button" className={cx(styles.filter, styles.ink)} onClick={onOpenFilters}>
            <Filter size={15} />
            {labels.filters}
          </button>
        </div>
      )
      : null;
    return wrap(section, (
      <>
        {heading ? (
          <div className={styles.stack}>
            <h2 className={cx(styles.heading, styles.ink)}>{heading}</h2>
            <Ornament />
          </div>
        ) : null}
        <ProductGrid
          section={section}
          products={productsBySection[section.id] || []}
          renderProduct={renderCard}
          toolbar={toolbar}
          preview={preview}
          isArabic={isArabic}
          emptyLabel={labels.empty}
        />
      </>
    ));
  };

  return (
    <div
      className={styles.page}
      dir={isArabic ? 'rtl' : 'ltr'}
      lang={isArabic ? 'ar' : 'en'}
      style={{ '--bg': bg, '--accent': accent, '--ink': ink }}
    >
      <div className={styles.sadu} aria-hidden="true" />
      {!preview ? (
        <nav aria-label="Breadcrumb" className={cx(styles.inner, styles.crumbs)}>
          <Link href="/" className={styles.soft}>{labels.home}</Link>
          <span className={styles.soft}>/</span>
          <span className={styles.ink}>{title}</span>
        </nav>
      ) : null}
      <header className={cx(styles.inner, styles.hero)}>
        <div className={styles.heroInner} style={alignStyle(design.titleAlignment, isArabic)}>
          <p className={cx(styles.eyebrow, styles.accent)}>{isArabic ? 'من تراثنا' : 'From our heritage'}</p>
          <h1 className={cx(styles.title, styles.ink)} data-size={design.titleSize}>{title}</h1>
          <Ornament star />
          {subtitle ? <p className={cx(styles.subtitle, styles.soft)}>{subtitle}</p> : null}
          {page.ctaLabel && ctaUrl ? <ThemeButton href={ctaUrl} preview={preview}>{page.ctaLabel}</ThemeButton> : null}
        </div>
      </header>
      <div className={cx(styles.inner, styles.sections)}>
        {banners.fallback && !hasSlider ? (
          <div className={styles.frame}>
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={banners[previewDevice] || banners.fallback} alt="" />
            ) : (
              <picture>
                {banners.desktop ? <source media="(min-width: 1024px)" srcSet={banners.desktop} /> : null}
                {banners.tablet ? <source media="(min-width: 768px)" srcSet={banners.tablet} /> : null}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={banners.fallback} alt={title} />
              </picture>
            )}
          </div>
        ) : null}
        {groupSections(sections).map(renderGroup)}
      </div>
      <div className={styles.sadu} aria-hidden="true" />
    </div>
  );
}
