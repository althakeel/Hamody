import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import NavbarMenuSettings from '@/models/NavbarMenuSettings';
import { getAuth } from '@/lib/firebase-admin';
import { deleteCacheKey } from '@/lib/cache';
import { HOMEPAGE_CACHE_KEY } from '@/lib/categorySliderCache';
import { DEFAULT_NAVBAR_BOTTOM_BORDER, normalizeNavbarBottomBorder } from '@/lib/navbarLayoutSettings';
import { DEFAULT_NAVBAR_PHONE, normalizeNavbarPhone } from '@/lib/storeContact';
import { DEFAULT_NAVBAR_LANGUAGE, normalizeNavbarLanguage } from '@/lib/storefrontMarket';
import { DEFAULT_BNPL_TOP_BAR, normalizeBnplTopBar } from '@/lib/bnplTopBar';
import { findSharedNavbarSettings, navbarSaveIsStale, resolveStorefrontOwnerId } from '@/lib/storefrontSettingsOwner';
import { DEFAULT_NAVBAR_HEADER_TABS, normalizeNavbarHeaderTabs } from '@/lib/navbarHeaderTabs';

const DEFAULT_SETTINGS = {
  navMenuEnabled: true,
  navActionsVisibility: {
    store: true,
    orders: true,
    wishlist: true,
    cart: true,
    phone: true,
    language: true,
  },
  navbarPhone: { ...DEFAULT_NAVBAR_PHONE },
  navbarLanguage: { ...DEFAULT_NAVBAR_LANGUAGE },
  navMenuStyle: {
    barBackgroundColor: '#000000',
    categoryBarBackgroundColor: '#000000',
    barTextColor: '#334155',
    barHoverBackgroundColor: '#f1f5f9',
    dropdownBackgroundColor: '#ffffff',
    dropdownTextColor: '#334155',
    dropdownMutedTextColor: '#64748b',
    dropdownBorderColor: '#e2e8f0',
    showcaseFlyoutBackgroundColor: '#ffffff',
    showcaseFlyoutTitleColor: '#0f172a',
    showcaseFlyoutLinkColor: '#1f2937',
    showcaseFlyoutHoverColor: '#f8fafc',
    showcaseFlyoutBorderColor: '#dbe3ee',
    ...DEFAULT_NAVBAR_BOTTOM_BORDER,
  },
  navMenuItems: [],
  navMenuUseParentCategories: false,
  navMenuHoverDropdown: true,
  headerTabs: DEFAULT_NAVBAR_HEADER_TABS.map((tab) => ({ ...tab })),
  bnplTopBar: { ...DEFAULT_BNPL_TOP_BAR },
};

let inMemorySettings = {
  public: { ...DEFAULT_SETTINGS },
  byStore: {},
};

const boolOrDefault = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

const normalizeVisibility = (value) => {
  const input = value && typeof value === 'object' ? value : {};
  return {
    store: boolOrDefault(input.store, true),
    orders: boolOrDefault(input.orders, true),
    wishlist: boolOrDefault(input.wishlist, true),
    cart: boolOrDefault(input.cart, true),
    phone: boolOrDefault(input.phone, true),
    language: boolOrDefault(input.language, true),
  };
};

const normalizeHexColor = (value, fallback) => {
  const candidate = String(value || '').trim();
  if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(candidate)) {
    return candidate;
  }
  return fallback;
};

const normalizeMenuStyle = (value, currentStyle = DEFAULT_SETTINGS.navMenuStyle) => {
  const source = value && typeof value === 'object' ? value : {};
  const explicitCategoryBar = String(source.categoryBarBackgroundColor || '').trim();
  const legacyBar = String(source.barBackgroundColor || '').trim();
  const resolvedCategoryBar = explicitCategoryBar
    || (legacyBar && legacyBar.toLowerCase() !== '#ffffff' ? legacyBar : '#000000');
  return {
    barBackgroundColor: normalizeHexColor(
      resolvedCategoryBar,
      currentStyle.categoryBarBackgroundColor || currentStyle.barBackgroundColor || '#000000',
    ),
    categoryBarBackgroundColor: normalizeHexColor(
      resolvedCategoryBar,
      currentStyle.categoryBarBackgroundColor || currentStyle.barBackgroundColor || '#000000',
    ),
    barTextColor: normalizeHexColor(source.barTextColor, currentStyle.barTextColor),
    barHoverBackgroundColor: normalizeHexColor(source.barHoverBackgroundColor, currentStyle.barHoverBackgroundColor),
    dropdownBackgroundColor: normalizeHexColor(source.dropdownBackgroundColor, currentStyle.dropdownBackgroundColor),
    dropdownTextColor: normalizeHexColor(source.dropdownTextColor, currentStyle.dropdownTextColor),
    dropdownMutedTextColor: normalizeHexColor(source.dropdownMutedTextColor, currentStyle.dropdownMutedTextColor),
    dropdownBorderColor: normalizeHexColor(source.dropdownBorderColor, currentStyle.dropdownBorderColor),
    showcaseFlyoutBackgroundColor: normalizeHexColor(source.showcaseFlyoutBackgroundColor, currentStyle.showcaseFlyoutBackgroundColor),
    showcaseFlyoutTitleColor: normalizeHexColor(source.showcaseFlyoutTitleColor, currentStyle.showcaseFlyoutTitleColor),
    showcaseFlyoutLinkColor: normalizeHexColor(source.showcaseFlyoutLinkColor, currentStyle.showcaseFlyoutLinkColor),
    showcaseFlyoutHoverColor: normalizeHexColor(source.showcaseFlyoutHoverColor, currentStyle.showcaseFlyoutHoverColor),
    showcaseFlyoutBorderColor: normalizeHexColor(source.showcaseFlyoutBorderColor, currentStyle.showcaseFlyoutBorderColor),
    ...normalizeNavbarBottomBorder(source, currentStyle),
  };
};

