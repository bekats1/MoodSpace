import { PALETTE_HEIGHT, PALETTE_WIDTH } from './colorPalette'

const CORNER_RADIUS = 4

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/** Rasterize a vertical palette swatch node to a PNG data URL for previews and API context. */
export function renderPaletteToDataUrl(
  colors: string[],
  width = PALETTE_WIDTH,
  height = PALETTE_HEIGHT,
): string {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas not supported')

  const swatchH = height / colors.length

  ctx.save()
  roundRectPath(ctx, 0, 0, width, height, CORNER_RADIUS)
  ctx.clip()

  for (let i = 0; i < colors.length; i++) {
    ctx.fillStyle = colors[i]
    ctx.fillRect(0, i * swatchH, width, swatchH)
    if (i < colors.length - 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)'
      ctx.fillRect(0, (i + 1) * swatchH - 0.5, width, 0.5)
    }
  }

  ctx.restore()

  ctx.strokeStyle = '#d4d4d4'
  ctx.lineWidth = 1
  roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, CORNER_RADIUS)
  ctx.stroke()

  return canvas.toDataURL('image/png')
}

export function formatPaletteColorsForPrompt(colors: string[]): string {
  return `Color palette: ${colors.join(', ')}`
}

/** Preview src for chat thumbnails — palette raster or image src. */
export function getContextPreviewSrc(item: {
  src: string
  colorPalette?: string[]
  width: number
  height: number
}): string | null {
  if (item.colorPalette?.length) {
    return renderPaletteToDataUrl(item.colorPalette, item.width, item.height)
  }
  return item.src || null
}
