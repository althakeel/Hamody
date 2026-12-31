const SAMPLE_SIZE = 72
const WHITE_THRESHOLD = 242
const LIFESTYLE_WHITE_RATIO = 0.22
const TARGET_FILL = 0.96
const MAX_SCALE = 1.42

function isNearWhite(r, g, b, a) {
  if (a < 12) return true
  return r >= WHITE_THRESHOLD && g >= WHITE_THRESHOLD && b >= WHITE_THRESHOLD
}

/** Scale packshot photos so the product fills the square card without cropping it. */
export function measurePackshotFillScale(image) {
  if (!image || !image.naturalWidth || !image.naturalHeight) return 1
  if (typeof document === 'undefined') return 1

  const canvas = document.createElement('canvas')
  canvas.width = SAMPLE_SIZE
  canvas.height = SAMPLE_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return 1

  try {
    ctx.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  } catch {
    return 1
  }

  let pixels
  try {
    pixels = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
  } catch {
    return 1
  }

  let minX = SAMPLE_SIZE
  let minY = SAMPLE_SIZE
  let maxX = -1
  let maxY = -1
  let white = 0
  const total = SAMPLE_SIZE * SAMPLE_SIZE

  for (let y = 0; y < SAMPLE_SIZE; y += 1) {
    for (let x = 0; x < SAMPLE_SIZE; x += 1) {
      const i = (y * SAMPLE_SIZE + x) * 4
      if (isNearWhite(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3])) {
        white += 1
        continue
      }
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }

  if (maxX < 0 || white / total < LIFESTYLE_WHITE_RATIO) return 1

  const fillW = (maxX - minX + 1) / SAMPLE_SIZE
  const fillH = (maxY - minY + 1) / SAMPLE_SIZE
  const limitingFill = Math.max(fillW, fillH)
  if (limitingFill <= 0) return 1

  const scale = TARGET_FILL / limitingFill
  if (scale <= 1.03) return 1
  return Math.min(MAX_SCALE, Math.round(scale * 100) / 100)
}
