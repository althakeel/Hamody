'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  ArrowUp,
  Compass,
  Gift,
  Images,
  LayoutGrid,
  LayoutList,
  LayoutTemplate,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
  Percent,
  Rows3,
  Search,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react'

const pageGroups = [
  {
    title: 'Store pages',
    description: 'Header, footer, product page text, and search titles.',
    items: [
      {
        title: 'Menu',
        description: 'Logo, top bar, category links, and search.',
        href: '/store/menu-management',
        icon: LayoutList,
      },
      {
        title: 'Footer',
        description: 'Footer text, links, contact details, payments, and social icons.',
        href: '/store/customize/footer',
        icon: Rows3,
      },
      {
        title: 'Product page text',
        description: 'Delivery, returns, VAT, and rush-delivery labels.',
        href: '/store/customize/product-page',
        icon: Truck,
      },
      {
        title: 'SEO titles',
        description: 'Meta title, description, and keywords for each page.',
        href: '/store/storefront/seo',
        icon: Search,
      },
      {
        title: "Today's deals",
        description: 'Deals button, offers page title, and the products on /offers.',
        href: '/store/customize/offers',
        icon: Percent,
      },
    ],
  },
  {
    title: 'Buttons and offers',
    description: 'Chat, popup, and the small buttons on the storefront.',
    items: [
      {
        title: 'WhatsApp button',
        description: 'WhatsApp number and which product pages show the chat button.',
        href: '/store/customize/whatsapp-widget',
        icon: MessageCircle,
      },
      {
        title: 'Homepage popup',
        description: 'Welcome offer, discount text, and email box.',
        href: '/store/customize/home-popup',
        icon: Gift,
      },
      {
        title: 'Mobile bottom button',
        description: 'Phone circle button: image or text, link, and color.',
        href: '/store/customize/bottom-button',
        icon: Percent,
      },
      {
        title: 'Scroll to top',
        description: 'Back-to-top button on the storefront.',
        href: '/store/customize/scroll-to-top',
        icon: ArrowUp,
      },
      {
        title: 'Related product ad',
        description: 'One product advertised under the desktop buy box.',
        href: '/store/customize/related-ad',
        icon: Megaphone,
      },
    ],
  },
]

function homeName(english, arabic) {
  const en = String(english || '').trim()
  const ar = String(arabic || '').trim()
  if (ar && en && ar !== en) return `${ar} · ${en}`
  return ar || en
}

