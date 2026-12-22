'use client';
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import Image from "@/components/SafeNextImage";
import { useRouter } from "next/navigation";
import { useInfiniteBannerCarousel } from '@/lib/useInfiniteBannerCarousel';
import { hasShowcaseBannerImage, pickShowcaseBannerSources } from '@/lib/showcaseBannerImages';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const sliderFieldMap = {
  primary: {
    enabled: 'bannerSliderEnabled',
    items: 'bannerSliderItems',
    desktopInterval: 'bannerSliderDesktopInterval',
    mobileInterval: 'bannerSliderMobileInterval',
    desktopHeight: 'bannerSliderDesktopHeight',
    mobileHeight: 'bannerSliderMobileHeight'
  },
  secondary: {
    enabled: 'secondaryBannerSliderEnabled',
    items: 'secondaryBannerSliderItems',
    desktopInterval: 'secondaryBannerSliderDesktopInterval',
    mobileInterval: 'secondaryBannerSliderMobileInterval',
    desktopHeight: 'secondaryBannerSliderDesktopHeight',
    mobileHeight: 'secondaryBannerSliderMobileHeight'
  },
  brands: {
    enabled: 'brandsBannerEnabled',
    items: 'brandsBannerItems',
    desktopInterval: 'brandsBannerDesktopInterval',
    mobileInterval: 'brandsBannerMobileInterval',
    desktopHeight: 'brandsBannerDesktopHeight',
    mobileHeight: 'brandsBannerMobileHeight'
  }
};

