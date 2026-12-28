"use client";

import { Search, Menu, X, HeartIcon, StarIcon, ArrowLeft, LogOut, User, MapPin, Package, ChevronDown, Grid3x3, Heart, Shield, History, Flame, Sparkles, Camera, Phone, Facebook, Instagram } from "lucide-react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { useDispatch, useSelector } from "react-redux";
import { auth, waitForAuthReady } from '../lib/firebase';
import { AUTH_SYNC_KEY } from '@/lib/authClient';
import { getAuth } from "firebase/auth";
import Image from 'next/image';
import SafeNextImage from '@/components/SafeNextImage';
import axios from "axios";
import toast from "react-hot-toast";
import WalletIcon from '@/assets/icons/wallet.png';
import { isStorefrontWalletEnabled } from '@/lib/storefrontWallet';
import OutdoorCampingMenu from './OutdoorCampingMenu';
import { subscribeStorefrontMenuUpdated } from '@/lib/storefrontMenuSync';
import StorefrontLanguageMarketSwitch from './StorefrontLanguageMarketSwitch';

const SignInModal = dynamic(() => import('./SignInModal'), { ssr: false });
const AddressModal = dynamic(() => import('./AddressModal'), { ssr: false });
const ImageSearchModal = dynamic(() => import('./ImageSearchModal'), { ssr: false });
import { clearCart, fetchCart, uploadCart } from '@/lib/features/cart/cartSlice';
import usePruneMissingCartItems from '@/lib/usePruneMissingCartItems';
import { fetchAddress, clearAddresses } from '@/lib/features/address/addressSlice';
import {
  STOREFRONT_LANGUAGE_EVENT,
  STOREFRONT_LANGUAGE_KEY,
  getContentDirection,
  readPersistedStorefrontLanguage,
} from '@/lib/storefrontLanguage';
import { translateStaticText, useStorefrontI18n } from '@/lib/useStorefrontI18n';
import { cleanDisplayText } from '@/lib/displayText';
import { normalizeStorefrontCategoryHref, toBrandCategoryHref } from '@/lib/categorySlug';
import { recordStorefrontSearch } from '@/lib/recordStorefrontSearch';
import {
  DEFAULT_OFFERS_NAV_LABEL,
  DEFAULT_OFFERS_NAV_LABEL_AR,
  DEFAULT_OFFERS_NAV_STYLE,
  expandOffersNavShortcodes,
  getOffersNavButtonAppearance,
  normalizeNavGifUrl,
  normalizeOffersNavStyle,
  splitOffersNavLabel,
} from '@/lib/offersPageSettings';
import OffersNavLabel from '@/components/OffersNavLabel';
import {
  getCategoryDisplayName as getNavCategoryDisplayName,
  getCategoryRecordId,
  filterParentCategories,
  getDirectChildCategories,
  buildCategoryShopLink,
  resolveStoreNavMenuItems,
} from '@/lib/categoryNavigation';
import { getProductThumbnailUrl } from '@/lib/productMedia';
import { cardImageSrc } from '@/lib/cardImage';
import NewProductTagBadge from '@/components/NewProductTagBadge';
import { getProductPath } from '@/lib/productUrl';
import { secureSignOut } from '@/lib/authClient';
import { showStorefrontActionToast } from '@/lib/storefrontActionToast';
import { DEFAULT_NAVBAR_LAYOUT, applyUnifiedNavbarText, getNavbarCategoriesButtonAppearance, getNavbarCategoriesButtonLabel, getNavbarSearchAppearance, getUnifiedNavbarFontId, getUnifiedNavbarTextCss, isNavbarItemVisible, normalizeNavbarItemOrder, normalizeNavbarLayout, visibleNavbarExtraButtons } from '@/lib/navbarLayoutSettings';
import {
  DEFAULT_NAVBAR_PHONE,
  resolveNavbarPhone,
} from '@/lib/storeContact';
import { DEFAULT_NAVBAR_LANGUAGE, normalizeNavbarLanguage } from '@/lib/storefrontMarket';
import { readableUploadUrl } from '@/lib/readableUploadUrl';
import {
  DEFAULT_NAVBAR_HEADER_TABS,
  getNavbarHeaderTabLabel,
  isNavbarHeaderTabActive,
  normalizeNavbarHeaderTabs,
  resolveNavbarHeaderTabs,
} from '@/lib/navbarHeaderTabs';
import { buildNavbarHeaderMegaMenu } from '@/lib/navbarHeaderMegaMenu';
import NavbarHeaderMegaMenu from '@/components/NavbarHeaderMegaMenu';

const NAVBAR_SELECTED_ADDRESS_KEY = 'navbarSelectedAddressId';
const NAVBAR_APPEARANCE_CACHE_KEY = 'navbarAppearanceCache';

const STOREFRONT_BRAND_NAME = 'Hamody';
/** Empty colors until API/cache. Logo falls back to the Hamody mark. */
const EMPTY_NAVBAR_APPEARANCE = {
  logoUrl: '',
  logoWidth: 120,
  logoHeight: 40,
  backgroundColor: '',
  ...DEFAULT_NAVBAR_LAYOUT,
};
const getNavbarContainerStyle = (maxWidth = 1400) => ({
  width: '100%',
  maxWidth: Math.min(1400, Number(maxWidth) || 1400),
});
const NAVBAR_CONTAINER_CLASS = 'mx-auto w-full px-4 sm:px-6';
const DESKTOP_HEADER_CONTAINER_CLASS = 'mx-auto w-full max-w-[1780px] px-4 sm:px-6 lg:px-8 xl:px-16';

const HEADER_LOGO_PATH = '/logo/hamody-lockup.png';
const DEFAULT_HEADER_LOGO_PATHS = new Set([
  '/logo/hamody-lockup.png',
  '/logo/hamody-header.png',
  '/logo/hamody-lockup-light.png',
  HEADER_LOGO_PATH,
]);
const resolveNavbarLogoSrc = (logoUrl) => {
  const src = readableUploadUrl(logoUrl);
  const path = src.split('?')[0];
  if (!src || DEFAULT_HEADER_LOGO_PATHS.has(path)) return HEADER_LOGO_PATH;
  return src;
};

function NavbarArchCorners() {
  const step = 14
  const lattice = []
  for (let y = 0; y <= 98; y += step) {
    lattice.push(<line key={`h-${y}`} x1={0} y1={y} x2={98} y2={y} />)
  }
  for (let x = 0; x <= 98; x += step) {
    lattice.push(<line key={`v-${x}`} x1={x} y1={0} x2={x} y2={98} />)
    for (let y = 0; y < 98; y += step) {
      lattice.push(
        <rect key={`r-${x}-${y}`} x={x + 3.4} y={y + 3.4} width={step - 6.8} height={step - 6.8} />
      )
    }
  }
  const cornerClass = 'pointer-events-none absolute bottom-0 hidden h-[clamp(4rem,6vw,5rem)] w-auto text-[#F0C56A] xl:block'
  const mark = (
    <g fill="none" stroke="currentColor" strokeWidth="1.05">
      {lattice}
    </g>
  )
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 98 98" className={`${cornerClass} left-0`}>{mark}</svg>
      <svg aria-hidden="true" viewBox="0 0 98 98" className={`${cornerClass} right-0 -scale-x-100`}>{mark}</svg>
    </>
  )
}