const normalizeMegaMenu = (megaMenu) => {
  const source = megaMenu && typeof megaMenu === 'object' ? megaMenu : {};
  const numericColumns = Number(source.linkColumns);
  const linkColumns = [1, 2, 3].includes(numericColumns) ? numericColumns : 1;

  const links = Array.isArray(source.links)
    ? source.links
        .map((entry) => ({
          name: String(entry?.name || '').trim(),
          link: String(entry?.link || '').trim(),
          categoryId: String(entry?.categoryId || '').trim(),
          slug: String(entry?.slug || '').trim(),
          children: Array.isArray(entry?.children)
            ? entry.children
                .map((child) => ({
                  name: String(child?.name || '').trim(),
                  link: String(child?.link || '').trim(),
                  categoryId: String(child?.categoryId || '').trim(),
                  slug: String(child?.slug || '').trim(),
                }))
                .filter((child) => child.name || child.link)
            : [],
        }))
        .filter((entry) => entry.name || entry.link)
    : [];

  const images = Array.isArray(source.images)
    ? source.images
        .map((entry) => ({
          url: String(entry?.url || '').trim(),
          label: String(entry?.label || '').trim(),
          link: String(entry?.link || '').trim(),
        }))
        .filter((entry) => entry.url)
    : [];

  return {
    linkColumns,
    manualLinks: Boolean(source.manualLinks),
    links,
    images,
  };
};

const normalizeMenuItems = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => {
      const name = String(item?.name || '').trim();
      const link = String(item?.link || '').trim() || '#';
      const icon = String(item?.icon || '').trim();
      const categoryId = String(item?.categoryId || '').trim();
      const hasDropdown = Boolean(item?.hasDropdown);
      const megaMenu = normalizeMegaMenu(item?.megaMenu);

      return {
        name,
        link,
        icon,
        hasDropdown,
        categoryId,
        megaMenu,
      };
    })
    .filter((item) => item.name);
};

const mapLegacyItems = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      name: String(item?.label || '').trim(),
      link: String(item?.url || '').trim() || '#',
      icon: '',
      hasDropdown: false,
      categoryId: String(item?.categoryId || '').trim(),
      megaMenu: { linkColumns: 1, links: [], images: [] },
    }))
    .filter((item) => item.name);
};

const mergeWithDefaults = (raw) => {
  // Respect an explicitly saved empty menu. Only fall back to legacy `items`
  // when `navMenuItems` was never stored on the document.
  const hasExplicitNavMenuItems = Array.isArray(raw?.navMenuItems);
  const navMenuItems = hasExplicitNavMenuItems
    ? normalizeMenuItems(raw.navMenuItems)
    : mapLegacyItems(raw?.items);

  return {
    navMenuEnabled: boolOrDefault(raw?.navMenuEnabled, boolOrDefault(raw?.enabled, DEFAULT_SETTINGS.navMenuEnabled)),
    navMenuUseParentCategories: boolOrDefault(raw?.navMenuUseParentCategories, DEFAULT_SETTINGS.navMenuUseParentCategories),
    navMenuHoverDropdown: boolOrDefault(raw?.navMenuHoverDropdown, DEFAULT_SETTINGS.navMenuHoverDropdown),
    bnplTopBar: normalizeBnplTopBar(raw?.bnplTopBar, DEFAULT_SETTINGS.bnplTopBar),
    navActionsVisibility: normalizeVisibility(raw?.navActionsVisibility),
    navbarPhone: normalizeNavbarPhone(raw?.navbarPhone),
    navbarLanguage: normalizeNavbarLanguage(raw?.navbarLanguage),
    navMenuStyle: normalizeMenuStyle(raw?.navMenuStyle, DEFAULT_SETTINGS.navMenuStyle),
    navMenuItems,
    headerTabs: Array.isArray(raw?.headerTabs)
      ? normalizeNavbarHeaderTabs(raw.headerTabs, { useDefaultIfMissing: false })
      : DEFAULT_SETTINGS.headerTabs.map((tab) => ({ ...tab })),
  };
};

