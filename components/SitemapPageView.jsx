'use client';

import Link from 'next/link';
import SitemapProductsSection from '@/components/SitemapProductsSection';
import { HAMODY_BRAND_NAME } from '@/lib/brandLogo';
import { getLocalizedCategoryName } from '@/lib/categoryLocalization';
import { useStorefrontI18n } from '@/lib/useStorefrontI18n';

const COPY = {
  en: {
    title: 'Site map',
    intro: 'Follow the same path as the store: shop, collections, products, cart, then help and policies.',
    collections: 'Collections',
    brands: 'Brands',
    products: 'Products',
    posts: 'Posts',
    jumpTo: 'Jump to',
    shop: 'Shop',
    cart: 'Cart',
    help: 'Help',
    policies: 'Policies',
    about: 'About',
    page: 'page',
    pages: 'pages',
    empty: 'Nothing listed yet.',
    cantFind: "Can't find a page?",
    supportHelp: 'Support can help you find a product, an order, or a policy.',
    contactSupport: 'Contact support',
    helpCenter: 'Help center',
    home: '← Home',
  },
  ar: {
    title: 'خريطة الموقع',
    intro: 'اتبع نفس مسار المتجر: التسوق، المجموعات، المنتجات، السلة، ثم المساعدة والسياسات.',
    collections: 'المجموعات',
    brands: 'العلامات',
    products: 'المنتجات',
    posts: 'المقالات',
    jumpTo: 'انتقل إلى',
    shop: 'تسوق',
    cart: 'السلة',
    help: 'المساعدة',
    policies: 'السياسات',
    about: 'عن المتجر',
    page: 'صفحة',
    pages: 'صفحات',
    empty: 'لا يوجد شيء مدرج بعد.',
    cantFind: 'لم تجد الصفحة؟',
    supportHelp: 'يمكن للدعم مساعدتك في العثور على منتج أو طلب أو سياسة.',
    contactSupport: 'تواصل مع الدعم',
    helpCenter: 'مركز المساعدة',
    home: 'الرئيسية →',
  },
};

const PATH_LABELS = {
  en: {
    '/': 'Home',
    '/shop': 'All Products',
    '/categories': 'Collections',
    '/offers': "Today's Deals",
    '/new-arrivals': 'New Arrivals',
    '/contact-us': 'Contact Us',
    '/cart': 'Shopping Cart',
    '/wishlist': 'My Wishlist',
    '/track-order': 'Track Order',
    '/dashboard/orders': 'My Orders',
    '/sign-in': 'Sign In',
    '/sign-up': 'Sign Up',
    '/dashboard/profile': 'My Profile',
    '/wallet': 'My Wallet',
    '/faq': 'FAQ',
    '/support': 'Support',
    '/help': 'Help Center',
    '/return-request': 'Return request',
    '/terms-and-conditions': 'Terms & Conditions',
    '/terms-of-sale': 'Terms of Sale',
    '/shipping-policy': 'Shipping Policy',
    '/privacy-policy': 'Privacy Policy',
    '/cookie-policy': 'Cookie Policy',
    '/return-policy': 'Return, Refund & Cancellation Policy',
    '/warranty-policy': 'Warranty Policy',
    '/sitemap': 'Sitemap',
    '/about-us': 'About Us',
    '/blogs': 'Blog',
    '/business-information': 'Business Information',
    '/careers': 'Careers',
    '/payment-and-pricing': 'Payment & Pricing',
  },
  ar: {
    '/': 'الرئيسية',
    '/shop': 'كل المنتجات',
    '/categories': 'المجموعات',
    '/offers': 'عروض اليوم',
    '/new-arrivals': 'وصل حديثًا',
    '/contact-us': 'اتصل بنا',
    '/cart': 'سلة التسوق',
    '/wishlist': 'مفضلتي',
    '/track-order': 'تتبع الطلب',
    '/dashboard/orders': 'طلباتي',
    '/sign-in': 'تسجيل الدخول',
    '/sign-up': 'إنشاء حساب',
    '/dashboard/profile': 'ملفي الشخصي',
    '/wallet': 'محفظتي',
    '/faq': 'الأسئلة الشائعة',
    '/support': 'الدعم',
    '/help': 'مركز المساعدة',
    '/return-request': 'طلب إرجاع',
    '/terms-and-conditions': 'الشروط والأحكام',
    '/terms-of-sale': 'شروط البيع',
    '/shipping-policy': 'سياسة الشحن',
    '/privacy-policy': 'سياسة الخصوصية',
    '/cookie-policy': 'سياسة ملفات تعريف الارتباط',
    '/return-policy': 'سياسة الإرجاع والاسترداد والإلغاء',
    '/warranty-policy': 'سياسة الضمان',
    '/sitemap': 'خريطة الموقع',
    '/about-us': 'من نحن',
    '/blogs': 'المدونة',
    '/business-information': 'معلومات الأعمال',
    '/careers': 'الوظائف',
    '/payment-and-pricing': 'الدفع والأسعار',
  },
};

