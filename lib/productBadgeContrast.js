const FALLBACK_BACKGROUND = '#565959'
const LIGHT_TEXT = '#ffffff'
const DARK_TEXT = '#05090D'

const parseHexColor = (value) => {
  const raw = String(value || '').trim()
  const match = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!match) return null
  const hex = match[1].length === 3
    ? match[1].split('').map((char) => `${char}${char}`).join('')
    : match[1]
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  }
}

const channelLuminance = (channel) => {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

const relativeLuminance = ({ r, g, b }) => (
  (0.2126 * channelLuminance(r)) + (0.7152 * channelLuminance(g)) + (0.0722 * channelLuminance(b))
)

const contrastRatio = (first, second) => {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second))
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second))
  return (lighter + 0.05) / (darker + 0.05)
}

export function readableBadgeTextColor(backgroundColor, preferredTextColor) {
  const background = parseHexColor(backgroundColor) || parseHexColor(FALLBACK_BACKGROUND)
  const preferred = parseHexColor(preferredTextColor)
  if (preferred && contrastRatio(background, preferred) >= 4.5) {
    return `#${[preferred.r, preferred.g, preferred.b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
  }

  const light = parseHexColor(LIGHT_TEXT)
  const dark = parseHexColor(DARK_TEXT)
  return contrastRatio(background, light) >= contrastRatio(background, dark) ? LIGHT_TEXT : DARK_TEXT
}
