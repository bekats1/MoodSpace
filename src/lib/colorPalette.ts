import type { ImageItem } from '../types'

export const PALETTE_WIDTH = 80
export const PALETTE_SWATCH_HEIGHT = 40
export const PALETTE_COLORS = 5
export const PALETTE_HEIGHT = PALETTE_SWATCH_HEIGHT * PALETTE_COLORS

const GAP = 24

export function computePalettePlacement(source: ImageItem): { x: number; y: number } {
  return {
    x: source.x + source.width + GAP,
    y: source.y + source.height / 2 - PALETTE_HEIGHT / 2,
  }
}

export function createPaletteItem(
  colors: string[],
  position: { x: number; y: number },
): Omit<ImageItem, 'id' | 'z'> {
  return {
    src: '',
    colorPalette: colors,
    x: position.x,
    y: position.y,
    width: PALETTE_WIDTH,
    height: PALETTE_HEIGHT,
    rotation: 0,
  }
}
