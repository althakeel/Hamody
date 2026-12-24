import { ShoppingCart } from 'lucide-react'

export default function HeritageCartBanner({ title, dir = 'ltr' }) {
  const artworkSide = dir === 'rtl' ? 'left-0 object-left-top' : 'right-0 object-right-top';

  return (
    <div dir={dir} className="relative mb-4 min-h-[78px] sm:mb-5 sm:min-h-[96px] lg:min-h-[116px]">
      <img
        src="/banners/cart-heritage-skyline.png?v=3"
        alt=""
        draggable={false}
        className={`pointer-events-none absolute top-0 h-[64px] w-auto max-w-[58%] select-none object-contain sm:h-[96px] sm:max-w-[68%] lg:h-[116px] ${artworkSide}`}
      />
      <div className="relative z-10 flex min-h-[78px] items-start gap-2 pt-1 sm:min-h-[96px] sm:gap-3 lg:min-h-[116px]">
        <ShoppingCart className="mt-1 h-6 w-6 shrink-0 text-[#D4A04A] sm:h-7 sm:w-7 lg:h-8 lg:w-8" strokeWidth={1.7} aria-hidden="true" />
        <h1 className="text-[22px] font-bold leading-none tracking-tight text-[#1B2430] sm:whitespace-nowrap sm:text-[28px] lg:text-[32px]">{title}</h1>
      </div>
    </div>
  )
}
