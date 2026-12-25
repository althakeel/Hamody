export const STOREFRONT_LANGUAGE_KEY = 'storefrontLanguage';
export const STOREFRONT_LANGUAGE_USER_CHOSEN_KEY = 'storefrontLanguageUserChosen';
export const STOREFRONT_LANGUAGE_COOKIE = 'storefrontLanguage';
export const STOREFRONT_LANGUAGE_EVENT = 'storefront-language-change';
export const DEFAULT_STOREFRONT_LANGUAGE = 'ar';

const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

export function getContentDirection(text) {
  return ARABIC_SCRIPT.test(String(text || '')) ? 'rtl' : 'ltr';
}

const ARABIC_LANGUAGE_PATTERN = /(^|,|;)\s*ar(?:-|;|,|$)/i;
const BROWSER_ARABIC_PATTERN = /^ar(?:-|$)/i;

export function normalizeStorefrontLanguage(language) {
  if (language === 'en' || language === 'ar') return language;
  return DEFAULT_STOREFRONT_LANGUAGE;
}

export function detectLanguageFromAcceptLanguage(acceptLanguage = '') {
  return ARABIC_LANGUAGE_PATTERN.test(String(acceptLanguage || '')) ? 'ar' : DEFAULT_STOREFRONT_LANGUAGE;
}

export function browserPrefersArabic() {
  if (typeof window === 'undefined') return false;

  const browserLanguages = Array.isArray(window.navigator?.languages) && window.navigator.languages.length > 0
    ? window.navigator.languages
    : [window.navigator?.language || ''];

  return browserLanguages.some((entry) => BROWSER_ARABIC_PATTERN.test(String(entry || '')));
}

function readCookieValue(name) {
  if (typeof document === 'undefined') return null;
  const cookieMatch = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return cookieMatch?.[1] || null;
}

export function userExplicitlyChoseStorefrontLanguage() {
  if (readCookieValue(STOREFRONT_LANGUAGE_USER_CHOSEN_KEY) === '1') return true;
  if (typeof window === 'undefined') return false;

  try {
    return window.localStorage.getItem(STOREFRONT_LANGUAGE_USER_CHOSEN_KEY) === '1';
  } catch {
    return false;
  }
}

function readCookieLanguage() {
  const cookieValue = readCookieValue(STOREFRONT_LANGUAGE_COOKIE);
  return cookieValue === 'ar' || cookieValue === 'en' ? cookieValue : null;
}

function readStoredLanguage() {
  if (typeof window === 'undefined') return null;

  try {
    const savedLanguage = window.localStorage.getItem(STOREFRONT_LANGUAGE_KEY);
    return savedLanguage === 'ar' || savedLanguage === 'en' ? savedLanguage : null;
  } catch {
    return null;
  }
}

export function resolveStorefrontLanguageFromCookies(cookieStore) {
  const chosen = cookieStore?.get?.(STOREFRONT_LANGUAGE_USER_CHOSEN_KEY)?.value === '1';
  const cookieValue = cookieStore?.get?.(STOREFRONT_LANGUAGE_COOKIE)?.value;
  if (chosen && (cookieValue === 'ar' || cookieValue === 'en')) {
    return cookieValue;
  }

  return DEFAULT_STOREFRONT_LANGUAGE;
}

export function resolveStorefrontLanguage(request) {
  return resolveStorefrontLanguageFromCookies(request?.cookies);
}

export function localizeField(record, fieldName, language = 'en') {
  if (!record) return '';

  const arabicFieldName = `${fieldName}Ar`;
  if (language === 'ar' && hasText(record[arabicFieldName])) {
    return record[arabicFieldName];
  }

  return record[fieldName] ?? '';
}

export function localizeRecord(record, language = 'en', fields = []) {
  if (!record || language !== 'ar') return record;

  const localizedRecord = { ...record };
  for (const fieldName of fields) {
    const arabicFieldName = `${fieldName}Ar`;
    if (hasText(record[arabicFieldName])) {
      localizedRecord[fieldName] = record[arabicFieldName];
    }
  }

  return localizedRecord;
}

export function buildStorefrontLanguageCookie(language) {
  const safeLanguage = normalizeStorefrontLanguage(language);
  return `${STOREFRONT_LANGUAGE_COOKIE}=${safeLanguage}; path=/; max-age=31536000; SameSite=Lax`;
}

