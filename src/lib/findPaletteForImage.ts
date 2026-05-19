import { computePalettePlacement } from './colorPalette'
import type { ImageItem } from '../types'

const POSITION_TOLERANCE = 56

/** Canvas palette node placed beside this image via color extract. */
export function findPaletteItemForImage(
  image: ImageItem,
  items: ImageItem[],
): ImageItem | null {
  const expected = computePalettePlacement(image)

  for (const item of items) {
    if (!item.colorPalette?.length || item.id === image.id) continue

    const dx = Math.abs(item.x - expected.x)
    const dy = Math.abs(item.y - expected.y)

    if (dx <= POSITION_TOLERANCE && dy <= POSITION_TOLERANCE) {
      return item
    }
  }

  return null
}
