const SAMPLE_SIZE = 96
/** Quantize each channel to 16 levels (4 bits) to group similar pixels. */
const QUANT_SHIFT = 4

type Rgb = [number, number, number]

type ScoredBucket = { color: Rgb; count: number; prominence: number }

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load image for color extraction'))
    img.src = src
  })
}

function rgbToHex([r, g, b]: Rgb): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

function colorDistance(a: Rgb, b: Rgb): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
}

function luminance([r, g, b]: Rgb): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/** HSV saturation in [0, 1]. */
function saturation([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max === 0) return 0
  return (max - min) / max
}

function isNeutral(color: Rgb): boolean {
  return saturation(color) < 0.2
}

function quantKey([r, g, b]: Rgb): number {
  return (r >> QUANT_SHIFT) << 8 | (g >> QUANT_SHIFT) << 4 | (b >> QUANT_SHIFT)
}

type Bucket = { sum: Rgb; count: number }

function buildHistogram(pixels: Rgb[]): ScoredBucket[] {
  const buckets = new Map<number, Bucket>()

  for (const pixel of pixels) {
    const key = quantKey(pixel)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.sum[0] += pixel[0]
      bucket.sum[1] += pixel[1]
      bucket.sum[2] += pixel[2]
      bucket.count += 1
    } else {
      buckets.set(key, {
        sum: [pixel[0], pixel[1], pixel[2]],
        count: 1,
      })
    }
  }

  const total = pixels.length
  return [...buckets.values()]
    .map(({ sum, count }) => {
      const color: Rgb = [sum[0] / count, sum[1] / count, sum[2] / count]
      const share = count / total
      const sat = saturation(color)
      // Area with diminishing returns + strong weight for vivid hues (accents over backdrop)
      const prominence = Math.pow(share, 0.58) * (0.25 + sat * 2.4 + sat * sat * 2.5)
      return { color, count, prominence }
    })
    .sort((a, b) => b.prominence - a.prominence)
}

/** Pick `count` colors that are prominent and visually distinct. */
function selectDistinctColors(ranked: ScoredBucket[], count: number): Rgb[] {
  const minDistances = [4500, 3500, 2600, 1900, 1400, 1000, 650, 400]

  for (const minDistance of minDistances) {
    const picked: Rgb[] = []
    for (const { color } of ranked) {
      if (picked.length >= count) break
      if (picked.every((c) => colorDistance(c, color) >= minDistance)) {
        picked.push(color)
      }
    }
    if (picked.length >= count) return picked.slice(0, count)
  }

  const picked: Rgb[] = []
  for (const { color } of ranked) {
    if (picked.length >= count) break
    const minDist = picked.length > 0 ? 120 : 0
    if (picked.every((c) => colorDistance(c, color) >= minDist)) {
      picked.push(color)
    }
  }
  return picked.slice(0, count)
}

/** Swap a neutral backdrop slot for a vivid accent that was crowded out by area. */
function ensureAccentColors(
  picked: Rgb[],
  candidates: ScoredBucket[],
  totalPixels: number,
): Rgb[] {
  const minAccentShare = 0.015
  const minAccentSat = 0.38
  const matchDist = 2400

  const accents = candidates.filter(
    (c) => c.count / totalPixels >= minAccentShare && saturation(c.color) >= minAccentSat,
  )

  if (accents.length === 0) return picked

  const result = [...picked]

  for (const accent of accents) {
    if (result.some((c) => colorDistance(c, accent.color) < matchDist)) continue

    let replaceIdx = -1
    let replaceScore = Infinity

    for (let i = 0; i < result.length; i++) {
      if (!isNeutral(result[i])) continue
      const match = candidates.find((c) => colorDistance(c.color, result[i]) < 800)
      const score = (match?.prominence ?? 0.05) + saturation(result[i]) * 0.3
      if (score < replaceScore) {
        replaceScore = score
        replaceIdx = i
      }
    }

    if (replaceIdx >= 0) {
      result[replaceIdx] = accent.color
    }
  }

  return result
}

/** Extract up to `count` dominant colors as uppercase hex strings. */
export async function extractPrimaryColors(imageSrc: string, count = 5): Promise<string[]> {
  const img = await loadImage(imageSrc)
  const canvas = document.createElement('canvas')
  canvas.width = SAMPLE_SIZE
  canvas.height = SAMPLE_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas not supported')

  const scale = Math.min(SAMPLE_SIZE / img.width, SAMPLE_SIZE / img.height)
  const w = img.width * scale
  const h = img.height * scale
  ctx.drawImage(img, (SAMPLE_SIZE - w) / 2, (SAMPLE_SIZE - h) / 2, w, h)

  const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
  const pixels: Rgb[] = []

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    pixels.push([data[i], data[i + 1], data[i + 2]])
  }

  if (pixels.length === 0) {
    return Array.from({ length: count }, () => '#000000')
  }

  const ranked = buildHistogram(pixels)
  let colors = selectDistinctColors(ranked, count)
  colors = ensureAccentColors(colors, ranked, pixels.length)
  colors.sort((a, b) => luminance(b) - luminance(a))

  return colors.map(rgbToHex)
}
