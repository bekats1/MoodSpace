import type { ImageItem } from '../types'
import {
  dimensionsForAspectRatio,
  getPrimaryReferenceItem,
  resolveGenerationAspectRatio,
  type GeminiAspectRatio,
} from './aspectRatio'

const GAP = 24

export function getPlaceholderSize(
  contextItems: ImageItem[],
  selectedIds: string[],
): { width: number; height: number; aspectRatio: GeminiAspectRatio } {
  const aspectRatio = resolveGenerationAspectRatio(contextItems, selectedIds)
  const primary = getPrimaryReferenceItem(contextItems, selectedIds)
  const { width, height } = dimensionsForAspectRatio(aspectRatio, primary)
  return { width, height, aspectRatio }
}

export function computeGenerationPlacement(
  contextItems: ImageItem[],
  placeholder: { width: number; height: number },
  fallbackCenter: { x: number; y: number },
): { x: number; y: number } {
  if (contextItems.length > 0) {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    for (const item of contextItems) {
      minX = Math.min(minX, item.x)
      minY = Math.min(minY, item.y)
      maxX = Math.max(maxX, item.x + item.width)
      maxY = Math.max(maxY, item.y + item.height)
    }

    const centerY = (minY + maxY) / 2
    return {
      x: maxX + GAP,
      y: centerY - placeholder.height / 2,
    }
  }

  return {
    x: fallbackCenter.x - placeholder.width / 2,
    y: fallbackCenter.y - placeholder.height / 2,
  }
}
