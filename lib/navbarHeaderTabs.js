export const MAX_NAVBAR_HEADER_TABS = 20;

export const DEFAULT_NAVBAR_HEADER_TABS = [
  {
    id: 'home',
    label: 'Home',
    labelAr: 'الرئيسية',
    href: '/',
    categoryId: '',
  },
];

const cloneTab = (tab) => ({
  id: String(tab?.id || '').trim(),
  label: String(tab?.label || '').trim(),
  labelAr: String(tab?.labelAr || '').trim(),
  href: String(tab?.href || '').trim(),
  categoryId: String(tab?.categoryId || '').trim(),
});

export function createNavbarHeaderTabId() {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createNavbarHeaderTab(overrides = {}) {
  return {
    id: String(overrides.id || createNavbarHeaderTabId()).trim() || createNavbarHeaderTabId(),
    label: String(overrides.label || '').trim(),
    labelAr: String(overrides.labelAr || '').trim(),
    href: String(overrides.href || '').trim() || '/',
    categoryId: String(overrides.categoryId || '').trim(),
  };
}

export function normalizeNavbarHeaderTabs(value, { useDefaultIfMissing = true } = {}) {
  if (!Array.isArray(value)) {
    return useDefaultIfMissing ? DEFAULT_NAVBAR_HEADER_TABS.map(cloneTab) : [];
  }

  const seen = new Set();
  const tabs = [];

  value.forEach((item, index) => {
    const label = String(item?.label || '').trim();
    const href = String(item?.href || '').trim();
    if (!label || !href) return;

    let id = String(item?.id || '').trim() || `tab-${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);

    tabs.push({
      id,
      label,
      labelAr: String(item?.labelAr || '').trim(),
      href,
      categoryId: String(item?.categoryId || '').trim(),
    });
  });

  return tabs.slice(0, MAX_NAVBAR_HEADER_TABS);
}

export function resolveNavbarHeaderTabs(raw) {
  if (Array.isArray(raw?.headerTabs) || Array.isArray(raw)) {
    return normalizeNavbarHeaderTabs(Array.isArray(raw) ? raw : raw.headerTabs, {
      useDefaultIfMissing: false,
    });
  }
  return DEFAULT_NAVBAR_HEADER_TABS.map(cloneTab);
}

export function getNavbarHeaderTabLabel(tab, language = 'en', category = null) {
  if (language === 'ar') {
    const arabicFromCategory = String(category?.nameAr || '').trim();
    if (arabicFromCategory) return arabicFromCategory;
    const arabic = String(tab?.labelAr || '').trim();
    if (arabic) return arabic;
  }
  const englishFromCategory = String(category?.name || '').trim();
  if (englishFromCategory) return englishFromCategory;
  return String(tab?.label || '').trim();
}

export function isNavbarHeaderTabActive(tab, pathname = '') {
  const href = String(tab?.href || '').trim();
  const path = String(pathname || '');
  if (!href) return false;
  if (href === '/') return path === '/';
  return path === href || path.startsWith(`${href}/`);
}
