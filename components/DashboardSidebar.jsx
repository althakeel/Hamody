'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useStorefrontI18n } from '@/lib/useStorefrontI18n'

export default function DashboardSidebar() {
  const pathname = usePathname()
  const { isArabic } = useStorefrontI18n()
  const tx = (en, ar) => (isArabic ? ar : en)

  const menuItems = [
    { label: tx('Profile', 'الملف الشخصي'), href: '/dashboard/profile' },
    { label: tx('Orders', 'الطلبات'), href: '/dashboard/orders' },
    { label: tx('Wishlist', 'المفضلة'), href: '/dashboard/wishlist' },
    { label: tx('Browse History', 'سجل التصفح'), href: '/browse-history' },
    { label: tx('Support Tickets', 'تذاكر الدعم'), href: '/dashboard/tickets' },
    { label: tx('Addresses', 'العناوين'), href: '/dashboard/profile#addresses' },
    { label: tx('Account Settings', 'إعدادات الحساب'), href: '/settings' },
    { label: tx('Help & Support', 'المساعدة والدعم'), href: '/help' },
  ]

  const isActive = (href) => {
    if (href.includes('#')) {
      return pathname === href.split('#')[0]
    }
    return pathname === href
  }

  return (
    <>
      {/* Mobile sidebar toggle */}
      <div className="md:hidden -mt-2 mb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-800">{tx('Dashboard', 'لوحة الحساب')}</h2>
          <details className="relative">
            <summary className="list-none cursor-pointer px-3 py-2 rounded-lg border border-slate-200 text-slate-700">
              {tx('Menu', 'القائمة')}
            </summary>
            <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-md p-2 z-10">
              {menuItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block px-3 py-2 rounded-lg font-medium ${
                    isActive(item.href)
                      ? 'bg-[#F8FEE6] text-[#05090D]'
                      : 'text-gray-700 hover:bg-[#F8FAFA]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </details>
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden md:block md:col-span-1 bg-white border border-slate-200 rounded-xl shadow-sm p-4 h-fit">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">{tx('Dashboard', 'لوحة الحساب')}</h2>
        <nav className="flex flex-col gap-1 text-sm">
          {menuItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-2 rounded-lg font-medium ${
                isActive(item.href)
                  ? 'bg-[#F8FEE6] text-[#05090D]'
                  : 'text-gray-700 hover:bg-[#F8FAFA]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 text-xs text-slate-500">
          {tx('Manage your account and preferences.', 'أدر حسابك وتفضيلاتك.')}
        </div>
      </aside>
    </>
  )
}