function NavbarCartIcon({ size = 24, color, className = '' }) {
  const dimension = typeof size === 'number' ? `${size}px` : size;
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`.trim()}
      style={{
        width: dimension,
        height: dimension,
        backgroundColor: color || 'currentColor',
        WebkitMask: 'url(/icons/navbar-cart.png) center / contain no-repeat',
        mask: 'url(/icons/navbar-cart.png) center / contain no-repeat',
      }}
    />
  );
}

const normalizeNavbarAppearance = (appearance = {}) => {
  try {
    return {
      logoUrl: String(appearance.logoUrl || '').trim(),
      logoWidth: Number(appearance.logoWidth) > 0 ? Number(appearance.logoWidth) : 120,
      logoHeight: Number(appearance.logoHeight) > 0 ? Number(appearance.logoHeight) : 40,
      backgroundColor: String(appearance.backgroundColor || '').trim(),
      footerLogoSameAsNavbar: appearance.footerLogoSameAsNavbar !== false,
      footerLogoUrl: String(appearance.footerLogoUrl || '').trim(),
      footerLogoWidth: Number(appearance.footerLogoWidth) > 0 ? Number(appearance.footerLogoWidth) : 160,
      footerLogoHeight: Number(appearance.footerLogoHeight) > 0 ? Number(appearance.footerLogoHeight) : 40,
      resolvedFooterLogoUrl: String(appearance.resolvedFooterLogoUrl || '').trim(),
      ...normalizeNavbarLayout(appearance),
      layoutUpdatedAt: String(appearance.layoutUpdatedAt || appearance.updatedAt || ''),
    };
  } catch (error) {
    console.error('[Navbar] Failed to normalize appearance:', error);
    return {
      ...EMPTY_NAVBAR_APPEARANCE,
      logoUrl: String(appearance?.logoUrl || '').trim(),
      backgroundColor: String(appearance?.backgroundColor || '').trim(),
    };
  }
};

const appearanceTime = (appearance = {}) => {
  const parsed = Date.parse(appearance?.layoutUpdatedAt || '');
  return Number.isFinite(parsed) ? parsed : 0;
};

const readCachedNavbarAppearance = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(NAVBAR_APPEARANCE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return normalizeNavbarAppearance(parsed);
      }
    }
  } catch {
    // Ignore storage read failures.
  }
  return null;
};

const isCachedAppearanceReady = (appearance) => {
  if (!appearance) return false;
  return Boolean(
    String(appearance.logoUrl || '').trim()
    || String(appearance.backgroundColor || '').trim()
    || appearanceTime(appearance) > 0,
  );
};

const getContrastColor = (hexColor) => {
  const hex = String(hexColor || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#ffffff';
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.65 ? '#111827' : '#ffffff';
};

const getCategoryId = (category) => getCategoryRecordId(category);

const getCategoryDisplayName = (category, language = 'en') => getNavCategoryDisplayName(category, language);

const Navbar = () => {
  const dispatch = useDispatch();

  // State for categories
  const [categories, setCategories] = useState([]);
  // State for animated search placeholder
  const [searchPlaceholder, setSearchPlaceholder] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [productIndex, setProductIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [categoriesDropdownOpen, setCategoriesDropdownOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const categoryTimer = useRef(null);
  const categoriesTriggerRef = useRef(null);
  const categoriesDropdownPanelRef = useRef(null);
  const userDropdownRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [mobileLanguageOpen, setMobileLanguageOpen] = useState(false);
  const [mobileExpandedCategoryId, setMobileExpandedCategoryId] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [imageSearchFile, setImageSearchFile] = useState(null);
  const [wishlistCount, setWishlistCount] = useState(0);
  const addressList = useSelector((state) => state.address?.list || []);
  const cartItems = useSelector((state) => state.cart.cartItems || {});
  usePruneMissingCartItems();
  const cartCount = useMemo(() => {
    return Object.values(cartItems || {}).reduce((acc, entry) => {
      const qty = typeof entry === 'number' ? entry : entry?.quantity || 0;
      return acc + (Number.isFinite(qty) ? qty : 0);
    }, 0);
  }, [cartItems]);
  const [navActionsVisibility, setNavActionsVisibility] = useState({
    store: true,
    orders: true,
    wishlist: true,
    cart: true,
    phone: true,
    language: true,
  });
  const [navbarPhone, setNavbarPhone] = useState(DEFAULT_NAVBAR_PHONE);
  const [navbarLanguage, setNavbarLanguage] = useState(DEFAULT_NAVBAR_LANGUAGE);
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInMode, setSignInMode] = useState('login');
  const [firebaseUser, setFirebaseUser] = useState(undefined);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signOutAllDevices, setSignOutAllDevices] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [walletCoins, setWalletCoins] = useState(0);
  const storefrontWalletEnabled = isStorefrontWalletEnabled();
  const [searchFocused, setSearchFocused] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [headerSocialLinks, setHeaderSocialLinks] = useState([]);
  const [searchSuggestionResults, setSearchSuggestionResults] = useState([]);
  const [searchSuggestionTotal, setSearchSuggestionTotal] = useState(0);
  const [searchSuggestionsLoading, setSearchSuggestionsLoading] = useState(false);
  const searchDebounceRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const desktopSearchInputRef = useRef(null);
  const SEARCH_SUGGESTIONS_PREVIEW = 3;
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const { language: initialStorefrontLanguage } = useStorefrontI18n();
  const [storefrontLanguage, setStorefrontLanguage] = useState(initialStorefrontLanguage);
  // Skeleton until cache/API provides logo + background (no static logo/bg flash).
  const [navbarAppearance, setNavbarAppearance] = useState(EMPTY_NAVBAR_APPEARANCE);
  const [navbarAppearanceLoading, setNavbarAppearanceLoading] = useState(false);
  const [headerTabs, setHeaderTabs] = useState(() => DEFAULT_NAVBAR_HEADER_TABS.map((tab) => ({ ...tab })));
  const [navMenuItems, setNavMenuItems] = useState([]);
  const [navMenuEnabled, setNavMenuEnabled] = useState(true);
  const [navMenuUseParentCategories, setNavMenuUseParentCategories] = useState(false);
  const [openHeaderTabId, setOpenHeaderTabId] = useState('');
  const headerTabMenuTimer = useRef(null);
  const [dealsNavLabels, setDealsNavLabels] = useState({
    en: DEFAULT_OFFERS_NAV_LABEL,
    ar: DEFAULT_OFFERS_NAV_LABEL_AR,
  });
  const [dealsNavStyle, setDealsNavStyle] = useState(DEFAULT_OFFERS_NAV_STYLE);
  const [dealsNavGifUrl, setDealsNavGifUrl] = useState('');
  const t = (key, replacements = {}) => translateStaticText(key, storefrontLanguage, replacements);
  const dealsNavLabel = expandOffersNavShortcodes(
    storefrontLanguage === 'ar' ? dealsNavLabels.ar : dealsNavLabels.en
  );
  const dealsNavParts = splitOffersNavLabel(dealsNavLabel);

  const getShortName = (value) => {
    const name = (value || '').trim();
    if (!name) return '';
    return name.length > 6 ? `${name.slice(0, 6)}..` : name;
  };

  const getUserGreetingName = (user) => {
    const raw = String(user?.displayName || user?.email?.split('@')[0] || '').trim();
    if (!raw) return 'there';
    return raw.length > 16 ? `${raw.slice(0, 16)}…` : raw;
  };

  const formatWalletAmount = (amount) => {
    const value = Number(amount || 0);
    if (!Number.isFinite(value)) return '0';
    return Math.round(value).toLocaleString(undefined, { maximumFractionDigits: 0 });
  };

  const renderWalletAmount = ({ size = 16, amountClassName = '', showAmount = true, tone = 'light' }) => {
    const amountLabel = formatWalletAmount(walletCoins);
    const textClass = tone === 'light' ? 'text-white/85' : 'text-gray-600';

    return (
      <span className={`inline-flex min-w-0 items-center gap-1.5 ${textClass}`}>
        <Image
          src={WalletIcon}
          alt=""
          width={size}
          height={size}
          className="shrink-0 object-contain"
          aria-hidden="true"
        />
        {showAmount ? (
          <span className={`truncate ${amountClassName}`.trim()}>{amountLabel}</span>
        ) : null}
      </span>
    );
  };

  const renderAccountMenuTrigger = ({ signedIn, onClick, tone = 'light', variant = 'full', className = '', compactIcon = false, withCaption = false }) => {
    const isLightTone = tone === 'light';
    const iconOnlyClass = isLightTone
      ? 'text-white hover:bg-white/12'
      : 'text-gray-800 hover:bg-gray-100';

    const accountIcon = (
      <User size={22} strokeWidth={1.85} aria-hidden="true" />
    );

    if (variant === 'labeled') {
      return (
        <button
          type="button"
          onClick={onClick}
          className={`inline-flex items-center gap-1.5 text-[15px] font-medium transition hover:opacity-80 ${isLightTone ? 'text-white' : 'text-[#05090D]'} ${className}`.trim()}
          aria-label={signedIn ? t('navbar.account') : t('navbar.signInRegister')}
        >
          <User size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t('navbar.accountShort')}</span>
        </button>
      );
    }

    if (variant === 'icon') {
      const iconButtonSizeClass = withCaption ? 'h-6 w-6' : compactIcon ? 'h-9 w-9' : 'h-9 w-9';
      const iconUserSize = 22;
      const button = (
        <button
          type="button"
          onClick={onClick}
          className={withCaption
            ? `inline-flex w-9 shrink-0 flex-col items-center justify-center gap-1 px-1 py-1 text-[12px] font-medium leading-none transition xl:w-[4.5rem] ${isLightTone ? 'text-white hover:text-white/80' : 'text-slate-800 hover:text-black'} ${className}`.trim()
            : `inline-flex ${iconButtonSizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full transition ${iconOnlyClass} ${className}`.trim()}
          aria-label={signedIn ? t('navbar.account') : t('navbar.signInRegister')}
        >
          {signedIn && firebaseUser?.photoURL ? (
            <img
              src={firebaseUser.photoURL}
              alt=""
              width={22}
              height={22}
              referrerPolicy="no-referrer"
              className="h-[22px] w-[22px] rounded-full object-cover"
            />
          ) : (
            <User size={iconUserSize} strokeWidth={1.75} aria-hidden="true" />
          )}
          {withCaption ? <span className="hidden whitespace-nowrap xl:inline">{t('navbar.profile')}</span> : null}
        </button>
      );
      return button;
    }

    const shellClass = isLightTone
      ? 'text-white hover:opacity-90'
      : 'text-gray-900 hover:opacity-90';

    const topLine = signedIn
      ? getUserGreetingName(firebaseUser)
      : t('navbar.signInRegister');

    const bottomLine = storefrontWalletEnabled && signedIn && walletCoins > 0
      ? renderWalletAmount({ size: 16, amountClassName: 'text-[11px] font-normal leading-none', tone: isLightTone ? 'light' : 'dark' })
      : t('navbar.accountAndLists');

    return (
      <button
        type="button"
        onClick={onClick}
        className={`group inline-flex max-w-[148px] items-center gap-2 rounded-md px-1 py-1 text-left transition xl:max-w-[168px] xl:gap-2.5 ${shellClass} ${className}`.trim()}
        aria-label={signedIn ? (storefrontWalletEnabled && walletCoins > 0 ? `Wallet balance ${formatWalletAmount(walletCoins)}` : (navActionsVisibility.orders ? t('navbar.ordersAndAccount') : t('navbar.account'))) : t('navbar.signInRegister')}
        aria-haspopup="true"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center">
          {accountIcon}
        </span>
        <span className="flex min-w-0 flex-col leading-[1.15]">
          <span
            className={`truncate font-bold leading-none ${navbarAppearance.unifyNavbarText ? '' : 'text-[13px] xl:text-[14px]'} ${isLightTone ? 'text-white' : 'text-gray-900'}`}
            data-font={getUnifiedNavbarFontId(navbarAppearance) || undefined}
            style={getUnifiedNavbarTextCss(navbarAppearance) || undefined}
          >
            {topLine}
          </span>
          <span className={`mt-1 truncate text-[11px] font-normal leading-none ${isLightTone ? 'text-white/85' : 'text-gray-600'}`}>
            {bottomLine}
          </span>
        </span>
      </button>
    );
  };

  const renderTodaysDealsButton = ({ variant = 'desktop', className = '' }) => {
    const isDesktop = variant === 'desktop';
    const useLightText = isDesktop || mobileNavbarUsesBrandColor;
    const appearance = getOffersNavButtonAppearance(
      applyUnifiedNavbarText(dealsNavStyle, navbarAppearance),
      isDesktop ? 'desktop' : 'mobile',
    );
    const shineClass = appearance.useShine
      ? `navbar-deals-text-shine ${useLightText ? '' : 'navbar-deals-text-shine-dark'}`
      : '';

    return (
      <Link
        href="/offers"
        aria-label={dealsNavLabel}
        className={`navbar-deals-btn shrink-0 font-extrabold tracking-[0.04em] transition hover:opacity-90 ${appearance.animationClass || ''} ${
          isDesktop
            ? 'hidden shrink-0 items-center leading-none xl:inline-flex'
            : `inline-flex flex-col items-center justify-center leading-[1.05] ${
                appearance.hasChrome ? 'max-w-[140px]' : 'h-8 max-w-[54px]'
              }`
        } ${className}`.trim()}
        data-font={appearance.fontId || 'inherit'}
        style={appearance.style}
      >
        <span
          className="flex items-center leading-[1.05]"
          style={{
            ...(appearance.textColor && !appearance.useShine
              ? { color: appearance.textColor }
              : {}),
          }}
        >
          <OffersNavLabel
            label={dealsNavLabel}
            gifUrl={dealsNavGifUrl}
            shineClass={shineClass}
            gifSize={isDesktop ? 18 : 14}
            stacked={!isDesktop}
            top={dealsNavParts.top}
            bottom={dealsNavParts.bottom}
          />
        </span>
      </Link>
    );
  };

  const [isClient, setIsClient] = useState(false);
  useEffect(() => { setIsClient(true); }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/store/appearance/sections/public', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const links = Array.isArray(data?.footer?.socialLinks) ? data.footer.socialLinks : [];
        setHeaderSocialLinks(
          links
            .filter((item) => item?.enabled !== false && item?.url && (item.id === 'facebook' || item.id === 'instagram' || item.id === 'tiktok'))
            .map((item) => ({ id: item.id, url: item.url })),
        );
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!desktopSearchOpen) return undefined;
    const timer = window.setTimeout(() => desktopSearchInputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [desktopSearchOpen]);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isHomePage = pathname === '/';

  const desktopNavbarBackgroundColor = '#FFFFFF';
  const mobileNavbarBackgroundColor = '#FFFFFF';
  const mobileNavbarUsesBrandColor = getContrastColor(mobileNavbarBackgroundColor) === '#ffffff';
  const mobileNavbarControlClass = mobileNavbarUsesBrandColor
    ? 'text-white/95 hover:bg-white/15'
    : 'text-gray-900 hover:bg-gray-100';
  const navbarLogoSrc = resolveNavbarLogoSrc(navbarAppearance.logoUrl);
  const searchAccentColor = '#05090D';
  const categoriesAppearance = getNavbarCategoriesButtonAppearance(navbarAppearance, 'desktop');
  const desktopSearchAppearance = getNavbarSearchAppearance(navbarAppearance, 'desktop');
  const mobileSearchAppearance = getNavbarSearchAppearance(navbarAppearance, 'mobile');
  const desktopExtraButtons = visibleNavbarExtraButtons(navbarAppearance.extraButtons, storefrontLanguage);
  const desktopItemOrder = normalizeNavbarItemOrder(navbarAppearance.itemOrder, navbarAppearance.extraButtons)
    .filter((id) => isNavbarItemVisible(id, navbarAppearance, navActionsVisibility));

  const renderNavbarLogoImage = ({
    className = '',
    style = {},
    priority = false,
    panel = false,
  }) => {
    if (navbarLogoSrc) {
      const image = (
        <img
          src={navbarLogoSrc}
          alt={`${STOREFRONT_BRAND_NAME} logo`}
          className={className}
          style={style}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
        />
      );
      if (!panel) return image;
      return (
        <span className="inline-flex items-center rounded-xl bg-[#F8FAFA] px-1.5 py-1">
          {image}
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center font-semibold tracking-tight text-current ${className}`}
        style={{ maxHeight: style?.maxHeight, ...style }}
        aria-label={STOREFRONT_BRAND_NAME}
      >
        {STOREFRONT_BRAND_NAME}
      </span>
    );
  };

  useEffect(() => {
    if (!navbarAppearanceLoading) {
      console.log('[Navbar] Logo Debug:', {
        navbarAppearance_logoUrl: navbarAppearance.logoUrl || '(empty)',
        navbarLogoSrc: navbarLogoSrc || '(null)',
        willShowLogo: !!navbarLogoSrc
      });
    }
  }, [navbarAppearance.logoUrl, navbarLogoSrc, navbarAppearanceLoading]);

  const selectedDeliveryAddress = useMemo(() => {
    if (!addressList.length) return null;
    return addressList.find((address) => address?._id === selectedAddressId) || addressList[0] || null;
  }, [addressList, selectedAddressId]);

  const getLocalizedCategoryDisplayName = useCallback(
    (category) => getCategoryDisplayName(category, storefrontLanguage),
    [storefrontLanguage],
  );

  const mainCategories = useMemo(() => (
    filterParentCategories(Array.isArray(categories) ? categories : [])
      .sort((left, right) => getLocalizedCategoryDisplayName(left).localeCompare(getLocalizedCategoryDisplayName(right)))
  ), [categories, getLocalizedCategoryDisplayName]);

  const mobileDrawerMenuItems = useMemo(() => {
    if (!navMenuEnabled) return [];
    return resolveStoreNavMenuItems(
      { navMenuUseParentCategories, navMenuItems },
      categories,
      storefrontLanguage,
    ).filter((item) => String(item?.name || '').trim());
  }, [categories, navMenuEnabled, navMenuItems, navMenuUseParentCategories, storefrontLanguage]);

  const activeCategory = useMemo(() => {
    const defaultCategory = mainCategories[0] || null;
    if (!hoveredCategory) return defaultCategory;

    const hoveredId = getCategoryId(hoveredCategory);
    return mainCategories.find((item) => getCategoryId(item) === hoveredId) || defaultCategory;
  }, [mainCategories, hoveredCategory]);

  const activeSubcategories = useMemo(() => (
    getDirectChildCategories(Array.isArray(categories) ? categories : [], activeCategory)
  ), [activeCategory, categories]);

  const getCategoryHref = useCallback(
    (category) => buildCategoryShopLink(category, categories),
    [categories],
  );

  const headerTabMenus = useMemo(() => {
    const menus = {};
    headerTabs.forEach((tab) => {
      const menu = buildNavbarHeaderMegaMenu(tab, categories, storefrontLanguage);
      if (menu) menus[tab.id || tab.href] = menu;
    });
    return menus;
  }, [categories, headerTabs, storefrontLanguage]);

  const openHeaderTabMenu = useCallback((tabId) => {
    if (headerTabMenuTimer.current) {
      window.clearTimeout(headerTabMenuTimer.current);
      headerTabMenuTimer.current = null;
    }
    setOpenHeaderTabId(tabId || '');
  }, []);

  const closeHeaderTabMenuSoon = useCallback(() => {
    if (headerTabMenuTimer.current) window.clearTimeout(headerTabMenuTimer.current);
    headerTabMenuTimer.current = window.setTimeout(() => {
      setOpenHeaderTabId('');
      headerTabMenuTimer.current = null;
    }, 160);
  }, []);

  const closeHeaderTabMenuNow = useCallback(() => {
    if (headerTabMenuTimer.current) {
      window.clearTimeout(headerTabMenuTimer.current);
      headerTabMenuTimer.current = null;
    }
    setOpenHeaderTabId('');
  }, []);

  useEffect(() => {
    closeHeaderTabMenuNow();
  }, [pathname, closeHeaderTabMenuNow]);

  useEffect(() => () => {
    if (headerTabMenuTimer.current) window.clearTimeout(headerTabMenuTimer.current);
  }, []);

  const selectedDeliveryLabel = useMemo(() => {
    if (!firebaseUser) return t('navbar.signInToChoose');
    if (!selectedDeliveryAddress) return addressList.length ? t('navbar.selectAddress') : t('navbar.addAddress');

    const city = String(selectedDeliveryAddress.city || '').trim();
    const area = String(selectedDeliveryAddress.district || selectedDeliveryAddress.state || '').trim();
    if (city && area && area.toLowerCase() !== city.toLowerCase()) return `${city}, ${area}`;
    return city || area || selectedDeliveryAddress.country || t('navbar.selectAddress');
  }, [addressList.length, firebaseUser, selectedDeliveryAddress, storefrontLanguage]);

  useEffect(() => {
    const update = () => setNavScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const savedAddressId = window.localStorage.getItem(NAVBAR_SELECTED_ADDRESS_KEY);
      if (savedAddressId) {
        setSelectedAddressId(savedAddressId);
      }
    } catch {
      // Ignore storage read failures.
    }
  }, []);

  useEffect(() => {
    setMobileLanguageOpen(false);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const readLanguage = () => {
      setStorefrontLanguage(readPersistedStorefrontLanguage());
    };

    const handleLanguageChange = (event) => {
      const nextLanguage = event?.detail?.language;
      setStorefrontLanguage(nextLanguage === 'ar' || nextLanguage === 'en'
        ? nextLanguage
        : readPersistedStorefrontLanguage());
    };

    const handleStorage = (event) => {
      if (!event || event.key === STOREFRONT_LANGUAGE_KEY) {
        readLanguage();
      }
    };

    readLanguage();
    window.addEventListener(STOREFRONT_LANGUAGE_EVENT, handleLanguageChange);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(STOREFRONT_LANGUAGE_EVENT, handleLanguageChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const applyVisibility = (raw = {}) => {
      const next = {
        store: raw.store !== false,
        orders: raw.orders !== false,
        wishlist: raw.wishlist !== false,
        cart: raw.cart !== false,
        phone: raw.phone !== false,
        language: raw.language !== false,
      };
      setNavActionsVisibility(next);
      try {
        window.sessionStorage.setItem('nav:actions:visibility:v1', JSON.stringify(next));
      } catch {
        // Ignore storage failures.
      }
    };

    const applyNavbarPhone = (raw = {}) => {
      const next = resolveNavbarPhone(raw);
      setNavbarPhone(next);
      try {
        window.sessionStorage.setItem('nav:phone:v1', JSON.stringify(next));
      } catch {
        // Ignore storage failures.
      }
    };

    const applyNavbarLanguage = (raw = {}) => {
      const next = normalizeNavbarLanguage(raw);
      setNavbarLanguage(next);
      try {
        window.sessionStorage.setItem('nav:language:v1', JSON.stringify(next));
      } catch {
        // Ignore storage failures.
      }
    };

    try {
      const raw = window.sessionStorage.getItem('nav:actions:visibility:v1');
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') applyVisibility(parsed);
    } catch {
      // Ignore cache parse failures.
    }

    try {
      const rawPhone = window.sessionStorage.getItem('nav:phone:v1');
      const parsedPhone = rawPhone ? JSON.parse(rawPhone) : null;
      if (parsedPhone && typeof parsedPhone === 'object') applyNavbarPhone(parsedPhone);
    } catch {
      // Ignore cache parse failures.
    }

    try {
      const rawLanguage = window.sessionStorage.getItem('nav:language:v1');
      const parsedLanguage = rawLanguage ? JSON.parse(rawLanguage) : null;
      if (parsedLanguage && typeof parsedLanguage === 'object') applyNavbarLanguage(parsedLanguage);
    } catch {
      // Ignore cache parse failures.
    }

    try {
      const cachedMenu = JSON.parse(window.sessionStorage.getItem('nav:menu:v1') || '[]');
      if (Array.isArray(cachedMenu)) setNavMenuItems(cachedMenu);
      const cachedEnabled = JSON.parse(window.sessionStorage.getItem('nav:menu:enabled:v1') || 'true');
      setNavMenuEnabled(Boolean(cachedEnabled));
    } catch {
      // Ignore cache parse failures.
    }

    try {
      const cachedTabs = JSON.parse(window.sessionStorage.getItem('nav:header-tabs:v1') || 'null');
      if (Array.isArray(cachedTabs) && cachedTabs.length) {
        setHeaderTabs(normalizeNavbarHeaderTabs(cachedTabs, { useDefaultIfMissing: false }));
      }
      const cachedParents = window.sessionStorage.getItem('nav:menu:parents:v1');
      if (cachedParents != null) setNavMenuUseParentCategories(cachedParents === 'true');
    } catch {
      // Ignore cache parse failures.
    }

    const loadVisibility = async () => {
      try {
        const { fetchStoreSettings, invalidateStorefrontPublicCache } = await import('@/lib/storefrontPublicFetch');
        invalidateStorefrontPublicCache('/api/store/settings');
        const data = await fetchStoreSettings({ cache: 'no-store', ttlMs: 0 });
        if (data?.navActionsVisibility) applyVisibility(data.navActionsVisibility);
        if (data?.navbarPhone) applyNavbarPhone(data.navbarPhone);
        applyNavbarLanguage(data?.navbarLanguage || {});
        const nextHeaderTabs = resolveNavbarHeaderTabs(data);
        setHeaderTabs(nextHeaderTabs);
        setNavMenuItems(Array.isArray(data?.navMenuItems) ? data.navMenuItems : []);
        setNavMenuEnabled(Boolean(data?.navMenuEnabled));
        setNavMenuUseParentCategories(Boolean(data?.navMenuUseParentCategories));
        try {
          window.sessionStorage.setItem('nav:header-tabs:v1', JSON.stringify(nextHeaderTabs));
          window.sessionStorage.setItem('nav:menu:v1', JSON.stringify(Array.isArray(data?.navMenuItems) ? data.navMenuItems : []));
          window.sessionStorage.setItem('nav:menu:enabled:v1', JSON.stringify(Boolean(data?.navMenuEnabled)));
          window.sessionStorage.setItem('nav:menu:parents:v1', String(Boolean(data?.navMenuUseParentCategories)));
        } catch {
          // Ignore cache write failures.
        }
      } catch {
        // Keep cached values if the request fails.
      }
    };

    void loadVisibility();

    const handleVisibilityUpdate = (event) => {
      applyVisibility(event?.detail || {});
    };

    const handlePhoneUpdate = (event) => {
      applyNavbarPhone(event?.detail || {});
    };

    const handleLanguageAppearanceUpdate = (event) => {
      applyNavbarLanguage(event?.detail || {});
    };

    window.addEventListener('navActionsVisibilityUpdated', handleVisibilityUpdate);
    window.addEventListener('navbarPhoneUpdated', handlePhoneUpdate);
    window.addEventListener('navbarLanguageUpdated', handleLanguageAppearanceUpdate);
    const unsubscribeMenu = subscribeStorefrontMenuUpdated(() => { void loadVisibility(); });
    return () => {
      window.removeEventListener('navActionsVisibilityUpdated', handleVisibilityUpdate);
      window.removeEventListener('navbarPhoneUpdated', handlePhoneUpdate);
      window.removeEventListener('navbarLanguageUpdated', handleLanguageAppearanceUpdate);
      unsubscribeMenu();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const cached = readCachedNavbarAppearance();
    if (isCachedAppearanceReady(cached)) {
      setNavbarAppearance(cached);
      setNavbarAppearanceLoading(false);
    }
    try {
      const raw = window.localStorage.getItem('offersNavLabelCache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.en || parsed?.ar) {
          setDealsNavLabels({
            en: String(parsed.en || DEFAULT_OFFERS_NAV_LABEL).trim() || DEFAULT_OFFERS_NAV_LABEL,
            ar: String(parsed.ar || DEFAULT_OFFERS_NAV_LABEL_AR).trim() || DEFAULT_OFFERS_NAV_LABEL_AR,
          });
        }
        if (parsed?.style) {
          setDealsNavStyle(normalizeOffersNavStyle(parsed.style));
        }
        if (parsed?.gif !== undefined || parsed?.navGifUrl !== undefined) {
          setDealsNavGifUrl(normalizeNavGifUrl(parsed.gif || parsed.navGifUrl));
        }
      }
    } catch {
      // Ignore storage read failures.
    }

    return undefined;
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchNavbarAppearance = async () => {
      try {
        const { fetchNavbarMenu } = await import('@/lib/storefrontPublicFetch');
        const data = await fetchNavbarMenu({ signal: controller.signal });

        const nextAppearance = normalizeNavbarAppearance(data);
        const cachedAppearance = readCachedNavbarAppearance();
        const serverHasSavedLook = Boolean(nextAppearance.logoUrl || nextAppearance.backgroundColor);
        const cacheHasSavedLook = Boolean(cachedAppearance?.logoUrl || cachedAppearance?.backgroundColor);
        // An empty account response must not replace the saved navbar with the default logo and colors.
        if (!serverHasSavedLook && cacheHasSavedLook) {
          setNavbarAppearance(cachedAppearance);
          return;
        }

        setNavbarAppearance(nextAppearance);
        try {
          window.localStorage.setItem(NAVBAR_APPEARANCE_CACHE_KEY, JSON.stringify(nextAppearance));
        } catch {
          // Ignore storage write failures.
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('navbarAppearanceUpdated', { detail: nextAppearance }));
        }
      } catch (error) {
        // Ignore AbortError on cleanup
        if (error?.name === 'AbortError' || error?.message?.includes('abort')) {
          return;
        }
        if (String(error?.message || '').includes('Failed to fetch')) return;
      } finally {
        setNavbarAppearanceLoading(false);
      }
    };

    void fetchNavbarAppearance();

    const fetchDealsNavLabel = async () => {
      try {
        const { fetchAppearanceSectionsPublic } = await import('@/lib/storefrontPublicFetch');
        const data = await fetchAppearanceSectionsPublic({ signal: controller.signal });
        const nextLabels = {
          en: String(data?.offersPage?.navLabel || DEFAULT_OFFERS_NAV_LABEL).trim() || DEFAULT_OFFERS_NAV_LABEL,
          ar: String(data?.offersPage?.navLabelAr || DEFAULT_OFFERS_NAV_LABEL_AR).trim() || DEFAULT_OFFERS_NAV_LABEL_AR,
        };
        const nextStyle = normalizeOffersNavStyle(data?.offersPage?.navStyle);
        const nextGif = normalizeNavGifUrl(data?.offersPage?.navGifUrl);
        setDealsNavLabels(nextLabels);
        setDealsNavStyle(nextStyle);
        setDealsNavGifUrl(nextGif);
        try {
          window.localStorage.setItem('offersNavLabelCache', JSON.stringify({
            ...nextLabels,
            style: nextStyle,
            gif: nextGif,
          }));
        } catch {
          // Ignore storage write failures.
        }
      } catch (error) {
        if (error?.name === 'AbortError' || String(error?.message || '').includes('abort')) return;
      }
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(() => { void fetchDealsNavLabel(); }, { timeout: 4500 });
    } else {
      window.setTimeout(() => { void fetchDealsNavLabel(); }, 2800);
    }

    const handleNavbarAppearanceUpdate = (event) => {
      const detail = event?.detail || {};
      console.log('[Navbar] Event received:', { logoUrl: detail.logoUrl || '(empty)', source: 'navbarAppearanceUpdated' });
      
      const hasValidLogoUrl = typeof detail.logoUrl === 'string' && detail.logoUrl.trim();
      const hasValidDimensions = (typeof detail.logoWidth === 'number' && detail.logoWidth > 0) || 
                                 (typeof detail.logoHeight === 'number' && detail.logoHeight > 0);
      const hasValidBgColor = typeof detail.backgroundColor === 'string' && detail.backgroundColor.trim();
      const hasLayoutPatch = detail.itemAlign != null
        || detail.searchAlign != null
        || detail.itemOrder != null
        || detail.itemGap != null
        || detail.mobileItemGap != null
        || detail.logoGap != null
        || detail.extraButtons != null
        || detail.stickyHeader != null
        || detail.showCategoriesButton != null
        || detail.searchMaxWidth != null
        || detail.navbarMaxWidth != null
        || detail.unifyNavbarText != null;
      
      if (!hasValidLogoUrl && !hasValidDimensions && !hasValidBgColor && !hasLayoutPatch) {
        console.log('[Navbar] Ignoring empty appearance update event (preserving current logo)');
        return;
      }
      
      setNavbarAppearance((prev) => normalizeNavbarAppearance({
        ...prev,
        ...detail,
        logoUrl: hasValidLogoUrl ? detail.logoUrl : prev.logoUrl,
        logoWidth: (typeof detail.logoWidth === 'number' && detail.logoWidth > 0) ? detail.logoWidth : prev.logoWidth,
        logoHeight: (typeof detail.logoHeight === 'number' && detail.logoHeight > 0) ? detail.logoHeight : prev.logoHeight,
        backgroundColor: hasValidBgColor ? detail.backgroundColor : prev.backgroundColor,
      }));
      setNavbarAppearanceLoading(false);
    };

    const handleNavbarAppearanceStorage = (event) => {
      if (event?.key && event.key !== NAVBAR_APPEARANCE_CACHE_KEY) return;
      const cached = readCachedNavbarAppearance();
      if (!cached) return;
      setNavbarAppearance(cached);
      setNavbarAppearanceLoading(false);
    };

    const handleOffersNavLabelUpdate = (event) => {
      const detail = event?.detail || {};
      if (detail.en || detail.ar) {
        setDealsNavLabels({
          en: String(detail.en || DEFAULT_OFFERS_NAV_LABEL).trim() || DEFAULT_OFFERS_NAV_LABEL,
          ar: String(detail.ar || DEFAULT_OFFERS_NAV_LABEL_AR).trim() || DEFAULT_OFFERS_NAV_LABEL_AR,
        });
      }
      if (detail.style) {
        setDealsNavStyle(normalizeOffersNavStyle(detail.style));
      }
      if (detail.gif !== undefined || detail.navGifUrl !== undefined) {
        setDealsNavGifUrl(normalizeNavGifUrl(detail.gif || detail.navGifUrl));
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('navbarAppearanceUpdated', handleNavbarAppearanceUpdate);
      window.addEventListener('offersNavLabelUpdated', handleOffersNavLabelUpdate);
      window.addEventListener('storage', handleNavbarAppearanceStorage);
    }

    return () => {
      controller.abort();
      if (typeof window !== 'undefined') {
        window.removeEventListener('navbarAppearanceUpdated', handleNavbarAppearanceUpdate);
        window.removeEventListener('offersNavLabelUpdated', handleOffersNavLabelUpdate);
        window.removeEventListener('storage', handleNavbarAppearanceStorage);
      }
    };
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (!firebaseUser) {
      setShowAddressModal(false);
      setSelectedAddressId(null);
      return;
    }

    dispatch(fetchAddress({ getToken: async () => firebaseUser.getIdToken() }));
  }, [firebaseUser, dispatch]);

  useEffect(() => {
    if (!firebaseUser || !addressList.length) return;

    const hasSelectedAddress = addressList.some((address) => address?._id === selectedAddressId);
    const nextSelectedAddressId = hasSelectedAddress ? selectedAddressId : addressList[0]?._id || null;

    if (nextSelectedAddressId && nextSelectedAddressId !== selectedAddressId) {
      setSelectedAddressId(nextSelectedAddressId);
    }

    if (nextSelectedAddressId && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NAVBAR_SELECTED_ADDRESS_KEY, nextSelectedAddressId);
      } catch {
        // Ignore storage write failures.
      }
    }
  }, [addressList, firebaseUser, selectedAddressId]);

  const openSignOutConfirm = (context = 'desktop') => {
    setSignOutAllDevices(false);
    setSignOutConfirmOpen(true);
    setUserDropdownOpen(false);
    if (context === 'mobile') {
      setMobileMenuOpen(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;

    setSigningOut(true);
    const allDevices = signOutAllDevices;
    const userEmail = firebaseUser?.email;
    const userName = firebaseUser?.displayName || 'Customer';

    try {
      await secureSignOut(auth, { allDevices });

      setUserDropdownOpen(false);
      setMobileMenuOpen(false);
      setSignOutConfirmOpen(false);
      setSignOutAllDevices(false);
      dispatch(clearCart());
      dispatch(clearAddresses());
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cartState');
      }

      if (userEmail) {
        window.setTimeout(() => {
          axios.post('/api/send-signout-email', {
            email: userEmail,
            name: userName,
            skipAuth: true,
          }).catch((err) => {
            console.error('[Sign Out] Email failed:', err.response?.data || err.message);
          });
        }, 100);
      }

      toast.success(allDevices ? 'Signed out of all devices' : 'Signed out successfully');
      window.location.assign('/');
    } catch (error) {
      console.error('Sign out error:', error);
      try {
        await secureSignOut(auth, { allDevices: false });
        setUserDropdownOpen(false);
        setMobileMenuOpen(false);
        setSignOutConfirmOpen(false);
        setSignOutAllDevices(false);
        dispatch(clearCart());
        dispatch(clearAddresses());
        if (typeof window !== 'undefined') {
          localStorage.removeItem('cartState');
        }
        window.location.assign('/');
      } catch (finalError) {
        console.error('Sign out fallback failed:', finalError);
        toast.error('Please refresh the page to complete sign out.');
        window.setTimeout(() => window.location.reload(), 1000);
      }
    } finally {
      setSigningOut(false);
    }
  };

  // (already declared above)

  // Fetch categories from API
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const fetchCategoriesList = async () => {
      try {
        const { fetchCategories } = await import('@/lib/storefrontPublicFetch');
        const data = await fetchCategories({ signal: controller.signal });
        if (active && Array.isArray(data?.categories)) {
          setCategories(data.categories);
          return;
        }
        if (active) setCategories([]);
      } catch (error) {
        if (error?.name !== 'AbortError') {
          // Keep empty categories quietly on storefront.
        }
      }
    };

    void fetchCategoriesList();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Product names for animated placeholder
  const productNames = storefrontLanguage === 'ar'
    ? [
        'خيمة تخييم',
        'كيس نوم',
        'موقد تخييم',
        'كرسي قابل للطي',
        'تمثال منزلي',
        'ديكور رخام',
        'صندوق تبريد',
        'فانوس تخييم',
        'حقيبة مشي',
        'طقم نزهة',
      ]
    : [
        'Camping Tent',
        'Sleeping Bag',
        'Camping Stove',
        'Folding Chair',
        'Table Sculpture',
        'Marble Decor',
        'Cooler Box',
        'Camping Lantern',
        'Hiking Backpack',
        'Picnic Set',
      ];

  const rawCustomSearchPlaceholder = storefrontLanguage === 'ar'
    ? (navbarAppearance.searchPlaceholderAr || navbarAppearance.searchPlaceholder || '')
    : (navbarAppearance.searchPlaceholder || navbarAppearance.searchPlaceholderAr || '');
  const customSearchPlaceholder = /fragrance|عطور|store\s*1920/i.test(rawCustomSearchPlaceholder)
    ? ''
    : rawCustomSearchPlaceholder;

  // Typewriter effect for search placeholder
  useEffect(() => {
    if (customSearchPlaceholder) return undefined;
    const currentProduct = productNames[productIndex];
    const typingSpeed = isDeleting ? 50 : 100;
    
    const timer = setTimeout(() => {
      if (!isDeleting) {
        // Typing
        if (searchPlaceholder.length < currentProduct.length) {
          setSearchPlaceholder(currentProduct.substring(0, searchPlaceholder.length + 1));
        } else {
          // Wait before deleting
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        // Deleting
        if (searchPlaceholder.length > 0) {
          setSearchPlaceholder(searchPlaceholder.substring(0, searchPlaceholder.length - 1));
        } else {
          // Move to next product
          setIsDeleting(false);
          setProductIndex((prev) => (prev + 1) % productNames.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [customSearchPlaceholder, searchPlaceholder, isDeleting, productIndex, productNames]);

  useEffect(() => {
    return () => {
      if (categoryTimer.current) {
        window.clearTimeout(categoryTimer.current);
      }
    };
  }, []);

  const closeCategoriesDropdownNow = useCallback(() => {
    if (categoryTimer.current) {
      window.clearTimeout(categoryTimer.current);
      categoryTimer.current = null;
    }
    setCategoriesDropdownOpen(false);
  }, []);

  const openCategoriesDropdown = useCallback(() => {
    if (categoryTimer.current) {
      window.clearTimeout(categoryTimer.current);
      categoryTimer.current = null;
    }
    setCategoriesDropdownOpen(true);
    if (!hoveredCategory && mainCategories.length > 0) {
      setHoveredCategory(mainCategories[0]);
    }
  }, [hoveredCategory, mainCategories]);

  const closeCategoriesDropdown = useCallback(() => {
    if (categoryTimer.current) {
      window.clearTimeout(categoryTimer.current);
    }
    categoryTimer.current = window.setTimeout(() => {
      closeCategoriesDropdownNow();
    }, 280);
  }, [closeCategoriesDropdownNow]);

  useEffect(() => {
    if (!categoriesDropdownOpen) return undefined;

    const handleScroll = (event) => {
      const panel = categoriesDropdownPanelRef.current;
      if (panel && event.target instanceof Node && panel.contains(event.target)) {
        return;
      }
      closeCategoriesDropdownNow();
    };

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', handleScroll, { capture: true });
  }, [categoriesDropdownOpen, closeCategoriesDropdownNow]);

  useEffect(() => {
    const syncGuestWishlistToDatabase = async (user) => {
      try {
        if (typeof window === 'undefined' || !user) return;
        const raw = localStorage.getItem('guestWishlist');
        if (!raw) return;

        let guestWishlist = [];
        try {
          guestWishlist = JSON.parse(raw);
        } catch {
          guestWishlist = [];
        }

        const productIds = Array.isArray(guestWishlist)
          ? [...new Set(
              guestWishlist
                .map((item) => item?.productId || item?.id)
                .filter((id) => typeof id === 'string' && id.trim().length > 0)
            )]
          : [];

        if (productIds.length === 0) {
          localStorage.removeItem('guestWishlist');
          return;
        }

        const token = await user.getIdToken();
        await Promise.all(
          productIds.map((productId) =>
            axios.post(
              '/api/wishlist',
              { productId, action: 'add' },
              { headers: { Authorization: `Bearer ${token}` } }
            )
          )
        );

        localStorage.removeItem('guestWishlist');
        window.dispatchEvent(new Event('wishlistUpdated'));
      } catch (error) {
        console.error('Error syncing guest wishlist:', error);
      }
    };

    let cancelled = false;
    let unsubscribe = () => {};

    const applyUser = (user) => {
      if (cancelled) return;
      setFirebaseUser(user || null);
      if (user) {
        dispatch(fetchCart({ getToken: async () => user.getIdToken() }));
        syncGuestWishlistToDatabase(user);
      }
    };

    (async () => {
      await waitForAuthReady();
      if (cancelled) return;
      applyUser(auth.currentUser);
      unsubscribe = auth.onAuthStateChanged(applyUser);
    })();

    const resync = () => applyUser(auth.currentUser);
    const onStorage = (event) => {
      if (event.key === AUTH_SYNC_KEY) resync();
    };
    document.addEventListener('visibilitychange', resync);
    window.addEventListener('focus', resync);
    window.addEventListener('storage', onStorage);

    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', resync);
      window.removeEventListener('focus', resync);
      window.removeEventListener('storage', onStorage);
    };
  }, [dispatch]);

  // Keep signed-in cart synced to DB so navbar count and refresh remain accurate
  useEffect(() => {
    if (!firebaseUser) return;

    const timer = setTimeout(() => {
      dispatch(uploadCart({ getToken: async () => firebaseUser.getIdToken() }));
    }, 350);

    return () => clearTimeout(timer);
  }, [cartItems, firebaseUser, dispatch]);

  const fetchWalletCoins = async () => {
    try {
      if (!auth.currentUser) {
        setWalletCoins(0);
        return;
      }
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/wallet', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setWalletCoins(Number(data.rupeesValue ?? data.coins ?? 0));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!storefrontWalletEnabled) {
      setWalletCoins(0);
      return undefined;
    }

    if (!firebaseUser) {
      setWalletCoins(0);
      return undefined;
    }

    fetchWalletCoins();

    const handleFocus = () => fetchWalletCoins();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchWalletCoins();
    };
    const handleWalletUpdate = () => fetchWalletCoins();

    const intervalId = setInterval(() => {
      fetchWalletCoins();
    }, 10000);

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('walletUpdated', handleWalletUpdate);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('walletUpdated', handleWalletUpdate);
      clearInterval(intervalId);
    };
  }, [firebaseUser, storefrontWalletEnabled]);

  // Listen for custom event to open sign in modal
  useEffect(() => {
    const handleOpenSignInModal = (event) => {
      const mode = event?.detail?.mode || 'login';
      setSignInMode(mode);
      setSignInOpen(true);
    };
    window.addEventListener('openSignInModal', handleOpenSignInModal);
    return () => window.removeEventListener('openSignInModal', handleOpenSignInModal);
  }, []);

  useEffect(() => {
    const syncWishlistCount = () => {
      if (auth.currentUser) {
        fetchWishlistCount();
        return;
      }

      // Guest wishlist count from localStorage (only valid entries)
      try {
        const guestWishlist = JSON.parse(localStorage.getItem('guestWishlist') || '[]');
        const validGuestItems = Array.isArray(guestWishlist)
          ? guestWishlist.filter((item) => item && (item.productId || item.id))
          : [];
        setWishlistCount(validGuestItems.length);
      } catch {
        setWishlistCount(0);
      }
    };

    syncWishlistCount();

    const handleWishlistUpdate = () => syncWishlistCount();
    const handleFocus = () => syncWishlistCount();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncWishlistCount();
    };
    const handleStorage = (e) => {
      if (!e || e.key === 'guestWishlist') syncWishlistCount();
    };

    window.addEventListener('wishlistUpdated', handleWishlistUpdate);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('wishlistUpdated', handleWishlistUpdate);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [firebaseUser, pathname]);

  const fetchWishlistCount = async () => {
    try {
      if (!auth.currentUser) {
        // Get guest wishlist count from localStorage
        try {
          const guestWishlist = JSON.parse(localStorage.getItem('guestWishlist') || '[]');
          setWishlistCount(Array.isArray(guestWishlist) ? guestWishlist.length : 0);
        } catch {
          setWishlistCount(0);
        }
        return;
      }
      const token = await auth.currentUser.getIdToken();
      try {
        const { data } = await axios.get('/api/wishlist/count', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setWishlistCount(Number(data?.count) || 0);
      } catch (countError) {
        // Fallback: fetch full wishlist to get count if endpoint doesn't exist
        try {
          const { data } = await axios.get('/api/wishlist', {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          setWishlistCount(Array.isArray(data?.wishlist) ? data.wishlist.length : 0);
        } catch {
          setWishlistCount(0);
        }
      }
    } catch (error) {
      const isRequestCanceled =
        axios.isCancel(error) ||
        error?.name === 'CanceledError' ||
        error?.name === 'AbortError' ||
        error?.code === 'ERR_CANCELED' ||
        String(error?.message || '').toLowerCase().includes('aborted');

      if (isRequestCanceled) {
        return;
      }

      if (error?.response?.status !== 401) {
        console.error('Error fetching wishlist count:', error);
        if (error?.response?.data) {
          console.error('API Error Response:', error.response.data);
        }
      }
      setWishlistCount(0);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const query = search.trim();
    if (!query) return;
    setSearchFocused(false);
    void recordStorefrontSearch(query, {
      source: 'navbar',
      userId: firebaseUser?.uid || '',
    });
    router.push(`/shop?search=${encodeURIComponent(query)}`);
  };

  const openImageSearch = (file = null) => {
    setImageSearchFile(file || null);
    setShowSearchModal(true);
  };

  const handleSearchImagePaste = (event) => {
    const file = [...(event.clipboardData?.files || [])].find((item) => item?.type?.startsWith('image/'));
    if (!file) return;
    event.preventDefault();
    openImageSearch(file);
  };

  const clearSearchState = useCallback(() => {
    setSearch('');
    setSearchFocused(false);
    setSearchSuggestionResults([]);
    setSearchSuggestionTotal(0);
    setSearchSuggestionsLoading(false);
  }, []);

  useEffect(() => {
    if (pathname.startsWith('/shop')) {
      const queryFromUrl = String(searchParams.get('search') || '').trim();
      setSearch(queryFromUrl);
      setSearchFocused(false);
      setSearchSuggestionResults([]);
      setSearchSuggestionTotal(0);
      return;
    }

    clearSearchState();
  }, [pathname, searchParams, clearSearchState]);

  useEffect(() => {
    const query = search.trim();
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (query.length < 1) {
      setSearchSuggestionResults([]);
      setSearchSuggestionTotal(0);
      setSearchSuggestionsLoading(false);
      return undefined;
    }

    searchDebounceRef.current = setTimeout(async () => {
      setSearchSuggestionsLoading(true);
      try {
        const { data } = await axios.get('/api/search-products', {
          params: { keyword: query, limit: SEARCH_SUGGESTIONS_PREVIEW, includeOutOfStock: true },
        });
        setSearchSuggestionResults(Array.isArray(data?.products) ? data.products : []);
        setSearchSuggestionTotal(Number(data?.total) || 0);
      } catch {
        setSearchSuggestionResults([]);
        setSearchSuggestionTotal(0);
      } finally {
        setSearchSuggestionsLoading(false);
      }
    }, 220);

    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [search]);

  const searchSuggestions = searchSuggestionResults;

  const renderSearchSuggestionsDropdown = (wrapperClassName, onSelect) => {
    const query = search.trim();
    if (!searchFocused || query.length < 1) return null;

    if (searchSuggestionsLoading) {
      return (
        <div className={wrapperClassName}>
          <div className="px-4 py-3 text-sm text-gray-500">{t('navbar.searchSearching')}</div>
        </div>
      );
    }

    if (!searchSuggestions.length) {
      return (
        <div className={wrapperClassName}>
          <div className="px-4 py-3 text-sm text-gray-500">{t('navbar.searchNoProducts')}</div>
        </div>
      );
    }

    const previewSuggestions = searchSuggestions.slice(0, SEARCH_SUGGESTIONS_PREVIEW);
    const hasMoreResults = searchSuggestionTotal > SEARCH_SUGGESTIONS_PREVIEW;

    return (
      <div className={wrapperClassName}>
        {previewSuggestions.map((product) => {
          const title = cleanDisplayText(
            storefrontLanguage === 'ar' && product.nameAr
              ? product.nameAr
              : (product.name || product.nameAr || 'Product'),
          ) || 'Product';
          return (
          <Link
            key={product._id || product.slug}
            href={getProductPath(product)}
            className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-slate-50"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              clearSearchState();
              onSelect?.();
            }}
          >
            <div className="relative h-9 w-9 overflow-hidden rounded-lg bg-gray-100">
              {getProductThumbnailUrl(product, { fallback: '' }) ? (
                <SafeNextImage
                  src={cardImageSrc(getProductThumbnailUrl(product), 256)}
                  alt={title}
                  fill
                  sizes="36px"
                  className="object-cover"
                />
              ) : null}
              <NewProductTagBadge product={product} size="thumb" />
            </div>
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{title}</span>
          </Link>
          );
        })}
        {hasMoreResults ? (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              const queryValue = search.trim();
              if (!queryValue) return;
              setSearchFocused(false);
              onSelect?.();
              router.push(`/shop?search=${encodeURIComponent(queryValue)}`);
            }}
            className="w-full border-t border-slate-100 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t('navbar.searchShowMore')}
          </button>
        ) : null}
      </div>
    );
  };

  const handleOrdersClick = (e) => {
    if (!firebaseUser) {
      e.preventDefault();
      setSignInMode('login');
      setSignInOpen(true);
    }
  };

  const renderLabeledNavAction = ({
    href,
    onClick,
    icon: Icon,
    label,
    badgeCount = 0,
    ariaLabel,
    tone = 'light',
    compact = false,
    iconOnly = false,
    stacked = '',
    iconAboveLabel = false,
    flyTarget = false,
  }) => {
    const isLightTone = tone === 'light';
    const textClass = isLightTone ? 'text-white' : 'text-gray-900';
    const iconOnlyClass = isLightTone
      ? 'text-white hover:bg-white/12'
      : 'text-gray-900 hover:bg-gray-100';
    const className = iconAboveLabel
      ? `relative inline-flex w-9 shrink-0 flex-col items-center justify-center gap-1 px-1 py-1 text-[12px] font-medium leading-none transition xl:w-[4.5rem] ${isLightTone ? 'text-white hover:text-white/80' : 'text-slate-800 hover:text-black'}`
      : iconOnly
      ? `relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${iconOnlyClass}`
      : `relative inline-flex shrink-0 items-center ${
          compact ? 'gap-1 px-0.5' : 'gap-2 px-1'
        } py-1 ${textClass} transition hover:opacity-85`;
    const iconSize = iconAboveLabel ? 22 : iconOnly ? 22 : compact ? 18 : 22;

    const content = (
      <>
        <span className="relative inline-flex shrink-0 items-center justify-center">
          <Icon size={Icon === NavbarCartIcon ? 20 : iconSize} strokeWidth={1.75} aria-hidden="true" />
          {badgeCount > 0 ? (
            <span className="absolute -right-2 -top-1.5 inline-flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#C8F404] px-1 text-[10px] font-bold leading-none text-[#05090D]">
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          ) : null}
        </span>
        {iconAboveLabel ? (
          <span className="hidden whitespace-nowrap xl:inline">{label}</span>
        ) : !iconOnly ? (
          stacked ? (
            <span className="flex flex-col items-start leading-[1.05]">
              <span className={`text-[11px] font-normal leading-none ${isLightTone ? 'text-white/80' : 'text-slate-500'}`}>{stacked}</span>
              <span className="text-[13px] font-bold leading-none whitespace-nowrap">{label}</span>
            </span>
          ) : (
            <span className={`${compact ? 'text-[10px]' : 'text-[14px]'} font-normal leading-none whitespace-nowrap`}>
              {label}
            </span>
          )
        ) : null}
      </>
    );

    if (onClick && !href) {
      return (
        <button
          type="button"
          onClick={onClick}
          className={className}
          aria-label={ariaLabel || label}
          data-wishlist-fly-target={flyTarget ? 'true' : undefined}
        >
          {content}
        </button>
      );
    }

    return (
      <Link
        href={href || '#'}
        onClick={onClick}
        className={className}
        aria-label={ariaLabel || label}
        data-wishlist-fly-target={flyTarget ? 'true' : undefined}
      >
        {content}
      </Link>
    );
  };

  const handleCartClick = (e) => {
    e.preventDefault();
    if (!cartCount || cartCount === 0) {
      // Fixed toast id → only one notification; white card via StorefrontActionToast
      showStorefrontActionToast({
        variant: 'cart',
        title: t('navbar.emptyCartToast'),
        duration: 3000,
      });
      return;
    }
    router.push("/cart");
  };

  const handleLogoNavigation = () => {
    setMobileMenuOpen(false);
    setShowSearchModal(false);
    setUserDropdownOpen(false);
    router.push('/');
  };

  const handleDeliveryLocationClick = () => {
    if (!firebaseUser) {
      setSignInMode('login');
      setSignInOpen(true);
      return;
    }

    dispatch(fetchAddress({ getToken: async () => firebaseUser.getIdToken() }));
    setShowAddressModal(true);
  };

  const handleDeliveryAddressSelect = (addressId) => {
    setSelectedAddressId(addressId);

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(NAVBAR_SELECTED_ADDRESS_KEY, addressId);
      } catch {
        // Ignore storage write failures.
      }
    }
  };

  // Seller approval check (fetch from backend) - Only check, don't show toast
  const [isSeller, setIsSeller] = useState(false);
  const [isSellerLoading, setIsSellerLoading] = useState(false);
  const lastCheckedUidRef = useRef(null);

  // Close user dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    if (userDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userDropdownOpen]);

  useEffect(() => {
    const uid = firebaseUser?.uid || null;
    if (!uid) {
      setIsSeller(false);
      setIsSellerLoading(false);
      lastCheckedUidRef.current = null;
      return;
    }
    if (lastCheckedUidRef.current === uid) {
      // Already checked for this UID; no need to re-call API
      return;
    }
    lastCheckedUidRef.current = uid;
    const checkSeller = async () => {
      setIsSellerLoading(true);
      try {
        const token = await firebaseUser.getIdToken(true);
        const { data } = await axios.get('/api/store/is-seller', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setIsSeller(!!data.isSeller);
        setIsSellerLoading(false);
      } catch (err) {
        try {
          const token2 = await firebaseUser.getIdToken(true);
          const { data } = await axios.get('/api/store/is-seller', {
            headers: { Authorization: `Bearer ${token2}` },
          });
          setIsSeller(!!data.isSeller);
          setIsSellerLoading(false);
        } catch {
          setIsSeller(false);
          setIsSellerLoading(false);
        }
      }
    };
    checkSeller();
  }, [firebaseUser?.uid]);

  const navbarSkeleton = (
    <>
      <div className="lg:hidden sticky top-0 z-50 border-b-0 bg-white">
        <div className="flex items-center gap-2 px-2 py-2 sm:gap-3 sm:px-3 sm:py-2.5">
          <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
          <div className="h-7 w-[72px] animate-pulse rounded-md bg-slate-300 sm:w-24" />
          <div className="h-9 flex-1 animate-pulse rounded-full bg-slate-200" />
          <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200" />
        </div>
      </div>

      <div className="relative z-50 hidden overflow-hidden border-b-0 bg-white lg:block">
        <div className="flex h-9 items-center justify-between px-6">
          <div className="h-3 w-16 animate-pulse rounded-full bg-slate-200" />
          <div className="h-3 w-24 animate-pulse rounded-full bg-slate-200" />
          <div className="h-3 w-28 animate-pulse rounded-full bg-slate-200" />
        </div>
        <div className={`${NAVBAR_CONTAINER_CLASS} flex items-center gap-3 py-3 lg:gap-4`} style={getNavbarContainerStyle(navbarAppearance.navbarMaxWidth)}>
          <div className="h-10 w-[120px] shrink-0 animate-pulse rounded-md bg-slate-200 xl:w-[160px]" />
          <div className="mx-auto hidden h-4 w-64 animate-pulse rounded-full bg-slate-200 xl:block" />
          <div className="flex shrink-0 items-center gap-2">
            <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
          </div>
        </div>
      </div>
    </>
  );

  const desktopCategoriesDropdown = categoriesDropdownOpen ? (
    <div
      ref={categoriesDropdownPanelRef}
      className="absolute start-0 top-full z-[120] pt-2"
      onMouseEnter={openCategoriesDropdown}
    >
      <OutdoorCampingMenu
        isArabic={storefrontLanguage === 'ar'}
        onNavigate={closeCategoriesDropdownNow}
      />
    </div>
  ) : null;

  const renderDesktopNavbarItem = (itemId) => {
    if (itemId === 'logo') {
      return (
        <div
          className="flex min-w-0 shrink-0 items-center gap-2"
          style={{ marginInlineEnd: `${Number(navbarAppearance.logoGap) || 0}px` }}
        >
          {isHomePage && (
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-full transition"
            >
              {mobileMenuOpen ? <X size={24} className="text-gray-900" /> : <Menu size={24} className="text-gray-900" />}
            </button>
          )}
          <Link
            href="/"
            onClick={handleLogoNavigation}
            className="flex h-full flex-shrink-0 items-center gap-2 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          >
            {renderNavbarLogoImage({
              className: 'block h-8 w-auto max-w-[7rem] object-contain xl:h-[52px] xl:max-w-[10rem]',
              priority: true,
              panel: false,
            })}
          </Link>
        </div>
      );
    }

    if (itemId === 'location') {
      return (
        <button
          type="button"
          onClick={handleDeliveryLocationClick}
          className="flex max-w-[148px] flex-col items-start rounded-sm px-1 py-0.5 text-white transition hover:bg-white/10"
          aria-label={`${t('navbar.deliverTo')} ${selectedDeliveryLabel}`}
        >
          <span className="ps-[16px] text-[11px] font-normal leading-none text-white/75">
            {t('navbar.deliverTo')}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-0.5">
            <MapPin size={14} strokeWidth={2.25} className="shrink-0" aria-hidden="true" />
            <span className="truncate text-[13px] font-bold leading-none">
              {selectedDeliveryLabel}
            </span>
          </span>
        </button>
      );
    }

    if (itemId === 'departments') {
      const tabClass = (active) =>
        `inline-flex items-center gap-1 rounded-full px-3 py-2 text-[14px] transition hover:bg-white/10 ${
          active ? 'font-semibold text-[#E2C56A]' : 'font-medium text-white/90 hover:text-white'
        }`;
      const pageLinks = [
        { href: '/', label: t('navbar.home'), active: pathname === '/' },
        { href: '/contact-us', label: t('navbar.contactUs'), active: pathname === '/contact-us' },
        { href: '/offers', label: t('navbar.hotDeals'), active: pathname === '/offers' || pathname.startsWith('/offers/') },
      ];
      return (
        <div className="relative flex items-center gap-1" ref={categoriesTriggerRef}>
          <Link href="/" className={tabClass(pageLinks[0].active)}>
            {pageLinks[0].label}
          </Link>
          <button
            type="button"
            aria-expanded={categoriesDropdownOpen}
            aria-haspopup="true"
            onClick={() => {
              if (categoriesDropdownOpen) closeCategoriesDropdownNow();
              else openCategoriesDropdown();
            }}
            className={tabClass(categoriesDropdownOpen)}
          >
            {t('navbar.categories')}
            <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
          {pageLinks.slice(1).map((link) => (
            <Link key={link.href} href={link.href} className={tabClass(link.active)}>
              {link.label}
            </Link>
          ))}
          {desktopCategoriesDropdown}
        </div>
      );
    }

    if (itemId === 'deals') {
      return renderTodaysDealsButton({ variant: 'desktop' });
    }

    if (itemId === 'categories') {
      return (
        <div
          ref={categoriesTriggerRef}
          className="relative shrink-0"
          onMouseEnter={openCategoriesDropdown}
        >
          <button
            type="button"
            aria-expanded={categoriesDropdownOpen}
            aria-haspopup="true"
            onClick={() => {
              if (categoriesDropdownOpen) closeCategoriesDropdownNow()
              else openCategoriesDropdown()
            }}
            className={`inline-flex items-center gap-1.5 bg-transparent font-medium leading-none transition hover:opacity-90 ${categoriesAppearance.animationClass || ''}`}
            data-font={categoriesAppearance.fontId || 'inherit'}
            style={{
              ...categoriesAppearance.style,
              minHeight: 44,
              height: 44,
              ...(String(categoriesAppearance.style?.backgroundColor || '').toLowerCase() === 'transparent'
                ? { backgroundColor: 'transparent', background: 'transparent' }
                : {}),
            }}
          >
            <span style={{ textTransform: 'none' }}>
              {getNavbarCategoriesButtonLabel(navbarAppearance, storefrontLanguage, t('navbar.categories'))}
            </span>
            <ChevronDown
              size={categoriesAppearance.chevronSize || 13}
              strokeWidth={2.4}
              className="shrink-0"
              style={{ color: categoriesAppearance.textColor || 'currentColor' }}
              aria-hidden="true"
            />
          </button>
          {desktopCategoriesDropdown}
        </div>
      );
    }

    if (itemId === 'search') {
      return (
        <div className="relative min-w-0 w-full">
            <form onSubmit={handleSearch} className="w-full">
              <div className="flex h-10 w-full min-w-0 items-center rounded-md bg-[#F2F5F5] px-3">
                <button type="submit" aria-label={t('navbar.searchSubmit')} className="inline-flex shrink-0 text-slate-500">
                  <Search size={16} strokeWidth={2} />
                </button>
                <input
                  type="text"
                  placeholder={t('navbar.searchProduct')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onPaste={handleSearchImagePaste}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                  className="min-w-0 flex-1 bg-transparent px-2 text-[14px] leading-none text-slate-900 outline-none placeholder:text-slate-500"
                />
              </div>
            </form>
            {renderSearchSuggestionsDropdown(
              'absolute left-0 right-0 top-full z-[80] mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl',
            )}
        </div>
      );
    }

    if (itemId === 'account') {
      return firebaseUser ? (
        <div className="flex items-center">
          <div className="relative" ref={userDropdownRef}>
            {renderAccountMenuTrigger({
              signedIn: true,
              onClick: () => setUserDropdownOpen((prev) => !prev),
              tone: 'light',
              variant: 'icon',
              withCaption: true,
            })}
            {userDropdownOpen && (
              <div className="absolute right-0 top-12 min-w-[220px] bg-white border border-gray-200 rounded-lg shadow-lg z-50 py-2">
                {isSeller && (
                  <button
                    className="block w-full text-left px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm"
                    onClick={() => router.push('/store')}
                  >
                    {t('navbar.sellerDashboard')}
                  </button>
                )}
                <Link href="/dashboard/profile" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.profile')}</Link>
                <Link href="/dashboard/security" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.security')}</Link>
                <Link href="/dashboard/orders" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.orders')}</Link>
                <Link href="/track-order" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.trackOrder')}</Link>
                {storefrontWalletEnabled ? (
                  <Link href="/wallet" className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>
                    <Image src={WalletIcon} alt="" width={18} height={18} className="shrink-0 object-contain" aria-hidden="true" />
                    <span>{walletCoins > 0 ? formatWalletAmount(walletCoins) : t('navbar.wallet')}</span>
                  </Link>
                ) : null}
                <Link href="/dashboard/wishlist" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.wishlist')}</Link>
                <Link href="/dashboard/addresses" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.addresses')}</Link>
                <div className="my-1 border-t border-gray-200" />
                <Link href="/dashboard/settings" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition text-sm" onClick={() => setUserDropdownOpen(false)}>{t('navbar.accountSettings')}</Link>
                <button
                  className="block w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 transition text-sm font-medium"
                  onClick={() => openSignOutConfirm('desktop')}
                >
                  {t('navbar.signOut')}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        renderAccountMenuTrigger({
          signedIn: false,
          onClick: () => {
            setSignInMode('login');
            setSignInOpen(true);
          },
          tone: 'light',
          variant: 'icon',
          withCaption: true,
        })
      );
    }

    if (itemId === 'orders') {
      if (!navActionsVisibility.orders) return null;
      return renderLabeledNavAction({
        href: '/dashboard/orders',
        onClick: handleOrdersClick,
        icon: Package,
        label: t('navbar.orders'),
        stacked: t('navbar.returns'),
        ariaLabel: t('navbar.orders'),
        tone: 'light',
      });
    }

    if (itemId === 'wishlist') {
      if (!navActionsVisibility.wishlist) return null;
      return renderLabeledNavAction({
        href: firebaseUser ? '/dashboard/wishlist' : '/wishlist',
        icon: HeartIcon,
        label: t('navbar.wishlist'),
        badgeCount: wishlistCount,
        ariaLabel: t('navbar.wishlist'),
        tone: 'light',
        iconAboveLabel: true,
        flyTarget: true,
      });
    }

    if (itemId === 'cart') {
      if (!navActionsVisibility.cart) return null;
      return renderLabeledNavAction({
        onClick: handleCartClick,
        icon: NavbarCartIcon,
        label: t('navbar.cart'),
        badgeCount: isClient ? cartCount : 0,
        ariaLabel: t('navbar.cart'),
        tone: 'light',
        iconAboveLabel: true,
      });
    }

    if (itemId === 'phone') {
      if (!navActionsVisibility.phone) return null;
      const phone = resolveNavbarPhone(navbarPhone, storefrontLanguage);
      return (
        <a
          href={phone.tel}
          dir="ltr"
          className="relative inline-flex shrink-0 items-center gap-1.5 px-1 py-1 text-white transition hover:opacity-85"
          aria-label={`${phone.displayLabel || t('navbar.support')} ${phone.number}`}
        >
          <Phone size={18} strokeWidth={1.7} aria-hidden="true" />
          <span className="hidden min-w-0 flex-col leading-[1.05] xl:flex">
            <span className="text-[13px] font-bold tabular-nums leading-none" dir="ltr">
              {phone.short}
            </span>
            {phone.displayLabel ? (
              <span className="mt-0.5 whitespace-nowrap text-[10px] font-medium leading-none text-white/75">
                {phone.displayLabel}
              </span>
            ) : null}
          </span>
        </a>
      );
    }

    if (itemId === 'language') {
      if (!navActionsVisibility.language) return null;
      return (
        <StorefrontLanguageMarketSwitch
          initialLanguage={storefrontLanguage}
          tone="onDark"
          appearance={navbarLanguage}
        />
      );
    }

    const extraButton = desktopExtraButtons.find((button) => button.id === itemId);
    if (!extraButton) return null;
    const extraAppearance = getOffersNavButtonAppearance(
      applyUnifiedNavbarText(extraButton.style, navbarAppearance),
      'desktop',
    );
    const extraClass = `inline-flex shrink-0 items-center gap-1 leading-none tracking-[0.04em] transition hover:opacity-90 ${extraAppearance.animationClass || ''}`;
    if (extraButton.kind === 'dropdown' && extraButton.items?.length) {
      return (
        <div className="group relative">
          <button
            type="button"
            className={extraClass}
            data-font={extraAppearance.fontId || 'inherit'}
            style={extraAppearance.style}
            aria-haspopup="menu"
          >
            {extraButton.displayLabel}
            <ChevronDown size={14} className="opacity-80" />
          </button>
          <div className="invisible absolute start-0 top-full z-[80] min-w-[200px] pt-2 group-hover:visible">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-slate-900 shadow-xl">
              {extraButton.items.map((entry) => (
                <Link
                  key={entry.id}
                  href={toBrandCategoryHref(entry.link || '/offers')}
                  className="block px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  {entry.displayLabel}
                </Link>
              ))}
            </div>
          </div>
        </div>
      );
    }
    return (
      <Link
        href={/^#(page|brand|category|product)$/.test(extraButton.link || '') ? '/offers' : toBrandCategoryHref(extraButton.link || '/offers')}
        className={extraClass}
        data-font={extraAppearance.fontId || 'inherit'}
        style={extraAppearance.style}
      >
        {extraButton.displayLabel}
      </Link>
    );
  };

  return (
    <>
      {navbarAppearanceLoading ? navbarSkeleton : (
        <>
      {/* Mobile Header */}
      <nav
        data-storefront-navbar
        className={`relative sticky top-0 z-50 min-h-[3.25rem] border-b-0 bg-white transition-shadow duration-300 lg:hidden ${navScrolled ? 'shadow-[0_10px_28px_rgba(5,9,13,0.08)]' : ''}`}
        style={{
          backgroundColor: mobileNavbarBackgroundColor,
        }}
      >
        <div
          className="relative z-10 flex min-w-0 items-center px-3 py-2.5 sm:px-4 sm:py-3"
          style={{ gap: `${Number(navbarAppearance.mobileItemGap) || 0}px` }}
        >
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${mobileNavbarControlClass}`}
              aria-label={mobileMenuOpen ? t('navbar.closeMenu') : t('navbar.openMenu')}
              data-wishlist-fly-fallback="true"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <Link
              href="/"
              onClick={handleLogoNavigation}
              className="-ms-1 flex shrink-0 items-center outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0"
            >
              {renderNavbarLogoImage({
                className: 'block h-7 w-auto max-w-[6.25rem] object-contain sm:h-8 sm:max-w-[7.25rem] md:h-9 md:max-w-[8rem]',
                priority: true,
                panel: false,
              })}
            </Link>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-1.5">
          <form onSubmit={handleSearch} className="relative z-[70] ms-1.5 min-w-0 flex-1 sm:ms-2">
            <div className="flex h-9 min-w-0 items-center gap-0.5 rounded-full border border-[#E6E6E6] bg-[#F7F7F7] py-0.5 pl-3 pr-0.5 sm:h-10 sm:gap-1 sm:pl-4 sm:pr-1 md:h-11">
              <input
                ref={mobileSearchInputRef}
                type="text"
                enterKeyHint="search"
                placeholder={customSearchPlaceholder || searchPlaceholder || t('navbar.searchFragrances')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onPaste={handleSearchImagePaste}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                className="h-full min-w-0 flex-1 appearance-none bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 md:text-base"
                style={{ colorScheme: 'light', WebkitAppearance: 'none' }}
              />
              {search.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400"
                  aria-label={t('navbar.clearSearch')}
                >
                  <X size={14} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => openImageSearch()}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 sm:h-8 sm:w-8"
                aria-label={t('navbar.imageSearch')}
              >
                <Camera size={16} />
              </button>
              <button
                type="submit"
                aria-label={t('navbar.searchSubmit')}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-white sm:h-8 sm:w-8"
              >
                <Search size={15} strokeWidth={2.5} />
              </button>
            </div>
            {renderSearchSuggestionsDropdown(
              'absolute left-0 right-0 top-full z-[80] mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl',
            )}
          </form>
          {navActionsVisibility.phone ? (() => {
            const phone = resolveNavbarPhone(navbarPhone, storefrontLanguage);
            const mobilePhoneClass = mobileNavbarUsesBrandColor
              ? 'text-white hover:bg-white/12'
              : 'text-gray-900 hover:bg-gray-100';
            return (
              <a
                href={phone.tel}
                dir="ltr"
                className={`inline-flex h-9 shrink-0 flex-col items-center justify-center rounded-md px-1 transition ${mobilePhoneClass}`}
                aria-label={`${phone.displayLabel || t('navbar.support')} ${phone.number}`}
              >
                <Phone size={16} strokeWidth={1.7} aria-hidden="true" />
                {phone.displayLabel ? (
                  <span className="mt-0.5 hidden text-[8px] font-semibold leading-none min-[380px]:block">
                    {phone.displayLabel}
                  </span>
                ) : null}
              </a>
            );
          })() : null}
          {/* Account, wishlist, and cart stay in the menu / bottom nav so the
              mobile top bar stays the same on every page: menu, logo, search, phone. */}
          </div>
        </div>
      </nav>

      {/* Original Full Navbar (Desktop only) */}
      <div
        data-storefront-navbar
        className={`sticky top-0 z-[60] hidden overflow-visible bg-white transition-shadow duration-300 lg:block ${navScrolled ? 'shadow-[0_8px_24px_rgba(15,23,42,0.06)]' : ''}`}
        onMouseLeave={categoriesDropdownOpen ? closeCategoriesDropdown : undefined}
      >
      <nav
        className="relative overflow-visible border-b-0 bg-white text-[#1A1A1A]"
        style={{ backgroundColor: desktopNavbarBackgroundColor }}
      >
      <div className="border-b border-[#DDD2C2] bg-[#F3EBDD]">
        <div className={`relative flex h-9 min-w-0 items-center ${DESKTOP_HEADER_CONTAINER_CLASS}`}>
          <div className="flex items-center gap-3 text-[#1C3A2A]">
            {(headerSocialLinks.length ? headerSocialLinks : [
              { id: 'facebook', url: 'https://www.facebook.com/share/1QjNPAyGay/?mibextid=wwXIfr' },
              { id: 'instagram', url: 'https://www.instagram.com/hamody__uae/?hl=en' },
            ]).map((item) => {
              const Icon = item.id === 'instagram' ? Instagram : Facebook;
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.id}
                  className="inline-flex h-6 w-6 items-center justify-center transition hover:opacity-70"
                >
                  <Icon size={14} strokeWidth={1.7} />
                </a>
              );
            })}
          </div>
          <p className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#1C3A2A]">
            {t('navbar.madeInUae')}
          </p>
          <div className="ms-auto flex items-center gap-3">
            {navActionsVisibility.language ? (
              <StorefrontLanguageMarketSwitch
                initialLanguage={storefrontLanguage}
                tone="onLight"
                appearance={navbarLanguage}
              />
            ) : null}
            <Link
              href="/contact-us"
              className="inline-flex h-7 items-center rounded-full border border-[#C9BBA8] bg-white px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1C3A2A] transition hover:border-[#1C3A2A]"
            >
              {t('navbar.contactUs')}
            </Link>
          </div>
        </div>
      </div>
      <div
        className={`relative z-10 min-w-0 ${DESKTOP_HEADER_CONTAINER_CLASS}`}
        onMouseLeave={openHeaderTabId ? closeHeaderTabMenuSoon : undefined}
      >
        <div className="grid h-[4.5rem] min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-4 xl:h-20">
          <div className="flex min-w-0 items-center justify-self-start">{renderDesktopNavbarItem('logo')}</div>
          <nav
            aria-label="Primary"
            className="flex h-full max-w-[min(70vw,860px)] items-center justify-center gap-3 overflow-x-auto lg:gap-5 xl:gap-8"
          >
            {headerTabs.map((tab) => {
              const tabId = tab.id || tab.href;
              const category = tab.categoryId
                ? categories.find((item) => getCategoryRecordId(item) === tab.categoryId)
                : null;
              const savedLabel = storefrontLanguage === 'ar'
                ? String(tab.labelAr || '').trim()
                : String(tab.label || '').trim();
              const fallbackLabel = tab.href === '/' && (!tab.label || tab.label === 'Home')
                ? t('navbar.home')
                : getNavbarHeaderTabLabel(tab, storefrontLanguage, category);
              const label = tab.href === '/' && (!tab.label || tab.label === 'Home')
                ? t('navbar.home')
                : (savedLabel || fallbackLabel);
              const active = isNavbarHeaderTabActive(tab, pathname);
              const menu = headerTabMenus[tabId];
              const menuOpen = Boolean(menu) && openHeaderTabId === tabId;
              return (
                <Link
                  key={tabId}
                  href={tab.href}
                  aria-expanded={menu ? menuOpen : undefined}
                  aria-haspopup={menu ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (menu) openHeaderTabMenu(tabId);
                    else closeHeaderTabMenuNow();
                  }}
                  onFocus={() => {
                    if (menu) openHeaderTabMenu(tabId);
                    else closeHeaderTabMenuNow();
                  }}
                  onClick={closeHeaderTabMenuNow}
                  className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap border-b text-[13px] font-medium leading-none tracking-[0.01em] transition hover:text-black xl:text-[14px] ${
                    active || menuOpen ? 'border-black text-black' : 'border-transparent text-[#3A3A3A]'
                  }`}
                >
                  <bdi dir={getContentDirection(label)} className="leading-none">{label}</bdi>
                  {menu ? (
                    <ChevronDown
                      size={12}
                      strokeWidth={2}
                      className={`shrink-0 transition ${menuOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="flex shrink-0 items-center justify-self-end gap-1 text-[#1A1A1A]">
            <button
              type="button"
              onClick={() => setDesktopSearchOpen((open) => !open)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-black/5"
              aria-label={t('navbar.searchSubmit')}
              aria-expanded={desktopSearchOpen}
            >
              {desktopSearchOpen ? <X size={22} strokeWidth={1.75} /> : <Search size={22} strokeWidth={1.75} />}
            </button>
            {navActionsVisibility.wishlist ? renderLabeledNavAction({
              href: firebaseUser ? '/dashboard/wishlist' : '/wishlist',
              icon: HeartIcon,
              label: t('navbar.wishlist'),
              badgeCount: wishlistCount,
              ariaLabel: t('navbar.wishlist'),
              tone: 'dark',
              iconOnly: true,
              flyTarget: true,
            }) : null}
            {firebaseUser ? (
              <div className="relative" ref={userDropdownRef}>
                {renderAccountMenuTrigger({
                  signedIn: true,
                  onClick: () => setUserDropdownOpen((prev) => !prev),
                  tone: 'dark',
                  variant: 'icon',
                })}
                {userDropdownOpen && (
                  <div className="absolute end-0 top-12 z-50 min-w-[220px] rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
                    {isSeller && (
                      <button
                        className="block w-full px-4 py-2 text-left text-sm text-gray-700 transition hover:bg-gray-100"
                        onClick={() => router.push('/store')}
                      >
                        {t('navbar.sellerDashboard')}
                      </button>
                    )}
                    <Link href="/dashboard/profile" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.profile')}</Link>
                    <Link href="/dashboard/security" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.security')}</Link>
                    <Link href="/dashboard/orders" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.orders')}</Link>
                    <Link href="/track-order" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.trackOrder')}</Link>
                    {storefrontWalletEnabled ? (
                      <Link href="/wallet" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>
                        <Image src={WalletIcon} alt="" width={18} height={18} className="shrink-0 object-contain" aria-hidden="true" />
                        <span>{walletCoins > 0 ? formatWalletAmount(walletCoins) : t('navbar.wallet')}</span>
                      </Link>
                    ) : null}
                    <Link href="/dashboard/wishlist" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.wishlist')}</Link>
                    <Link href="/dashboard/addresses" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.addresses')}</Link>
                    <div className="my-1 border-t border-gray-200" />
                    <Link href="/dashboard/settings" className="block px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100" onClick={() => setUserDropdownOpen(false)}>{t('navbar.accountSettings')}</Link>
                    <button
                      className="block w-full px-4 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                      onClick={() => openSignOutConfirm('desktop')}
                    >
                      {t('navbar.signOut')}
                    </button>
                  </div>
                )}
              </div>
            ) : renderAccountMenuTrigger({
              signedIn: false,
              onClick: () => {
                setSignInMode('login');
                setSignInOpen(true);
              },
              tone: 'dark',
              variant: 'icon',
            })}
            {navActionsVisibility.cart ? renderLabeledNavAction({
              onClick: handleCartClick,
              icon: NavbarCartIcon,
              label: t('navbar.cart'),
              badgeCount: isClient ? cartCount : 0,
              ariaLabel: t('navbar.cart'),
              tone: 'dark',
              iconOnly: true,
            }) : null}
          </div>
        </div>
        {desktopSearchOpen ? (
          <div className="relative pb-3">
            <form onSubmit={handleSearch} className="mx-auto w-full max-w-xl">
              <div className="flex h-11 items-center rounded-full border border-[#E4E4E4] bg-[#F7F7F7] px-4">
                <Search size={16} strokeWidth={1.8} className="shrink-0 text-[#6B6B6B]" />
                <input
                  ref={desktopSearchInputRef}
                  type="text"
                  placeholder={t('navbar.searchProduct')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onPaste={handleSearchImagePaste}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                  className="min-w-0 flex-1 bg-transparent px-2 text-sm text-slate-900 outline-none placeholder:text-slate-500"
                />
              </div>
            </form>
            {renderSearchSuggestionsDropdown(
              'absolute left-1/2 top-full z-[80] mt-1 w-full max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl',
            )}
          </div>
        ) : null}
        {openHeaderTabId && headerTabMenus[openHeaderTabId] ? (
          <NavbarHeaderMegaMenu
            menu={headerTabMenus[openHeaderTabId]}
            shopAllLabel={t('navbar.shopAll')}
            exploreLabel={t('navbar.explore')}
            onNavigate={closeHeaderTabMenuNow}
            onMouseEnter={() => openHeaderTabMenu(openHeaderTabId)}
            onMouseLeave={closeHeaderTabMenuSoon}
          />
        ) : null}
      </div>
      </nav>
      </div>
      {openHeaderTabId ? (
        <button
          type="button"
          aria-label={t('navbar.closeMenu')}
          className="fixed inset-0 z-[55] hidden bg-black/25 lg:block"
          onClick={closeHeaderTabMenuNow}
        />
      ) : null}



        {/* Mobile Overlay Menu */}
        {mobileMenuOpen && (
          <div
            data-storefront-navbar
            className="lg:hidden fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => {
              setMobileMenuOpen(false);
              setMobileExpandedCategoryId(null);
            }}
          >
            <div
              className={`absolute top-0 ${storefrontLanguage === 'ar' ? 'right-0' : 'left-0'} flex h-full w-[86%] max-w-sm flex-col overflow-hidden bg-[#f7f8fa] shadow-2xl`}
              onClick={(e) => e.stopPropagation()}
              style={{ animation: storefrontLanguage === 'ar' ? 'slideInRight 0.28s ease-out' : 'slideInLeft 0.28s ease-out' }}
              dir={storefrontLanguage === 'ar' ? 'rtl' : 'ltr'}
            >
              <div className="shrink-0 border-b border-slate-200 bg-white px-4 pb-3 pt-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <button type="button" onClick={handleLogoNavigation} className="flex min-w-0 items-center outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0">
                    {renderNavbarLogoImage({
                      className: 'block h-12 w-auto max-w-[168px] object-contain',
                      style: { height: '48px', width: 'auto' },
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setMobileExpandedCategoryId(null);
                    }}
                    className="rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200"
                    aria-label={t('navbar.closeMenu')}
                  >
                    <X size={18} />
                  </button>
                </div>

                {firebaseUser === undefined ? null : !firebaseUser ? (
                  <button
                    type="button"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C8F404] px-4 py-3 text-sm font-semibold text-[#05090D] transition hover:bg-[#ADD300]"
                    onClick={() => {
                      setSignInOpen(true);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <User className="h-4 w-4" />
                    <span>{t('navbar.login')} / {t('navbar.signUp')}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                    {firebaseUser.photoURL ? (
                      <img
                        src={firebaseUser.photoURL}
                        alt=""
                        width={40}
                        height={40}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C8F404] text-sm font-bold text-[#05090D]">
                        {firebaseUser.displayName?.[0]?.toUpperCase() || firebaseUser.email?.[0]?.toUpperCase() || 'U'}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        Hi, {getUserGreetingName(firebaseUser)}
                      </p>
                      {storefrontWalletEnabled && walletCoins > 0 ? (
                        <Link
                          href="/wallet"
                          className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                          onClick={() => setMobileMenuOpen(false)}
                        >
                          <Image src={WalletIcon} alt="" width={14} height={14} className="object-contain" aria-hidden="true" />
                          <span>{formatWalletAmount(walletCoins)}</span>
                        </Link>
                      ) : (
                        <p className="text-xs text-slate-500">{t('navbar.account')}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
                {firebaseUser ? (
                  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <p className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      {t('navbar.account')}
                    </p>
                    <div className="divide-y divide-slate-100">
                      <Link href="/dashboard/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <User size={17} className="text-slate-500" />
                        <span>{t('navbar.profile')}</span>
                      </Link>
                      <Link href="/dashboard/security" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <Shield size={17} className="text-slate-500" />
                        <span>{t('navbar.security')}</span>
                      </Link>
                      <Link href="/dashboard/orders" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <Package size={17} className="text-slate-500" />
                        <span>{t('navbar.myOrders')}</span>
                      </Link>
                      <Link href="/track-order" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <Package size={17} className="text-slate-500" />
                        <span>{t('navbar.trackOrder')}</span>
                      </Link>
                      <Link href="/browse-history" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <History size={17} className="text-slate-500" />
                        <span>{t('navbar.browseHistory')}</span>
                      </Link>
                    </div>
                  </section>
                ) : null}

                {firebaseUser ? null : storefrontWalletEnabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSignInMode('register');
                      setSignInOpen(true);
                      setMobileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
                  >
                    <Image src={WalletIcon} alt="" width={18} height={18} className="object-contain" aria-hidden="true" />
                    <span>{t('navbar.wallet')}</span>
                  </button>
                ) : null}

                {navMenuEnabled ? (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <p className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    <Grid3x3 size={13} />
                    {getNavbarCategoriesButtonLabel(navbarAppearance, storefrontLanguage, t('navbar.categories'))}
                  </p>
                  {mobileDrawerMenuItems.length === 0 ? (
                    <p className="px-4 py-4 text-sm text-slate-500">No categories yet</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {mobileDrawerMenuItems.map((item) => {
                        const itemId = String(item?.categoryId || item?.link || item?.name || '').trim();
                        const children = Array.isArray(item?.megaMenu?.links) ? item.megaMenu.links.filter((child) => String(child?.name || '').trim()) : [];
                        const expanded = mobileExpandedCategoryId === itemId;
                        const href = toBrandCategoryHref(normalizeStorefrontCategoryHref(item?.link || '#'));
                        const label = String(item?.name || '').trim();
                        return (
                          <div key={itemId || label}>
                            <div className="flex items-center">
                              <Link
                                href={href}
                                onClick={() => setMobileMenuOpen(false)}
                                className="min-w-0 flex-1 px-4 py-3 text-start text-sm font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                <bdi dir={getContentDirection(label)}>
                                  {label}
                                </bdi>
                              </Link>
                              {children.length > 0 ? (
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={() => setMobileExpandedCategoryId(expanded ? null : itemId)}
                                  className="px-4 py-3 text-slate-500 hover:bg-slate-50"
                                >
                                  <ChevronDown size={16} className={`transition ${expanded ? 'rotate-180' : ''}`} />
                                </button>
                              ) : null}
                            </div>
                            {expanded && children.length > 0 ? (
                              <div className="space-y-0.5 bg-slate-50 px-3 pb-3">
                                {children.map((child) => {
                                  const childLabel = String(child?.name || '').trim();
                                  const childHref = toBrandCategoryHref(normalizeStorefrontCategoryHref(child?.link || '#'));
                                  const grandchildren = Array.isArray(child?.children)
                                    ? child.children.filter((entry) => String(entry?.name || '').trim())
                                    : [];
                                  return (
                                    <div key={child?.categoryId || child?.link || childLabel}>
                                      <Link
                                        href={childHref}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-white"
                                      >
                                        <bdi dir={getContentDirection(childLabel)}>
                                          {childLabel}
                                        </bdi>
                                      </Link>
                                      {grandchildren.map((grandchild) => {
                                        const grandchildLabel = String(grandchild?.name || '').trim();
                                        const grandchildHref = toBrandCategoryHref(normalizeStorefrontCategoryHref(grandchild?.link || '#'));
                                        return (
                                          <Link
                                            key={grandchild?.categoryId || grandchild?.link || grandchildLabel}
                                            href={grandchildHref}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="block rounded-xl px-5 py-1.5 text-sm text-slate-600 hover:bg-white"
                                          >
                                            <bdi dir={getContentDirection(grandchildLabel)}>
                                              {grandchildLabel}
                                            </bdi>
                                          </Link>
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                ) : null}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <p className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {t('navbar.shopOptions')}
                  </p>
                  <div className="divide-y divide-slate-100">
                    {headerTabs.map((tab) => {
                      const category = tab.categoryId
                        ? categories.find((item) => getCategoryRecordId(item) === tab.categoryId)
                        : null;
                      const savedLabel = storefrontLanguage === 'ar'
                        ? String(tab.labelAr || '').trim()
                        : String(tab.label || '').trim();
                      const fallbackLabel = tab.href === '/' && (!tab.label || tab.label === 'Home')
                        ? t('navbar.home')
                        : getNavbarHeaderTabLabel(tab, storefrontLanguage, category);
                      const label = tab.href === '/' && (!tab.label || tab.label === 'Home')
                        ? t('navbar.home')
                        : (savedLabel || fallbackLabel);
                      return (
                        <Link
                          key={tab.id || tab.href}
                          href={tab.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <bdi dir={getContentDirection(label)}>{label}</bdi>
                        </Link>
                      );
                    })}
                    <Link href="/offers" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                      <span>{t('navbar.hotDeals')}</span>
                    </Link>
                    <Link href="/top-selling" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                      <Flame size={17} className="text-[#5E6870]" />
                      <span>{t('navbar.topSellingItems')}</span>
                    </Link>
                    <Link href="/new" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                      <Sparkles size={17} className="text-[#5E6870]" />
                      <span>{t('navbar.newArrivals')}</span>
                    </Link>
                    <Link href="/5-star-rated" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                      <StarIcon size={17} className="text-[#C8F404]" fill="currentColor" />
                      <span>{t('navbar.fiveStarRated')}</span>
                    </Link>
                    {navActionsVisibility.wishlist ? (
                    <Link
                      href={firebaseUser ? '/dashboard/wishlist' : '/wishlist'}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                      data-wishlist-fly-target="true"
                    >
                      <span className="flex items-center gap-3">
                        <Heart size={17} className="text-[#5E6870]" />
                        <span>{t('navbar.wishlist')}</span>
                      </span>
                      {wishlistCount > 0 ? (
                        <span className="rounded-full bg-[#C8F404] px-2 py-0.5 text-[11px] font-bold text-[#05090D]">{wishlistCount}</span>
                      ) : null}
                    </Link>
                    ) : null}
                    {navActionsVisibility.cart ? (
                    <Link
                      href="/cart"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-3">
                        <NavbarCartIcon size={17} className="text-gray-900" />
                        <span>{t('navbar.cart')}</span>
                      </span>
                      {isClient && cartCount > 0 ? (
                        <span className="rounded-full bg-[#C8F404] px-2 py-0.5 text-[11px] font-bold text-[#05090D]">{cartCount}</span>
                      ) : null}
                    </Link>
                    ) : null}
                    {isSeller && navActionsVisibility.store ? (
                      <Link href="/store" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
                        <span className="rounded-full bg-[#C8F404] px-2 py-0.5 text-[10px] font-bold uppercase text-[#05090D]">Seller</span>
                        <span>{t('navbar.dashboard')}</span>
                      </Link>
                    ) : null}
                  </div>
                </section>

                {navActionsVisibility.language ? (
                  <StorefrontLanguageMarketSwitch
                    initialLanguage={storefrontLanguage}
                    appearance={navbarLanguage}
                    variant="inline"
                    open={mobileLanguageOpen}
                    onOpenChange={setMobileLanguageOpen}
                  />
                ) : null}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <p className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {t('navbar.support')}
                  </p>
                  <div className="divide-y divide-slate-100">
                    <Link href="/faq" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">{t('navbar.faq')}</Link>
                    <Link href="/support" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">{t('navbar.support')}</Link>
                    <Link href="/terms-and-conditions" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">{t('navbar.termsAndConditions')}</Link>
                    <Link href="/privacy-policy" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">{t('navbar.privacyPolicy')}</Link>
                    <Link href="/return-policy" onClick={() => setMobileMenuOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">{t('navbar.returnPolicy')}</Link>
                  </div>
                </section>

                {firebaseUser ? (
                  <button
                    type="button"
                    className="w-full rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                    onClick={() => openSignOutConfirm('mobile')}
                  >
                    {t('navbar.signOut')}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}


          {signOutConfirmOpen && (
            <div className="fixed inset-0 z-[10001] flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
                onClick={() => {
                  if (signingOut) return;
                  setSignOutConfirmOpen(false);
                  setSignOutAllDevices(false);
                }}
              />
              <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="absolute -left-12 -top-16 h-48 w-48 bg-rose-400/25 blur-3xl" />
                <div className="absolute -right-12 -bottom-16 h-48 w-48 bg-amber-300/25 blur-3xl" />
                <div className="relative p-6">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                    <LogOut size={26} />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 text-center">{t('navbar.readyToSignOut')}</h3>
                  <p className="mt-2 text-sm text-slate-600 text-center">{t('navbar.saveCartWishlist')}</p>
                  <label className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={signOutAllDevices}
                      disabled={signingOut}
                      onChange={(e) => setSignOutAllDevices(e.target.checked)}
                    />
                    <span>
                      Sign out of all devices
                      <span className="block text-xs text-slate-500">
                        Ends sessions everywhere and invalidates refresh tokens.
                      </span>
                    </span>
                  </label>
                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition disabled:opacity-60"
                      disabled={signingOut}
                      onClick={() => {
                        setSignOutConfirmOpen(false);
                        setSignOutAllDevices(false);
                      }}
                    >
                      {t('navbar.staySignedIn')}
                    </button>
                    <button
                      type="button"
                      className="w-full rounded-xl bg-[#05090D] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#05090D]/30 hover:brightness-110 transition disabled:opacity-70"
                      disabled={signingOut}
                      onClick={handleSignOut}
                    >
                      {signingOut ? 'Signing out…' : t('navbar.signOut')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}


      {showSearchModal ? (
        <ImageSearchModal
          open={showSearchModal}
          initialFile={imageSearchFile}
          onClose={() => {
            setShowSearchModal(false);
            setImageSearchFile(null);
          }}
        />
      ) : null}

      {/* Sign In Modal — loaded only when opened */}
      {!firebaseUser && signInOpen ? (
        <SignInModal
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          defaultMode={signInMode}
        />
      ) : null}
      {showAddressModal && firebaseUser && (
        <AddressModal
          open={showAddressModal}
          setShowAddressModal={setShowAddressModal}
          addressList={addressList}
          selectedAddressId={selectedAddressId}
          onSelectAddress={handleDeliveryAddressSelect}
          onAddressAdded={(address) => {
            const nextId = address?._id || address?.id || null;
            if (nextId) {
              handleDeliveryAddressSelect(nextId);
            }
            dispatch(fetchAddress({ getToken: async () => firebaseUser.getIdToken() }));
          }}
          onAddressUpdated={() => {
            dispatch(fetchAddress({ getToken: async () => firebaseUser.getIdToken() }));
          }}
        />
      )}
        </>
      )}
    </>
  );
};

export default Navbar;
