import { useEffect } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  embedUrl: string
  onClose: () => void
}

export function VideoLightbox({ embedUrl, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Video preview">
      <button
        type="button"
        className="absolute inset-0 bg-black/85"
        aria-label="Close preview"
        onClick={onClose}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
        <div className="pointer-events-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-white/12 bg-black shadow-2xl">
          <div className="relative w-full pt-[56.25%]">
            <iframe
              src={embedUrl}
              title="YouTube video"
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
