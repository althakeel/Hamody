/**
 * Next Drop Shipping & Logistics API client (https://app.nextdrop.ae).
 *
 * Env:
 *   NEXTDROP_API_BASE_URL=https://app.nextdrop.ae
 *   NEXTDROP_API_KEY=...
 *   NEXTDROP_CUSTOMER_BRANCH=Dubai
 *   NEXTDROP_PACKAGE_CODE=101   (101 ecommerce / 104 standard / 105 same-day)
 *   NEXTDROP_SERVICE_CODE=CN    (CN domestic / ME international / CB cross-border)
 */

function trimSlash(value = '') {
  return String(value || '').trim().replace(/\/$/, '');
}

function env(name, fallback = '') {
  return String(process.env[name] || fallback).trim();
}

export function getNextDropBaseUrl() {
  return trimSlash(env('NEXTDROP_API_BASE_URL', 'https://app.nextdrop.ae'));
}

export function getNextDropApiKey() {
  return env('NEXTDROP_API_KEY');
}

export function isNextDropConfigured() {
  return Boolean(getNextDropApiKey());
}

export function getNextDropPublicConfig() {
  return {
    configured: isNextDropConfigured(),
    baseUrl: getNextDropBaseUrl(),
    customerBranch: env('NEXTDROP_CUSTOMER_BRANCH', 'Dubai'),
    packageCode: env('NEXTDROP_PACKAGE_CODE', '101'),
    serviceCode: env('NEXTDROP_SERVICE_CODE', 'CN'),
  };
}

async function readJsonSafe(response) {
  const text = await response.text().catch(() => '');
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text.slice(0, 500) };
  }
}

function nextDropError(message, { status = 500, detail = null, code = 'NEXTDROP_API_ERROR' } = {}) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.detail = detail;
  return error;
}

async function nextDropFetch(path, {
  method = 'POST',
  body = null,
  timeoutMs = Number(process.env.NEXTDROP_API_TIMEOUT_MS || 30000),
} = {}) {
  const apiKey = getNextDropApiKey();
  if (!apiKey) {
    throw nextDropError('Next Drop is not configured. Set NEXTDROP_API_KEY in .env', {
      status: 503,
      code: 'NEXTDROP_NOT_CONFIGURED',
    });
  }

  const url = `${getNextDropBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        APIKEY: apiKey,
      },
      body: body == null ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await readJsonSafe(response);
    if (!response.ok) {
      const upstreamStatus = response.status;
      const isServerError = upstreamStatus >= 500;
      // Next Drop's own server failed (often an HTML "Database Error" page).
      // Report it as a bad gateway with a readable message, not as our 500.
      const fallbackMessage = isServerError
        ? `Next Drop's server is having a problem (HTTP ${upstreamStatus}). No shipment was confirmed, so the order was not marked as shipped. Please try again in a few minutes.`
        : `Next Drop HTTP ${upstreamStatus}`;
      const rawText = typeof data?.raw === 'string' ? data.raw : '';
      throw nextDropError(
        data?.message || data?.error || fallbackMessage,
        {
          status: isServerError ? 502 : (upstreamStatus >= 400 && upstreamStatus < 500 ? upstreamStatus : 502),
          detail: {
            upstreamStatus,
            ...(data && typeof data === 'object' && !data.raw ? data : {}),
            ...(rawText ? { raw: rawText.slice(0, 300) } : {}),
          },
          code: 'NEXTDROP_HTTP_ERROR',
        },
      );
    }
    if (data && Number(data.status) === 0) {
      throw nextDropError(data?.message || 'Next Drop rejected the request', {
        status: 400,
        detail: data,
        code: 'NEXTDROP_REJECTED',
      });
    }
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw nextDropError('Next Drop request timed out', {
        status: 504,
        code: 'NEXTDROP_TIMEOUT',
      });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Auto-generated AWB — shipper uses account defaults. */
export async function createNextDropCustomerOrder(payload) {
  return nextDropFetch('/Order/customer_order', { body: payload });
}

/** Auto-generated AWB — pass warehouse/from details. */
export async function createNextDropThirdPartyOrder(payload) {
  return nextDropFetch('/Order/thirdparty_order', { body: payload });
}

/** Use your own AWB number. */
export async function createNextDropAgentOrder(payload) {
  return nextDropFetch('/Order/agent_order', { body: payload });
}

export async function generateNextDropAwbPdf(awbNumber) {
  return nextDropFetch('/Order/generate_awb', {
    body: { awb_number: String(awbNumber || '').trim() },
  });
}

export async function generateNextDropLabelPdf(awbNumber) {
  return nextDropFetch('/Order/generate_label', {
    body: { awb_number: String(awbNumber || '').trim() },
  });
}

export function extractNextDropBookingResult(response = {}) {
  const data = response?.data && typeof response.data === 'object' && !Array.isArray(response.data)
    ? response.data
    : response;
  return {
    awbNumber: String(data?.awb_number || data?.awbNumber || '').trim(),
    currentStatus: String(data?.current_status || data?.currentStatus || '').trim(),
    statusDetails: String(data?.status_details || data?.statusDetails || '').trim(),
    statusDatetime: String(data?.status_datetime || data?.statusDatetime || '').trim(),
    location: String(data?.location || '').trim(),
    raw: response,
  };
}

export function extractNextDropPdf(response = {}) {
  const data = response?.data;
  let base64 = '';
  let name = 'nextdrop-label.pdf';
  let contentType = 'application/pdf';

  // Docs show data as a raw base64 string + metadata; live API returns
  // data: { base64, name, 'Content-type' }.
  if (typeof data === 'string') {
    base64 = data.trim();
    name = String(response?.metadata?.name || name).trim();
    contentType = String(
      response?.metadata?.['content-type']
      || response?.metadata?.['Content-type']
      || contentType,
    ).trim();
  } else if (data && typeof data === 'object' && !Array.isArray(data)) {
    base64 = String(data.base64 || data.pdf || data.file || '').trim();
    name = String(data.name || data.filename || response?.metadata?.name || name).trim();
    contentType = String(
      data['Content-type']
      || data['content-type']
      || data.contentType
      || response?.metadata?.['content-type']
      || contentType,
    ).trim();
  }

  // data-URLs / whitespace break window.atob
  base64 = base64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');

  return { base64, name, contentType };
}
