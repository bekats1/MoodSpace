import type { ImageItem } from '../types'

/** Aspect ratios supported by Gemini image generation. */
export const GEMINI_ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
] as const

export type GeminiAspectRatio = (typeof GEMINI_ASPECT_RATIOS)[number]

const DEFAULT_ASPECT_RATIO: GeminiAspectRatio = '1:1'
const CANVAS_MAX_EDGE = 280

function parseAspectRatio(ratio: string): number {
  const [w, h] = ratio.split(':').map(Number)
  return w / h
}

/** Map arbitrary width/height to the nearest supported Gemini aspect ratio. */
export function snapToGeminiAspectRatio(width: number, height: number): GeminiAspectRatio {
  if (width <= 0 || height <= 0) return DEFAULT_ASPECT_RATIO

  const target = width / height
  let best: GeminiAspectRatio = DEFAULT_ASPECT_RATIO
  let bestDiff = Infinity

  for (const ratio of GEMINI_ASPECT_RATIOS) {
    const diff = Math.abs(Math.log(target) - Math.log(parseAspectRatio(ratio)))
    if (diff < bestDiff) {
      bestDiff = diff
      best = ratio
    }
  }

  return best
}

/** Primary reference = first selected item in selection order (image preferred over palette). */
export function getPrimaryReferenceItem(
  contextItems: ImageItem[],
  selectedIds: string[],
): ImageItem | null {
  const byId = new Map(contextItems.map((i) => [i.id, i]))

  for (const id of selectedIds) {
    const item = byId.get(id)
    if (!item) continue
    if (item.src && !item.colorPalette?.length) return item
  }

  for (const id of selectedIds) {
    const item = byId.get(id)
    if (item?.colorPalette?.length) return item
  }

  return contextItems.find((i) => i.src && !i.colorPalette?.length) ?? contextItems[0] ?? null
}

/** 1:1 from scratch; otherwise match the primary selected reference. */
export function resolveGenerationAspectRatio(
  contextItems: ImageItem[],
  selectedIds: string[],
): GeminiAspectRatio {
  const primary = getPrimaryReferenceItem(contextItems, selectedIds)
  if (!primary) return DEFAULT_ASPECT_RATIO
  return snapToGeminiAspectRatio(primary.width, primary.height)
}

/** Canvas placeholder / display size for a target aspect ratio. */
export function dimensionsForAspectRatio(
  aspectRatio: GeminiAspectRatio,
  reference?: Pick<ImageItem, 'width' | 'height'> | null,
): { width: number; height: number } {
  const ratio = parseAspectRatio(aspectRatio)

  if (reference && reference.width > 0 && reference.height > 0) {
    const refMax = Math.max(reference.width, reference.height)
    if (ratio >= 1) {
      return { width: refMax, height: refMax / ratio }
    }
    return { width: refMax * ratio, height: refMax }
  }

  if (ratio >= 1) {
    return { width: CANVAS_MAX_EDGE, height: CANVAS_MAX_EDGE / ratio }
  }
  return { width: CANVAS_MAX_EDGE * ratio, height: CANVAS_MAX_EDGE }
}

/** Scale natural image size to fit canvas, preserving aspect ratio. */
export function scaleToCanvasMaxEdge(
  width: number,
  height: number,
  maxEdge = CANVAS_MAX_EDGE,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: width * scale,
    height: height * scale,
  }
}
