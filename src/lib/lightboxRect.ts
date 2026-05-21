import type Konva from 'konva'

export type LightboxRect = {
  top: number
  left: number
  width: number
  height: number
}

/** Screen-space bounds of a Konva node (includes canvas pan/zoom). */
export function getNodeScreenRect(node: Konva.Node): LightboxRect | null {
  const stage = node.getStage()
  if (!stage) return null

  const container = stage.container().getBoundingClientRect()
  const box = node.getClientRect({ skipShadow: true, skipStroke: true })

  return {
    top: container.top + box.y,
    left: container.left + box.x,
    width: box.width,
    height: box.height,
  }
}

const SWATCH_SIZE = 128
const SWATCH_GAP = 20
const PALETTE_IMAGE_GAP = 40

export type LightboxLayout = {
  image: LightboxRect
  palette: LightboxRect | null
}

/** Centered fullscreen layout; optional palette column on the left (reference UI). */
export function computeLightboxLayout(
  aspectRatio: number,
  colorCount: number,
): LightboxLayout {
  const maxW = window.innerWidth * 0.92
  const maxH = window.innerHeight * 0.88
  const hasPalette = colorCount > 0

  const paletteColumnW = hasPalette ? SWATCH_SIZE + 48 : 0
  const betweenGap = hasPalette ? PALETTE_IMAGE_GAP : 0
  /** Mirror palette column on the right so the image sits in the visual center. */
  const balanceColumnW = hasPalette ? paletteColumnW : 0
  const horizontalChrome = paletteColumnW + betweenGap + balanceColumnW

  let imageW = maxW - horizontalChrome
  let imageH = imageW / aspectRatio

  if (imageH > maxH) {
    imageH = maxH
    imageW = imageH * aspectRatio
  }

  const paletteBlockH = hasPalette
    ? colorCount * SWATCH_SIZE + (colorCount - 1) * SWATCH_GAP
    : 0

  const contentW = imageW + horizontalChrome
  const contentLeft = (window.innerWidth - contentW) / 2
  const contentTop = (window.innerHeight - imageH) / 2

  const image: LightboxRect = {
    left: contentLeft + paletteColumnW + betweenGap,
    top: contentTop,
    width: imageW,
    height: imageH,
  }

  const palette: LightboxRect | null = hasPalette
    ? {
        left: contentLeft + (paletteColumnW - SWATCH_SIZE) / 2,
        top: contentTop,
        width: SWATCH_SIZE,
        height: paletteBlockH,
      }
    : null

  return { image, palette }
}

export { SWATCH_SIZE, SWATCH_GAP }

/** Starting rect for palette fly-in when colors are extracted only for lightbox. */
export function pseudoPaletteOriginBesideImage(image: LightboxRect): LightboxRect {
  const stripW = SWATCH_SIZE
  const stripH = Math.min(image.height, 280)

  return {
    left: image.left - stripW - 20,
    top: image.top,
    width: stripW,
    height: stripH,
  }
}
