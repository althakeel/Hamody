export const SECONDARY_BANNER_BACKGROUND_DEFAULTS = {
  secondaryBannerBackgroundColor: '',
  secondaryBannerBackgroundWidth: 0,
  secondaryBannerBackgroundHeight: 0,
}

export function normalizeSecondaryBannerBackgroundColor(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const hex = raw.startsWith('#') ? raw : `#${raw}`
  if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) return ''
  return hex.toLowerCase()
}

export function normalizeSecondaryBannerBackgroundWidth(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric <= 0) return 0
  return Math.min(3840, Math.max(320, Math.round(numeric)))
}

export function normalizeSecondaryBannerBackgroundHeight(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric) || numeric <= 0) return 0
  return Math.min(800, Math.max(40, Math.round(numeric)))
}

export function normalizeSecondaryBannerBackground(data = {}) {
  return {
    secondaryBannerBackgroundColor: normalizeSecondaryBannerBackgroundColor(data.secondaryBannerBackgroundColor),
    secondaryBannerBackgroundWidth: normalizeSecondaryBannerBackgroundWidth(data.secondaryBannerBackgroundWidth),
    secondaryBannerBackgroundHeight: normalizeSecondaryBannerBackgroundHeight(data.secondaryBannerBackgroundHeight),
  }
}
