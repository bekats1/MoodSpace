import type { ImageItem } from '../types'
import { resolveGenerationAspectRatio, type GeminiAspectRatio } from './aspectRatio'
import { formatPaletteColorsForPrompt, renderPaletteToDataUrl } from './paletteImage'

export type GenerationContext = {
  imageSrcs: string[]
  promptSuffix: string
  aspectRatio: GeminiAspectRatio
}

export function buildGenerationContext(
  items: ImageItem[],
  selectedIds: string[],
): GenerationContext {
  const imageSrcs: string[] = []
  const paletteLines: string[] = []

  for (const item of items) {
    if (item.colorPalette?.length) {
      imageSrcs.push(renderPaletteToDataUrl(item.colorPalette, item.width, item.height))
      paletteLines.push(formatPaletteColorsForPrompt(item.colorPalette))
    } else if (item.src) {
      imageSrcs.push(item.src)
    }
  }

  const promptSuffix =
    paletteLines.length > 0
      ? `Use these exact colors from the reference palette(s):\n${paletteLines.join('\n')}`
      : ''

  const aspectRatio = resolveGenerationAspectRatio(items, selectedIds)

  return { imageSrcs, promptSuffix, aspectRatio }
}

export function composeGenerationPrompt(userPrompt: string, context: GenerationContext): string {
  const trimmed = userPrompt.trim()
  if (!context.promptSuffix) return trimmed
  return `${trimmed}\n\n${context.promptSuffix}`
}