const parseAuthHeader = (request) => {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
};

const getUserIdFromRequest = async (request) => {
  const token = parseAuthHeader(request);
  if (!token) return null;
  const decoded = await getAuth().verifyIdToken(token);
  return decoded?.uid || null;
};

export async function GET(request) {
  try {
    const userId = await getUserIdFromRequest(request).catch(() => null);
    await dbConnect();

    const ownerId = await resolveStorefrontOwnerId(userId || '');
    const doc = await findSharedNavbarSettings(ownerId);
    const merged = mergeWithDefaults(doc || inMemorySettings.public);
    const cacheControl = 'no-store';
    return NextResponse.json(
      { ...merged, updatedAt: doc?.updatedAt || null },
      { status: 200, headers: { 'Cache-Control': cacheControl } },
    );
  } catch (error) {
    console.error('[API /store/settings GET] fallback to in-memory:', error?.message || error);

    try {
      const userId = await getUserIdFromRequest(request).catch(() => null);
      if (userId && inMemorySettings.byStore[userId]) {
        return NextResponse.json(inMemorySettings.byStore[userId], { status: 200, headers: { 'Cache-Control': 'no-store' } });
      }
      return NextResponse.json(inMemorySettings.public, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return NextResponse.json(DEFAULT_SETTINGS, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }
  }
}

export async function PUT(request) {
  let parsedBody = {};
  try {
    parsedBody = await request.json();
  } catch {
    parsedBody = {};
  }

  try {
    const actorId = await getUserIdFromRequest(request);
    if (!actorId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const incoming = parsedBody && typeof parsedBody === 'object' ? parsedBody : {};

    await dbConnect();
    const userId = await resolveStorefrontOwnerId(actorId);
    const existing = await findSharedNavbarSettings(userId);
    if (navbarSaveIsStale(existing, incoming.settingsUpdatedAt)) {
      return NextResponse.json(
        { error: 'These settings were just saved. Reload the page, then save again.' },
        { status: 409 },
      );
    }
    const current = mergeWithDefaults(existing || {});

    const next = {
      navMenuEnabled: incoming.navMenuEnabled == null ? current.navMenuEnabled : boolOrDefault(incoming.navMenuEnabled, current.navMenuEnabled),
      navMenuUseParentCategories: incoming.navMenuUseParentCategories == null
        ? current.navMenuUseParentCategories
        : boolOrDefault(incoming.navMenuUseParentCategories, current.navMenuUseParentCategories),
      navMenuHoverDropdown: incoming.navMenuHoverDropdown == null
        ? current.navMenuHoverDropdown
        : boolOrDefault(incoming.navMenuHoverDropdown, current.navMenuHoverDropdown),
      bnplTopBar: incoming.bnplTopBar == null
        ? current.bnplTopBar
        : normalizeBnplTopBar({
            ...current.bnplTopBar,
            ...incoming.bnplTopBar,
          }, current.bnplTopBar),
      navActionsVisibility: incoming.navActionsVisibility == null
        ? current.navActionsVisibility
        : {
            ...current.navActionsVisibility,
            ...normalizeVisibility(incoming.navActionsVisibility),
          },
      navbarPhone: incoming.navbarPhone == null
        ? current.navbarPhone
        : normalizeNavbarPhone({
            ...current.navbarPhone,
            ...incoming.navbarPhone,
          }),
      navbarLanguage: incoming.navbarLanguage == null
        ? current.navbarLanguage
        : normalizeNavbarLanguage({
            ...current.navbarLanguage,
            ...incoming.navbarLanguage,
          }),
      navMenuStyle: incoming.navMenuStyle == null
        ? current.navMenuStyle
        : normalizeMenuStyle(incoming.navMenuStyle, current.navMenuStyle),
      navMenuItems: incoming.navMenuItems == null ? current.navMenuItems : normalizeMenuItems(incoming.navMenuItems),
      headerTabs: incoming.headerTabs == null
        ? current.headerTabs
        : normalizeNavbarHeaderTabs(incoming.headerTabs, { useDefaultIfMissing: false }),
    };

    const legacyItems = next.navMenuItems.map((item) => ({
      label: item.name,
      url: item.link || '#',
      categoryId: item.categoryId || '',
    }));

    const carrySavedLook = existing && String(existing.storeId || '') !== String(userId)
      ? {
          logoUrl: existing.logoUrl || '',
          logoWidth: existing.logoWidth,
          logoHeight: existing.logoHeight,
          backgroundColor: existing.backgroundColor || '',
          footerLogoSameAsNavbar: existing.footerLogoSameAsNavbar,
          footerLogoUrl: existing.footerLogoUrl || '',
          footerLogoWidth: existing.footerLogoWidth,
          footerLogoHeight: existing.footerLogoHeight,
        }
      : {};

    const savedSettings = await NavbarMenuSettings.findOneAndUpdate(
      { storeId: userId },
      {
        $set: {
          storeId: userId,
          ...carrySavedLook,
          navMenuEnabled: next.navMenuEnabled,
          navMenuUseParentCategories: next.navMenuUseParentCategories,
          navMenuHoverDropdown: next.navMenuHoverDropdown,
          bnplTopBar: next.bnplTopBar,
          navActionsVisibility: next.navActionsVisibility,
          navbarPhone: next.navbarPhone,
          navbarLanguage: next.navbarLanguage,
          navMenuStyle: next.navMenuStyle,
          navMenuItems: next.navMenuItems,
          headerTabs: next.headerTabs,
          enabled: next.navMenuEnabled,
          items: legacyItems,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    inMemorySettings = {
      ...inMemorySettings,
      public: next,
      byStore: {
        ...inMemorySettings.byStore,
        [userId]: next,
      },
    };

    deleteCacheKey(HOMEPAGE_CACHE_KEY);

    return NextResponse.json({ success: true, ...next, updatedAt: savedSettings?.updatedAt || new Date() }, { status: 200 });
  } catch (error) {
    console.error('[API /store/settings PUT] db unavailable, saving in memory:', error?.message || error);

    try {
      const userId = await getUserIdFromRequest(request);
      if (!userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const incoming = parsedBody && typeof parsedBody === 'object' ? parsedBody : {};
      const current = inMemorySettings.byStore[userId] || inMemorySettings.public || DEFAULT_SETTINGS;

      const next = {
        navMenuEnabled: incoming.navMenuEnabled == null ? current.navMenuEnabled : boolOrDefault(incoming.navMenuEnabled, current.navMenuEnabled),
        navMenuUseParentCategories: incoming.navMenuUseParentCategories == null
          ? current.navMenuUseParentCategories
          : boolOrDefault(incoming.navMenuUseParentCategories, current.navMenuUseParentCategories),
        navMenuHoverDropdown: incoming.navMenuHoverDropdown == null
          ? current.navMenuHoverDropdown
          : boolOrDefault(incoming.navMenuHoverDropdown, current.navMenuHoverDropdown),
        bnplTopBar: incoming.bnplTopBar == null
          ? normalizeBnplTopBar(current.bnplTopBar)
          : normalizeBnplTopBar({
              ...normalizeBnplTopBar(current.bnplTopBar),
              ...incoming.bnplTopBar,
            }),
        navActionsVisibility: incoming.navActionsVisibility == null
          ? normalizeVisibility(current.navActionsVisibility)
          : {
              ...normalizeVisibility(current.navActionsVisibility),
              ...normalizeVisibility(incoming.navActionsVisibility),
            },
        navbarPhone: incoming.navbarPhone == null
          ? normalizeNavbarPhone(current.navbarPhone)
          : normalizeNavbarPhone({
              ...current.navbarPhone,
              ...incoming.navbarPhone,
            }),
        navbarLanguage: incoming.navbarLanguage == null
          ? normalizeNavbarLanguage(current.navbarLanguage)
          : normalizeNavbarLanguage({
              ...current.navbarLanguage,
              ...incoming.navbarLanguage,
            }),
        navMenuStyle: incoming.navMenuStyle == null
          ? normalizeMenuStyle(current.navMenuStyle, DEFAULT_SETTINGS.navMenuStyle)
          : normalizeMenuStyle(incoming.navMenuStyle, normalizeMenuStyle(current.navMenuStyle, DEFAULT_SETTINGS.navMenuStyle)),
        navMenuItems: incoming.navMenuItems == null ? normalizeMenuItems(current.navMenuItems) : normalizeMenuItems(incoming.navMenuItems),
        headerTabs: incoming.headerTabs == null
          ? normalizeNavbarHeaderTabs(current.headerTabs, { useDefaultIfMissing: true })
          : normalizeNavbarHeaderTabs(incoming.headerTabs, { useDefaultIfMissing: false }),
      };

      inMemorySettings = {
        ...inMemorySettings,
        public: next,
        byStore: {
          ...inMemorySettings.byStore,
          [userId]: next,
        },
      };

      return NextResponse.json({ success: true, ...next, source: 'memory' }, { status: 200 });
    } catch (innerError) {
      return NextResponse.json({ error: innerError?.message || 'Failed to update settings' }, { status: 500 });
    }
  }
}
