const DEFAULT_SIZE = 280

export function isGifUrl(url: string): boolean {
  return /\.gif($|[?#])/i.test(url.trim())
}

export function isGifDataUrl(src: string): boolean {
  return /^data:image\/gif[;,]/i.test(src)
}

export function isGifFile(file: File): boolean {
  return file.type === 'image/gif' || /\.gif$/i.test(file.name)
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function loadImage(src: string, crossOrigin?: 'anonymous'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = crossOrigin
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

export async function getImageDimensions(
  src: string,
  crossOrigin?: 'anonymous',
): Promise<{ width: number; height: number; exportBlocked: boolean }> {
  try {
    const img = await loadImage(src, crossOrigin)
    const scale = Math.min(1, DEFAULT_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
    return {
      width: img.naturalWidth * scale,
      height: img.naturalHeight * scale,
      exportBlocked: false,
    }
  } catch {
    const img = await loadImage(src)
    const scale = Math.min(1, DEFAULT_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
    return {
      width: img.naturalWidth * scale,
      height: img.naturalHeight * scale,
      exportBlocked: true,
    }
  }
}

export async function loadUrlImage(url: string): Promise<{
  src: string
  width: number
  height: number
  exportBlocked: boolean
  isGif: boolean
}> {
  const trimmed = url.trim()
  if (!trimmed) throw new Error('URL is required')

  const dims = await getImageDimensions(trimmed, 'anonymous')
  return { src: trimmed, ...dims, isGif: isGifUrl(trimmed) || isGifDataUrl(trimmed) }
}

export function estimateStorageBytes(boards: { items: { src: string }[] }[]): number {
  let total = 0
  for (const board of boards) {
    for (const item of board.items) {
      total += item.src.length * 2
    }
  }
  return total
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