export function buildStorefrontLanguageChosenCookie() {
  return `${STOREFRONT_LANGUAGE_USER_CHOSEN_KEY}=1; path=/; max-age=31536000; SameSite=Lax`;
}

export function readPersistedStorefrontLanguage(fallback = DEFAULT_STOREFRONT_LANGUAGE) {
  if (typeof window === 'undefined') {
    return normalizeStorefrontLanguage(fallback);
  }

  // Keep Arabic unless the shopper picked a language.
  if (!userExplicitlyChoseStorefrontLanguage()) {
    return normalizeStorefrontLanguage(fallback);
  }

  const cookieLanguage = readCookieLanguage();
  const storedLanguage = readStoredLanguage();
  if (cookieLanguage) return cookieLanguage;
  if (storedLanguage) return storedLanguage;

  return normalizeStorefrontLanguage(fallback);
}

export function persistStorefrontLanguage(language, { userChosen = false, dispatchEvent = true } = {}) {
  if (typeof window === 'undefined') return normalizeStorefrontLanguage(language);

  const safeLanguage = normalizeStorefrontLanguage(language);
  const isArabic = safeLanguage === 'ar';

  try {
    window.localStorage.setItem(STOREFRONT_LANGUAGE_KEY, safeLanguage);
    if (userChosen) {
      window.localStorage.setItem(STOREFRONT_LANGUAGE_USER_CHOSEN_KEY, '1');
    }
  } catch {
    // Ignore storage write failures.
  }

  if (typeof document !== 'undefined') {
    const path = window.location?.pathname || '';
    const dashboard = path === '/store' || path.startsWith('/store/') || path === '/admin' || path.startsWith('/admin/');
    if (!dashboard) {
      document.documentElement.setAttribute('lang', isArabic ? 'ar' : 'en');
      document.documentElement.setAttribute('dir', isArabic ? 'rtl' : 'ltr');
    }
    document.cookie = buildStorefrontLanguageCookie(safeLanguage);
    if (userChosen) {
      document.cookie = buildStorefrontLanguageChosenCookie();
    }
  }

  if (dispatchEvent) {
    window.dispatchEvent(new CustomEvent(STOREFRONT_LANGUAGE_EVENT, {
      detail: { language: safeLanguage },
    }));
  }

  return safeLanguage;
}

export function getStorefrontLanguageInitScript() {
  return `(function(){try{var path=location.pathname||'';var dashboard=path==='/store'||path.indexOf('/store/')===0||path==='/admin'||path.indexOf('/admin/')===0;if(dashboard){document.documentElement.setAttribute('lang','en');document.documentElement.setAttribute('dir','ltr');return;}var LANG_KEY='${STOREFRONT_LANGUAGE_KEY}';var COOKIE_NAME='${STOREFRONT_LANGUAGE_COOKIE}';var CHOSEN_KEY='${STOREFRONT_LANGUAGE_USER_CHOSEN_KEY}';var match=document.cookie.match(new RegExp('(?:^|; )'+COOKIE_NAME+'=([^;]+)'));var chosenMatch=document.cookie.match(new RegExp('(?:^|; )'+CHOSEN_KEY+'=([^;]+)'));var saved=localStorage.getItem(LANG_KEY);var chosen=localStorage.getItem(CHOSEN_KEY)==='1'||(chosenMatch&&chosenMatch[1]==='1');var language='${DEFAULT_STOREFRONT_LANGUAGE}';if(chosen){if(match&&(match[1]==='ar'||match[1]==='en')){language=match[1];}else if(saved==='ar'||saved==='en'){language=saved;}}var isArabic=language==='ar';document.documentElement.setAttribute('lang',isArabic?'ar':'en');document.documentElement.setAttribute('dir',isArabic?'rtl':'ltr');localStorage.setItem(LANG_KEY,language);document.cookie=COOKIE_NAME+'='+language+'; path=/; max-age=31536000; SameSite=Lax';if(chosen){localStorage.setItem(CHOSEN_KEY,'1');document.cookie=CHOSEN_KEY+'=1; path=/; max-age=31536000; SameSite=Lax';}}catch(e){}})();`;
}
