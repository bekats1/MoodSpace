import { useEffect, useState } from 'react'

const cache = new Map<string, HTMLImageElement>()

export function useImageLoader(src: string): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(() => cache.get(src) ?? null)

  useEffect(() => {
    const cached = cache.get(src)
    if (cached) {
      setImage(cached)
      return
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      cache.set(src, img)
      setImage(img)
    }
    img.onerror = () => {
      const fallback = new Image()
      fallback.onload = () => {
        cache.set(src, fallback)
        setImage(fallback)
      }
      fallback.src = src
    }
    img.src = src
  }, [src])

  return image
}
