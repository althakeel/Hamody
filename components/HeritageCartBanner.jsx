import { ShoppingCart } from 'lucide-react'

export default function HeritageCartBanner({ title }) {
  return (
    <div dir="ltr" className="mb-4 flex flex-col gap-2 sm:mb-5 sm:flex-row sm:items-center sm:gap-5">
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <ShoppingCart className="h-6 w-6 shrink-0 text-[#D4A04A] sm:h-7 sm:w-7 lg:h-8 lg:w-8" strokeWidth={1.7} aria-hidden="true" />
        <h1 className="text-[22px] font-bold leading-none tracking-tight text-[#1B2430] sm:whitespace-nowrap sm:text-[28px] lg:text-[32px]">{title}</h1>
      </div>
      <div className="flex min-w-0 flex-1 justify-end">
        <img
          src="/banners/cart-heritage-skyline.png?v=3"
          alt=""
          draggable={false}
          className="h-auto w-full max-w-full select-none object-contain object-right sm:max-h-[88px] lg:max-h-[116px]"
        />
      </div>
    </div>
  )
}