function readBannerDevice() {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

const DEFAULT_HEIGHTS = {
  primary: { desktop: 220, mobile: 120 },
  secondary: { desktop: 220, mobile: 120 },
  brands: { desktop: 220, mobile: 120 },
};

const BannerSlider = ({ className = '', variant = 'primary', fullWidth = false, contained = false, config: configProp = null }) => {
  const [fetchedConfig, setFetchedConfig] = useState(null);
  const [fetchComplete, setFetchComplete] = useState(false);
  const [slideInterval, setSlideInterval] = useState(4000);
  const router = useRouter();
  const { isArabic } = useStorefrontI18n();
  const [device, setDevice] = useState('desktop');
  const fieldMap = sliderFieldMap[variant] || sliderFieldMap.primary;
  const showcaseConfig = configProp ?? fetchedConfig;
  const isLoaded = configProp ? true : fetchComplete;

  const banners = useMemo(() => {
    if (!isLoaded) {
      return [];
    }

    if (variant === 'brands') {
      if (showcaseConfig?.brandsBannerHidden === true) return [];
    } else if (showcaseConfig?.[fieldMap.enabled] === false) {
      return [];
    }

    const items = Array.isArray(showcaseConfig?.[fieldMap.items])
      ? showcaseConfig[fieldMap.items]
      : [];

    return items
      .filter((item) => hasShowcaseBannerImage(item))
      .map((item) => {
        const sources = pickShowcaseBannerSources(item, isArabic, { deviceStrict: variant !== 'brands' });
        if (!sources.desktop && !sources.tablet && !sources.mobile) return null;
        return { ...item, sources };
      })
      .filter(Boolean);
  }, [fieldMap.enabled, fieldMap.items, isArabic, isLoaded, showcaseConfig, variant]);

  const visibleBanners = useMemo(
    () => banners.filter((banner) => banner.sources?.[device]),
    [banners, device],
  );

  useLayoutEffect(() => {
    const updateDevice = () => setDevice(readBannerDevice());
    updateDevice();
    window.addEventListener('resize', updateDevice);
    return () => window.removeEventListener('resize', updateDevice);
  }, []);

  useEffect(() => {
    if (configProp) {
      return undefined;
    }

    let cancelled = false;

    const fetchShowcase = async () => {
      try {
        const response = await fetch('/api/public/shop-showcase', { cache: 'default' });
        if (!response.ok) {
          if (!cancelled) setFetchedConfig(null);
          return;
        }

        const data = await response.json();
        if (!cancelled) {
          setFetchedConfig(data?.config || null);
        }
      } catch {
        if (!cancelled) {
          setFetchedConfig(null);
        }
      } finally {
        if (!cancelled) {
          setFetchComplete(true);
        }
      }
    };

    fetchShowcase();

    return () => {
      cancelled = true;
    };
  }, [configProp]);

  useEffect(() => {
    const updateInterval = () => {
      const isMobile = device === 'mobile';
      const intervalMs = isMobile
        ? Math.max(1500, Number(showcaseConfig?.[fieldMap.mobileInterval]) || 3000)
        : Math.max(1500, Number(showcaseConfig?.[fieldMap.desktopInterval]) || 4000);
      setSlideInterval(intervalMs);
    };

    updateInterval();
    window.addEventListener('resize', updateInterval);
    return () => window.removeEventListener('resize', updateInterval);
  }, [device, fieldMap.desktopInterval, fieldMap.mobileInterval, showcaseConfig]);

  const {
    loopSlides,
    slideCount,
    slideWidthPercent,
    trackRef,
    trackStyle,
    activeDotIndex,
    handleTrackTransitionEnd,
    goToSlide,
    viewportHandlers,
    shouldSuppressClick,
    cursorClass,
  } = useInfiniteBannerCarousel({
    slides: visibleBanners,
    enabled: visibleBanners.length > 1,
    interval: slideInterval,
  });

  const handleClick = (banner) => {
    if (shouldSuppressClick()) return;
    const link = String(banner?.link || '').trim();
    if (!link) return;

    if (banner?.targetBlank) {
      window.open(link, '_blank', 'noopener,noreferrer');
      return;
    }

    if (/^https?:\/\//i.test(link)) {
      window.location.href = link;
      return;
    }

    router.push(link);
  };

  const defaultHeights = DEFAULT_HEIGHTS[variant] || DEFAULT_HEIGHTS.primary;
  const desktopHeight = Math.min(600, Math.max(80, Number(showcaseConfig?.[fieldMap.desktopHeight]) || defaultHeights.desktop));
  const mobileHeight = Math.min(600, Math.max(80, Number(showcaseConfig?.[fieldMap.mobileHeight]) || defaultHeights.mobile));
  const isFullWidth = fullWidth;
  const defaultSpacing = '';
  const slideAspectRatio = variant === 'secondary'
    ? '1400 / 175'
      : variant === 'brands'
      ? '1980 / 920'
      : '';
  const useWideRatio = Boolean(slideAspectRatio);
  const wrapperClassName = `banner-slider relative w-full bg-transparent rounded-none m-0 p-0 ${defaultSpacing} ${
    contained ? 'banner-slider--horizontal' : ''
  } ${variant === 'brands' ? 'banner-slider--ratio-16-5' : ''} ${variant === 'secondary' ? 'banner-slider--ratio-1400' : ''} ${
        contained || isFullWidth
      ? 'max-w-none px-0'
      : variant === 'secondary'
        ? 'max-w-[1400px] mx-auto px-4 sm:px-6'
        : 'max-w-[1400px] mx-auto px-4 sm:px-6'
  } ${className}`.trim();

  const viewportClassName = `banner-slider__viewport relative w-full overflow-hidden border-0 outline-none isolate touch-pan-y ${cursorClass}`.trim();

  const heightStyle = {
    ['--banner-slider-mobile-height']: `${mobileHeight}px`,
    ['--banner-slider-desktop-height']: `${desktopHeight}px`,
  };

  if (!isLoaded) {
    return (
      <div
        className={wrapperClassName}
        style={heightStyle}
        aria-hidden="true"
      >
        <div className={`${viewportClassName} animate-pulse bg-slate-100`}>
          <div
            className="banner-slider__slide w-full bg-slate-100"
            style={slideAspectRatio ? { height: 'auto', aspectRatio: slideAspectRatio } : undefined}
          />
        </div>
        <style jsx>{`
          .banner-slider__slide {
            height: var(--banner-slider-mobile-height);
          }

          @media (min-width: 640px) {
            .banner-slider__slide {
              height: var(--banner-slider-desktop-height);
            }
          }

          .banner-slider--horizontal .banner-slider__slide {
            height: auto;
            aspect-ratio: 750 / 420;
          }

          @media (min-width: 640px) {
            .banner-slider--horizontal .banner-slider__slide {
              height: auto;
              aspect-ratio: 1600 / 500;
            }
          }

          .banner-slider--ratio-16-5 .banner-slider__slide {
            height: auto;
            aspect-ratio: 1980 / 920;
          }

          .banner-slider--ratio-1400 .banner-slider__slide {
            height: auto;
            aspect-ratio: 1400 / 175;
          }
        `}</style>
      </div>
    );
  }

  if (!visibleBanners.length) {
    return null;
  }

  return (
    <div className={wrapperClassName} style={heightStyle} dir="ltr">
      <div className={viewportClassName} dir="ltr" {...viewportHandlers}>
        <div
          ref={trackRef}
          className="flex will-change-transform select-none"
          dir="ltr"
          onTransitionEnd={handleTrackTransitionEnd}
          style={trackStyle}
        >
          {loopSlides.map((banner, i) => {
            const sources = banner.sources || {};
            const alt = banner.alt || `Banner ${i + 1}`;
            return (
              <div
                key={`${banner.id || sources.desktop || banner.image || 'banner'}-${i}`}
                onClick={() => handleClick(banner)}
                className="banner-slider__slide relative shrink-0 grow-0 overflow-hidden"
                style={useWideRatio
                  ? { width: `${slideWidthPercent}%`, height: 'auto', aspectRatio: slideAspectRatio }
                  : { width: `${slideWidthPercent}%`, height: 'var(--banner-slider-mobile-height, 120px)' }}
              >
                {sources.mobile ? (
                  <Image
                    src={sources.mobile}
                    alt={alt}
                    fill
                    sizes="100vw"
                    draggable={false}
                    className={`pointer-events-none object-center md:hidden ${contained ? 'object-contain' : 'object-cover'}`}
                    priority={i <= 1}
                  />
                ) : null}
                {sources.tablet ? (
                  <Image
                    src={sources.tablet}
                    alt={alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 1100px"
                    draggable={false}
                    className={`pointer-events-none hidden object-center md:block lg:hidden ${contained ? 'object-contain' : useWideRatio ? 'object-cover' : 'scale-[1.01] object-cover'}`}
                    priority={i <= 1}
                  />
                ) : null}
                {sources.desktop ? (
                  <Image
                    src={sources.desktop}
                    alt={alt}
                    fill
                    sizes="(max-width: 1400px) 100vw, 1400px"
                    draggable={false}
                    className={`pointer-events-none hidden object-center lg:block ${contained ? 'object-contain' : useWideRatio ? 'object-cover' : 'scale-[1.01] object-cover'}`}
                    priority={i <= 1}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {slideCount > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-1 z-10 flex justify-center gap-1.5" data-banner-ignore-drag>
          {visibleBanners.map((_, i) => (
            <button
              type="button"
              key={i}
              onClick={() => goToSlide(i)}
              aria-label={`Go to banner ${i + 1}`}
              className={`pointer-events-auto h-1.5 rounded-full transition-all duration-300 ease-out ${
                i === activeDotIndex ? 'w-4 bg-white shadow-sm' : 'w-1.5 bg-white/50 hover:bg-white/75'
              }`}
            />
          ))}
        </div>
      ) : null}

      <style jsx>{`
        .banner-slider__slide {
          height: var(--banner-slider-mobile-height);
        }

        @media (min-width: 640px) {
          .banner-slider__slide {
            height: var(--banner-slider-desktop-height);
          }
        }

        .banner-slider--horizontal .banner-slider__slide {
          height: auto;
          aspect-ratio: 750 / 420;
        }

        @media (min-width: 640px) {
          .banner-slider--horizontal .banner-slider__slide {
            height: auto;
            aspect-ratio: 1600 / 500;
          }
        }

        .banner-slider--ratio-16-5 .banner-slider__slide {
          height: auto;
          aspect-ratio: 1980 / 920;
        }

        .banner-slider--ratio-1400 .banner-slider__slide {
          height: auto;
          aspect-ratio: 1400 / 175;
        }
      `}</style>
    </div>
  );
};

export default BannerSlider;
