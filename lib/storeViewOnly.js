import { isAdminEmail } from '@/lib/adminEmails';
import {
  SIDEBAR_ACCESS_COMPONENTS,
  getPermissionIdForHref,
  isPermissionEnabled,
} from '@/lib/storeDashboardPermissions';

const VIEW_ONLY_READ_POSTS = new Set([
  '/api/store/activity-log',
  '/api/store/admin-pin/verify',
  '/api/store/dashboard/insights',
  '/api/store/help-agent',
  '/api/store/help-agent/export',
  '/api/store/login/resolve',
  '/api/store/orders/lookup',
  '/api/store/product/by-ids',
  '/api/store/product/resolve-skus',
  '/api/store/users/accept',
]);

const ACTION_PERMISSIONS = new Set(
  SIDEBAR_ACCESS_COMPONENTS.filter((component) => component.action).map((component) => component.id),
);

const PAGE_EXTRA_EDIT = {
  manageProduct: ['changePricing', 'bulkEditProducts'],
  addProduct: ['changePricing'],
  settings: ['customerPickup', 'stockAlerts'],
};

const API_EDIT_AREAS = [
  ['/api/store/products/pricing', ['changePricing', 'manageProduct']],
  ['/api/store/product/bulk-update', ['bulkEditProducts', 'manageProduct']],
  ['/api/store/product/bulk-delete', ['bulkEditProducts', 'manageProduct']],
  ['/api/store/product/bulk-import', ['databaseImport', 'manageProduct']],
  ['/api/store/product', ['manageProduct', 'addProduct']],
  ['/api/store/products', ['manageProduct', 'addProduct']],
  ['/api/store/categories', ['categories']],
  ['/api/store/brands', ['brands']],
  ['/api/store/suppliers', ['suppliers']],
  ['/api/store/redirects', ['redirects']],
  ['/api/store/orders', ['orders']],
  ['/api/store/waslah', ['orders']],
  ['/api/store/nextdrop', ['orders']],
  ['/api/store/return-requests', ['returnRequests']],
  ['/api/store/customers', ['customers']],
  ['/api/store/registered-customers', ['customers']],
  ['/api/store/reviews', ['reviews']],
  ['/api/store/tickets', ['supportTickets']],
  ['/api/store/coupons', ['coupons']],
  ['/api/store/giveaways', ['giveaways']],
  ['/api/store/spin-campaign', ['spinWheel']],
  ['/api/store/shipping', ['shipping']],
  ['/api/store/payment-security', ['paymentSecurity']],
  ['/api/store/payment-links', ['orders']],
  ['/api/store/blogs', ['blogs']],
  ['/api/store/media', ['media']],
  ['/api/store/upload', ['media', 'manageProduct', 'addProduct', 'customize']],
  ['/api/store/upload-image', ['media', 'manageProduct', 'addProduct', 'customize']],
  ['/api/store/upload-category-image', ['categories']],
  ['/api/store/users', ['manageUsers']],
  ['/api/store/settings', ['settings']],
  ['/api/store/inventory', ['inventory']],
  ['/api/store/customize', ['customize']],
  ['/api/store/preferences', ['customize']],
  ['/api/store/appearance', ['customize']],
  ['/api/store/navbar-menu', ['customize', 'menuManagement']],
  ['/api/store/featured-products', ['customize']],
  ['/api/store/home-preferences', ['customize']],
  ['/api/store/home-menu-categories', ['customize', 'menuManagement']],
  ['/api/store/explore-interests', ['customize']],
  ['/api/store/sitemap-settings', ['customize']],
  ['/api/store/partner-import', ['customize']],
  ['/api/store/mobile', ['mobileFeatures']],
  ['/api/store/badges', ['productBadges']],
  ['/api/store/time-badges', ['timeBadges']],
  ['/api/store/abandoned-checkout', ['abandonedCheckout']],
  ['/api/store/marketing', ['marketingAnalytics']],
  ['/api/store/marketing-expenses', ['marketingExpenses']],
  ['/api/store/ads-tracking', ['adsTracking']],
  ['/api/store/email-marketing/pages', ['landingPages', 'customize', 'promotionalEmails']],
  ['/api/store/email', ['promotionalEmails']],
  ['/api/store/promotional', ['promotionalOffers']],
  ['/api/store/personalized-offers', ['promotionalOffers']],
  ['/api/store/stock-toggle', ['manageProduct']],
  ['/api/store/publish-toggle', ['manageProduct']],
  ['/api/store/fbt-toggle', ['manageProduct']],
  ['/api/store/fast-delivery-toggle', ['manageProduct']],
  ['/api/store/traditional-product-toggle', ['manageProduct']],
  ['/api/store/product-cost', ['productCost']],
  ['/api/store/trash', ['trash']],
  ['/api/store/notify-list', ['notifyList']],
  ['/api/store/todays-pickup', ['todaysPickup']],
  ['/api/store/alerts', ['alerts']],
  ['/api/store/exports', ['exports']],
  ['/api/store/sales-report', ['salesReport']],
  ['/api/store/contact', ['contactMessages']],
  ['/api/store/product-notifications', ['productNotifications']],
  ['/api/store/send-notification', ['mobilePush', 'productNotifications']],
  ['/api/store/customer-tracking', ['customerTracking']],
  ['/api/store/search-history', ['searchHistory']],
  ['/api/store/ai', ['manageProduct', 'addProduct', 'customize']],
  ['/api/store/profile', ['settings']],
].sort((a, b) => b[0].length - a[0].length);