function Section({ title, description, items, numbered = false }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-4 sm:px-6">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      <div className={`grid gap-3 p-4 sm:p-5 ${numbered ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {items.map((item, index) => {
          const Icon = item.icon
          return (
            <Link
              key={`${item.href}-${item.title}`}
              href={item.href}
              className="group flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-400"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-semibold text-slate-800">
                {numbered ? index + 1 : <Icon size={18} />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                {item.homeTitle ? (
                  <p className="mt-1 text-sm font-medium text-slate-700" dir="auto">{item.homeTitle}</p>
                ) : null}
                <p className="mt-1 text-sm leading-5 text-slate-500">{item.description}</p>
              </div>
              <ArrowRight size={16} className="mt-1 shrink-0 text-slate-400 group-hover:text-slate-800" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export default function CustomizePage() {
  const [featured, setFeatured] = useState({})
  const [showcase, setShowcase] = useState({})
  const [copy, setCopy] = useState({})
  const [promo, setPromo] = useState({})

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetch('/api/store/featured-products?limit=1').then((res) => res.json()).catch(() => ({})),
      fetch('/api/public/shop-showcase').then((res) => res.json()).catch(() => ({})),
      fetch('/api/store/appearance/sections/public').then((res) => res.json()).catch(() => ({})),
    ]).then(([featuredData, showcaseData, appearanceData]) => {
      if (cancelled) return
      setFeatured(featuredData || {})
      setShowcase(showcaseData?.config || {})
      setCopy(appearanceData?.homeSectionCopy || {})
      setPromo(appearanceData?.homePromoCards || {})
    })
    return () => {
      cancelled = true
    }
  }, [])

  const homepageItems = useMemo(() => {
    const bakhoorTitle = showcase?.oudBannerCopy?.introTitleAr || showcase?.oudBannerCopy?.introTitle || 'تشكيلة مبخرة البخور'
    return [
      {
        title: 'Front banner',
        homeTitle: 'Top of the homepage',
        description: 'The wide banner slider customers see first.',
        href: '/store/preferences?tab=front',
        icon: Images,
      },
      {
        title: 'Top brands',
        homeTitle: 'أفضل الماركات · Top Brands',
        description: 'Brand logos in the row under the front banner.',
        href: '/store/brands',
        icon: Tag,
      },
      {
        title: 'Featured products',
        homeTitle: homeName(featured.sectionTitle || 'Craziest sale of the year!', featured.sectionTitleAr || 'استمتع بتجربة الهواء الطلق'),
        description: 'The product row under Top Brands. Edit the title and choose the products.',
        href: '/store/featured-products',
        icon: Package,
      },
      {
        title: 'Bakhoor banner',
        homeTitle: bakhoorTitle,
        description: 'The banner and story under the featured products row.',
        href: '/store/preferences?tab=brands-banner',
        icon: Images,
      },
      {
        title: 'Best Picks',
        homeTitle: homeName(showcase.brandsBannerProductsTitle || 'Best Picks!', showcase.brandsBannerProductsTitleAr || 'أفضل الاختيارات'),
        description: 'The product row under the bakhoor banner.',
        href: '/store/customize/best-picks',
        icon: Sparkles,
      },
      {
        title: 'Top deals',
        homeTitle: 'Top deals row',
        description: 'Shown on the homepage when this row has products.',
        href: '/store/customize/top-deals',
        icon: Tag,
      },
      {
        title: 'Collections',
        homeTitle: homeName(copy.collectionsTitle || 'Choose Your Adventure', copy.collectionsTitleAr || 'اختر مغامرتك'),
        description: 'Category cards. Names and images come from Categories. Headings are in Homepage text.',
        href: '/store/categories',
        icon: LayoutGrid,
      },
      {
        title: 'Explore more',
        homeTitle: homeName(promo.title || 'Explore More', promo.titleAr || 'استكشف المزيد'),
        description: 'New Arrivals and Special Offers cards, with product, category, and brand merchandising.',
        href: '/store/customize/explore-more',
        icon: LayoutTemplate,
      },
      {
        title: 'Banner 2',
        homeTitle: 'Banner under Explore more',
        description: 'The second banner slider.',
        href: '/store/preferences?tab=banner2',
        icon: Images,
      },
      {
        title: 'Recently viewed',
        homeTitle: homeName(copy.recentTitle || 'Recently Viewed', copy.recentTitleAr || 'شوهد مؤخرًا'),
        description: 'Products the customer looked at recently. Edit the heading in Homepage text.',
        href: '/store/customize/homepage-sections',
        icon: LayoutGrid,
      },
      {
        title: 'Recommended products',
        homeTitle: homeName(copy.recommendedTitle || 'Recommended for You', copy.recommendedTitleAr || 'موصى به لك'),
        description: 'Choose the products in this row. Edit the heading in Homepage text.',
        href: '/store/explore-interests',
        icon: Compass,
      },
      {
        title: 'Homepage text',
        homeTitle: 'Collections, recently viewed, and recommended headings',
        description: 'Edit the English and Arabic headings for those homepage rows.',
        href: '/store/customize/homepage-sections',
        icon: LayoutGrid,
      },
    ]
  }, [copy, featured, promo, showcase])

  return (
    <div lang="en" dir="ltr" className="mx-auto w-full max-w-5xl space-y-5 pb-10">
      <div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Palette size={14} />
          Customize
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Store design</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
          Homepage sections are listed in the same order as the home page. The Arabic name is the title customers see.
        </p>
      </div>
      <Section
        title="Homepage, top to bottom"
        description="Open a row to edit the same section on the homepage."
        items={homepageItems}
        numbered
      />
      {pageGroups.map((group) => (
        <Section
          key={group.title}
          title={group.title}
          description={group.description}
          items={group.items}
        />
      ))}
    </div>
  )
}