const SECTION_TITLES = {
  en: {
    shop: 'Shop',
    categories: 'Collections',
    brands: 'Brands',
    account: 'Cart & account',
    help: 'Help',
    policies: 'Policies',
    about: 'About',
  },
  ar: {
    shop: 'تسوق',
    categories: 'المجموعات',
    brands: 'العلامات',
    account: 'السلة والحساب',
    help: 'المساعدة',
    policies: 'السياسات',
    about: 'عن المتجر',
  },
};

const EMPTY_MESSAGES = {
  en: {
    categories: 'No active categories yet.',
    brands: 'No brand pages yet.',
  },
  ar: {
    categories: 'لا توجد مجموعات نشطة بعد.',
    brands: 'لا توجد صفحات علامات بعد.',
  },
};

function localizeLink(link, language) {
  if (link?.name || link?.nameAr || link?.slug) {
    return getLocalizedCategoryName({ name: link.name || link.text, nameAr: link.nameAr, slug: link.slug }, language);
  }
  if (language === 'ar' && link?.titleAr) return link.titleAr;
  if (language === 'ar' && link?.nameAr) return link.nameAr;
  return PATH_LABELS[language]?.[link.path] || link.text;
}

function SectionBlock({ section, language, copy }) {
  const links = Array.isArray(section.links) ? section.links : [];
  const title = SECTION_TITLES[language]?.[section.id] || section.title;
  const emptyMessage = EMPTY_MESSAGES[language]?.[section.id] || section.emptyMessage || copy.empty;

  return (
    <section id={`sitemap-${section.id}`} className="scroll-mt-28">
      <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-[#E2E7E8] pb-2">
        <h2 className="text-lg font-semibold tracking-tight text-[#05090D]">{title}</h2>
        {links.length > 0 ? (
          <p className="shrink-0 text-xs text-[#5E6870]">
            {links.length.toLocaleString()} {links.length === 1 ? copy.page : copy.pages}
          </p>
        ) : null}
      </div>

      {links.length === 0 ? (
        <p className="text-sm leading-6 text-[#5E6870]">{emptyMessage}</p>
      ) : (
        <ul className={links.some((link) => Number(link.depth) > 0)
          ? 'space-y-1'
          : 'grid max-w-4xl grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-3'}>
          {links.map((link) => {
            const depth = Number(link.depth) || 0;
            const label = localizeLink(link, language);
            return (
              <li
                key={`${section.id}-${link.path}`}
                className="min-w-0"
                style={depth > 0 ? { paddingInlineStart: `${Math.min(depth, 3) * 1}rem` } : undefined}
              >
                <Link
                  href={link.path || '#'}
                  className="inline-block py-1 text-sm leading-5 text-[#05090D] transition hover:text-[#05090D]"
                  title={link.description || label}
                >
                  {depth > 0 ? <span className="me-1.5 text-[#C8F404]">–</span> : null}
                  {label}
                </Link>
                {link.description ? (
                  <p className="pb-1 text-xs leading-5 text-[#5E6870]">{link.description}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function SitemapPageView({ sections = [], products = {}, stats = {} }) {
  const { language, isArabic } = useStorefrontI18n();
  const copy = isArabic ? COPY.ar : COPY.en;
  const beforeProducts = sections.filter((section) => (
    section.id === 'shop' || section.id === 'categories' || section.id === 'brands'
  ));
  const afterProducts = sections.filter((section) => (
    section.id !== 'shop' && section.id !== 'categories' && section.id !== 'brands'
  ));
  const navLabels = {
    shop: copy.shop,
    categories: copy.collections,
    brands: copy.brands,
    products: copy.products,
    account: copy.cart,
    help: copy.help,
    policies: copy.policies,
    about: copy.about,
  };
  const navItems = [
    ...beforeProducts.map((section) => ({ id: section.id, label: navLabels[section.id] || section.title })),
    { id: 'products', label: copy.products },
    ...afterProducts.map((section) => ({ id: section.id, label: navLabels[section.id] || section.title })),
  ];

  return (
    <div className="min-h-screen bg-white text-[#05090D]" dir={isArabic ? 'rtl' : 'ltr'}>
      <header className="relative overflow-hidden bg-[#05090D] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 20%, rgba(200,244,4,0.22), transparent 42%), radial-gradient(circle at 88% 10%, rgba(255,255,255,0.08), transparent 35%), linear-gradient(135deg, rgba(255,255,255,0.04) 0%, transparent 50%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative mx-auto max-w-[1280px] px-4 py-14 md:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8F404]">
            {HAMODY_BRAND_NAME}
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">
            {copy.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[#C8F404] md:text-lg">
            {copy.intro}
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {[
              { key: 'collections', label: copy.collections, value: stats.categories },
              { key: 'brands', label: copy.brands, value: stats.brands },
              { key: 'products', label: copy.products, value: stats.products },
              { key: 'posts', label: copy.posts, value: stats.blogs },
            ].filter((item) => item.key !== 'posts' || Number(item.value) > 0).map((item) => (
              <div
                key={item.key}
                className="rounded-full border border-[#E2E7E8]/40 bg-white/10 px-4 py-2 text-sm text-[#C8F404] backdrop-blur-sm"
              >
                <span className="font-semibold text-white">{Number(item.value || 0).toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
                <span className="ms-2 text-[#C8F404]">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5E6870]">{copy.jumpTo}</p>
          <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#sitemap-${item.id}`}
                className="shrink-0 rounded-full border border-[#E2E7E8] bg-white px-3 py-1.5 text-sm text-[#05090D] transition hover:border-[#05090D] hover:text-[#05090D] lg:rounded-lg lg:border-transparent lg:bg-transparent lg:px-2 lg:py-1.5 lg:hover:bg-[#F8FAFA]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="space-y-10">
          {beforeProducts.map((section) => (
            <SectionBlock key={section.id} section={section} language={language} copy={copy} />
          ))}

          <SitemapProductsSection
            initialLinks={products.initialLinks}
            total={products.total}
            initialPage={products.page}
            pageSize={products.limit}
            initialHasMore={products.hasMore}
          />

          {afterProducts.map((section) => (
            <SectionBlock key={section.id} section={section} language={language} copy={copy} />
          ))}

          <section className="border-t border-[#E2E7E8] pt-10">
            <h3 className="text-xl font-semibold text-[#05090D]">{copy.cantFind}</h3>
            <p className="mt-2 max-w-xl text-[#5E6870]">
              {copy.supportHelp}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/support"
                className="rounded-lg bg-[#C8F404] px-5 py-2.5 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300]"
              >
                {copy.contactSupport}
              </Link>
              <Link
                href="/help"
                className="rounded-lg border border-[#05090D] bg-transparent px-5 py-2.5 text-sm font-semibold text-[#05090D] transition hover:bg-[#C8F404] hover:text-[#05090D]"
              >
                {copy.helpCenter}
              </Link>
              <Link
                href="/"
                className="rounded-lg px-5 py-2.5 text-sm font-semibold text-[#5E6870] transition hover:text-[#05090D]"
              >
                {copy.home}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