function editMap(permissions = {}) {
  return permissions?.edit && typeof permissions.edit === 'object' ? permissions.edit : {};
}

export function canEditDashboardArea(permissions = {}, permissionId = '') {
  if (!permissionId) return false;
  if (ACTION_PERMISSIONS.has(permissionId)) return permissions?.[permissionId] === true;
  if (!isPermissionEnabled(permissions, permissionId)) return false;
  return editMap(permissions)[permissionId] === true;
}

export function staffHasAnyEdit(permissions = {}) {
  if (SIDEBAR_ACCESS_COMPONENTS.some((component) => canEditDashboardArea(permissions, component.id))) return true;
  return false;
}

export function canEditStorePath(pathname = '', permissions = {}, { isOwner = false, isSuperAdmin = false } = {}) {
  if (isOwner || isSuperAdmin) return true;
  const path = String(pathname || '').split('#')[0].split('?')[0].replace(/\/+$/, '') || '/store';
  if (path === '/store/landing-pages' || path.startsWith('/store/landing-pages/')) {
    return canEditDashboardArea(permissions, 'landingPages')
      || canEditDashboardArea(permissions, 'customize')
      || canEditDashboardArea(permissions, 'promotionalEmails');
  }
  const permissionId = getPermissionIdForHref(pathname);
  if (permissionId && canEditDashboardArea(permissions, permissionId)) return true;
  const extras = PAGE_EXTRA_EDIT[permissionId] || [];
  return extras.some((id) => canEditDashboardArea(permissions, id));
}

export function isStaffViewOnly(access = {}, email = '') {
  if (!access?.isSeller || access.isOwner) return false;
  if (isAdminEmail(email)) return false;
  return !staffHasAnyEdit(access.permissions || {});
}

export function normalizeStaffPermissions(permissions = {}) {
  const source = permissions && typeof permissions === 'object' ? permissions : {};
  const next = { ...source };
  const edit = {};
  SIDEBAR_ACCESS_COMPONENTS.forEach((component) => {
    if (component.action) {
      next[component.id] = source[component.id] === true;
      return;
    }
    const canView = isPermissionEnabled(source, component.id);
    next[component.id] = canView;
    edit[component.id] = canView && source?.edit?.[component.id] === true;
  });
  next.edit = edit;
  next.viewOnly = !staffHasAnyEdit(next);
  return next;
}

export function isViewOnlyReadRequest(pathname = '', method = 'GET') {
  const verb = String(method || 'GET').toUpperCase();
  if (verb === 'GET' || verb === 'HEAD' || verb === 'OPTIONS') return true;
  if (verb !== 'POST') return false;
  const path = String(pathname || '').split('?')[0].replace(/\/+$/, '') || '/';
  return VIEW_ONLY_READ_POSTS.has(path);
}

export function canStaffMutateApi(access = {}, pathname = '', email = '') {
  if (!access?.isSeller) return false;
  if (access.isOwner || isAdminEmail(email)) return true;
  const path = String(pathname || '').split('?')[0].replace(/\/+$/, '') || '/';
  if (path.startsWith('/api/store/profile')) return true;
  if (path.startsWith('/api/store/upload')) return staffHasAnyEdit(access.permissions || {});
  if (path === '/api/store/upload-image') return staffHasAnyEdit(access.permissions || {});
  const match = API_EDIT_AREAS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  if (!match) return false;
  return match[1].some((permissionId) => canEditDashboardArea(access.permissions || {}, permissionId));
}

export const VIEW_ONLY_ERROR = 'View only access. You can open this page, but you cannot make changes.';
export const EDIT_DENIED_ERROR = 'You can view this area, but you do not have edit access.';
