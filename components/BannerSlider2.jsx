'use client';

import BannerSlider from '@/components/BannerSlider';
import { normalizeSecondaryBannerBackground } from '@/lib/secondaryBannerBackground';

export default function BannerSlider2({ config = null }) {
  const background = normalizeSecondaryBannerBackground(config || {});
  const slider = (
    <section className="w-full">
      <BannerSlider variant="secondary" config={config} />
    </section>
  );

  const hasBackground = Boolean(
    background.secondaryBannerBackgroundColor
    || background.secondaryBannerBackgroundWidth
    || background.secondaryBannerBackgroundHeight
  );
  if (!hasBackground) return slider;

  const fullWidth = background.secondaryBannerBackgroundWidth <= 0;

  return (
    <div
      className={fullWidth
        ? 'relative left-1/2 flex w-screen max-w-[100vw] -translate-x-1/2 items-center justify-center'
        : 'mx-auto flex items-center justify-center'}
      style={{
        backgroundColor: background.secondaryBannerBackgroundColor || 'transparent',
        width: fullWidth ? undefined : `min(100%, ${background.secondaryBannerBackgroundWidth}px)`,
        minHeight: background.secondaryBannerBackgroundHeight
          ? `${background.secondaryBannerBackgroundHeight}px`
          : undefined,
      }}
    >
      <div className="w-full max-w-[1400px]">{slider}</div>
    </div>
  );
}
