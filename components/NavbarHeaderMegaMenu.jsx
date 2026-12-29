'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getContentDirection } from '@/lib/storefrontLanguage';

const COLUMN_TITLE_CLASS =
  'mb-2 flex min-w-0 min-h-[2rem] items-end text-start text-[11px] font-semibold uppercase leading-4 tracking-[0.12em] text-[#6F6F6F] transition hover:text-black sm:mb-3 sm:min-h-[2.5rem] sm:text-[12px] rtl:tracking-normal';
const COLUMN_LINK_CLASS =
  'block min-w-0 break-words text-start text-[13px] leading-5 text-[#2A2A2A] transition hover:text-black sm:text-[14px] sm:leading-6 lg:text-[15px]';

export default function NavbarHeaderMegaMenu({
  menu,
  shopAllLabel,
  exploreLabel,
  isRtl = false,
  onNavigate,
  onMouseEnter,
  onMouseLeave,
}) {
  const slides = Array.isArray(menu?.slides) ? menu.slides : [];
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    setSlideIndex(0);
  }, [menu?.id]);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [slides.length, menu?.id]);

  if (!menu) return null;

  const slide = slides[slideIndex] || slides[0] || null;
  const columns = Array.isArray(menu.columns) ? menu.columns : [];
  const columnFlowClass = columns.length <= 1
    ? 'columns-1'
    : columns.length === 2
      ? 'columns-1 sm:columns-2'
      : columns.length === 3
        ? 'columns-1 sm:columns-2 lg:columns-3'
        : 'columns-1 sm:columns-2 lg:columns-3 2xl:columns-4';
  const hasArrows = slides.length > 1;

  return (
    <div
      data-navbar-mega-menu
      dir={isRtl ? 'rtl' : 'ltr'}
      className="absolute inset-x-0 top-full z-[80] max-h-[calc(100dvh-var(--storefront-header-height,7.5rem))] w-full overflow-x-hidden overflow-y-auto overscroll-contain border-t border-[#E8E8E8] bg-white shadow-[0_28px_48px_rgba(15,23,42,0.12)]"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="storefront-navbar-inner grid grid-cols-1 items-start gap-5 py-4 sm:gap-6 sm:py-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,40%)] lg:gap-8 lg:py-6 xl:grid-cols-[minmax(0,1fr)_minmax(420px,38%)] xl:gap-10 xl:py-7">
        <div className="flex min-w-0 flex-col">
          <div className={`${columnFlowClass} [column-gap:1.25rem] sm:[column-gap:1.5rem] xl:[column-gap:2rem]`}>
            {columns.map((column) => (
              <div key={column.id} className="mb-5 min-w-0 break-inside-avoid sm:mb-6">
                {column.title ? (
                  column.href ? (
                    <Link
                      href={column.href}
                      onClick={onNavigate}
                      className={COLUMN_TITLE_CLASS}
                    >
                      <bdi dir={getContentDirection(column.title)} className="min-w-0 break-words">
                        {column.title}
                      </bdi>
                    </Link>
                  ) : (
                    <p className={COLUMN_TITLE_CLASS}>
                      <bdi dir={getContentDirection(column.title)} className="min-w-0 break-words">
                        {column.title}
                      </bdi>
                    </p>
                  )
                ) : null}
                <div className="flex flex-col gap-1 sm:gap-1.5">
                  {column.links.map((link) => (
                    <Link
                      key={link.id || link.href}
                      href={link.href}
                      onClick={onNavigate}
                      className={COLUMN_LINK_CLASS}
                    >
                      <bdi dir={getContentDirection(link.label)} className="min-w-0 break-words">
                        {link.label}
                      </bdi>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Link
            href={menu.shopAllHref}
            onClick={onNavigate}
            className="mt-1 inline-flex w-fit shrink-0 items-center text-start text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1A1A1A] underline underline-offset-[6px] transition hover:text-black sm:mt-2 rtl:tracking-normal"
          >
            {shopAllLabel}
          </Link>
        </div>

        {slide ? (
          <div className="hidden min-h-0 min-w-0 lg:block">
            <div className="relative overflow-hidden bg-[#F3EBDD]">
              <div
                className="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(${(isRtl ? 1 : -1) * slideIndex * 100}%)` }}
              >
                {slides.map((entry) => (
                  <Link
                    key={entry.id || entry.href}
                    href={entry.href}
                    onClick={onNavigate}
                    className="grid min-h-[180px] w-full min-w-0 shrink-0 grid-cols-[minmax(0,1fr)] bg-[#F3EBDD] sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:min-h-[200px] xl:min-h-[220px]"
                  >
                    <div className="relative min-h-[160px] bg-[#F7F1E7] sm:min-h-[180px] xl:min-h-[220px]">
                      {entry.image ? (
                        <img
                          src={entry.image}
                          alt={entry.title}
                          className={`absolute inset-0 h-full w-full object-contain p-4 ${hasArrows ? 'ps-12' : ''}`}
                        />
                      ) : null}
                    </div>
                    <div className={`flex min-w-0 flex-col justify-center py-5 ps-4 lg:py-6 lg:ps-5 xl:py-8 xl:ps-7 ${hasArrows ? 'pe-12 xl:pe-14' : 'pe-4 lg:pe-5 xl:pe-7'}`}>
                      <p className="text-start text-[11px] font-semibold uppercase leading-4 tracking-[0.12em] text-[#8A8176] rtl:tracking-normal">
                        <bdi dir={getContentDirection(entry.eyebrow)} className="min-w-0 break-words">
                          {entry.eyebrow}
                        </bdi>
                      </p>
                      <p className="mt-3 text-start break-words text-[20px] font-medium leading-snug tracking-[-0.02em] text-[#1A1A1A] xl:text-[24px] 2xl:text-[28px]">
                        <bdi dir={getContentDirection(entry.title)} className="min-w-0 break-words">
                          {entry.title}
                        </bdi>
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1A1A1A] xl:mt-5 rtl:tracking-normal">
                        {exploreLabel}
                        <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              {slides.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => setSlideIndex((current) => (current - 1 + slides.length) % slides.length)}
                    className="absolute start-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1A1A1A] shadow-sm transition hover:bg-white"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => setSlideIndex((current) => (current + 1) % slides.length)}
                    className="absolute end-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1A1A1A] shadow-sm transition hover:bg-white"
                  >
                    ›
                  </button>
                </>
              ) : null}
            </div>
            {slides.length > 1 ? (
              <div className="mt-3 flex items-center justify-center gap-1.5">
                {slides.map((entry, index) => (
                  <button
                    key={entry.id || index}
                    type="button"
                    aria-label={`${index + 1} / ${slides.length}`}
                    onClick={() => setSlideIndex(index)}
                    className={`h-1.5 rounded-full transition ${
                      index === slideIndex ? 'w-4 bg-[#1A1A1A]' : 'w-1.5 bg-[#C8C8C8]'
                    }`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
