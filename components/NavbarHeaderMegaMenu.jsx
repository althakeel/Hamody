'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getContentDirection } from '@/lib/storefrontLanguage';

export default function NavbarHeaderMegaMenu({
  menu,
  shopAllLabel,
  exploreLabel,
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

  return (
    <div
      className="absolute inset-x-0 top-full z-[80] border-t border-[#E8E8E8] bg-white shadow-[0_28px_48px_rgba(15,23,42,0.12)]"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="mx-auto grid w-full max-w-[1780px] grid-cols-1 gap-8 px-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(420px,46%)] lg:items-stretch lg:px-20">
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap gap-x-14 gap-y-8">
            {menu.columns.map((column) => (
              <div key={column.id} className="min-w-[148px]">
                {column.title ? (
                  column.href ? (
                    <Link
                      href={column.href}
                      onClick={onNavigate}
                      className="mb-4 block text-[11px] font-medium uppercase tracking-[0.16em] text-[#9A9A9A] transition hover:text-black"
                    >
                      <bdi dir={getContentDirection(column.title)}>{column.title}</bdi>
                    </Link>
                  ) : (
                    <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.16em] text-[#9A9A9A]">
                      <bdi dir={getContentDirection(column.title)}>{column.title}</bdi>
                    </p>
                  )
                ) : null}
                <div className="flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <Link
                      key={link.id || link.href}
                      href={link.href}
                      onClick={onNavigate}
                      className="text-[15px] leading-5 text-[#2A2A2A] transition hover:text-black"
                    >
                      <bdi dir={getContentDirection(link.label)}>{link.label}</bdi>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <Link
            href={menu.shopAllHref}
            onClick={onNavigate}
            className="mt-8 inline-block w-fit text-[11px] font-medium uppercase tracking-[0.16em] text-[#1A1A1A] underline underline-offset-[6px] transition hover:text-black"
          >
            {shopAllLabel}
          </Link>
        </div>

        {slide ? (
          <div className="min-w-0">
            <div className="relative overflow-hidden bg-[#F3EBDD]">
              <div
                className="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${slideIndex * 100}%)` }}
              >
                {slides.map((entry) => (
                  <Link
                    key={entry.id || entry.href}
                    href={entry.href}
                    onClick={onNavigate}
                    className="grid min-h-[240px] w-full shrink-0 bg-[#F3EBDD] md:grid-cols-2"
                  >
                    <div className="relative min-h-[220px] bg-[#F7F1E7]">
                      {entry.image ? (
                        <img
                          src={entry.image}
                          alt={entry.title}
                          className="absolute inset-0 h-full w-full object-contain p-4"
                        />
                      ) : null}
                    </div>
                    <div className="flex flex-col justify-center px-7 py-8">
                      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8A8176]">
                        <bdi dir={getContentDirection(entry.eyebrow)}>{entry.eyebrow}</bdi>
                      </p>
                      <p className="mt-3 text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A1A1A]">
                        <bdi dir={getContentDirection(entry.title)}>{entry.title}</bdi>
                      </p>
                      <span className="mt-5 inline-flex items-center gap-1 text-[12px] font-medium uppercase tracking-[0.14em] text-[#1A1A1A]">
                        {exploreLabel}
                        <span aria-hidden="true">→</span>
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
