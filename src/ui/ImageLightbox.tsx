import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PALETTE_COLORS } from '../lib/colorPalette'
import {
  computeLightboxLayout,
  type LightboxRect,
} from '../lib/lightboxRect'

type Props = {
  src: string
  origin: LightboxRect
  colors?: string[]
  colorsLoading?: boolean
  paletteOrigin?: LightboxRect | null
  getOriginRect?: () => LightboxRect | null
  getPaletteOriginRect?: () => LightboxRect | null
  onClose: () => void
}

const DURATION_MS = 420
const BACKDROP_DURATION_MS = 520
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const BACKDROP_TRANSITION = `opacity ${BACKDROP_DURATION_MS}ms ${EASING}`
const FRAME_TRANSITION = `top ${DURATION_MS}ms ${EASING}, left ${DURATION_MS}ms ${EASING}, width ${DURATION_MS}ms ${EASING}, height ${DURATION_MS}ms ${EASING}, border-radius ${DURATION_MS}ms ${EASING}, opacity ${DURATION_MS}ms ${EASING}`

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M4.5 4.5 13.5 13.5M13.5 4.5 4.5 13.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function hexLuminance(hex: string): number {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const num = Number.parseInt(full, 16)
  if (Number.isNaN(num)) return 127
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function swatchLabelColor(hex: string): string {
  return hexLuminance(hex) > 150 ? '#000000' : '#FFFFFF'
}

function ColorSwatch({ hex, reveal }: { hex: string; reveal: boolean }) {
  const [copied, setCopied] = useState(false)

  const copyHex = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(hex)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      // fallback for older browsers
      const input = document.createElement('input')
      input.value = hex
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => void copyHex(e)}
      className={`relative h-14 w-full shrink-0 cursor-pointer rounded-xl border border-white/12 shadow-lg transition-transform duration-200 ease-out hover:scale-[1.01] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        reveal ? 'lightbox-swatch-enter' : 'pointer-events-none scale-90 opacity-0'
      }`}
      style={{ backgroundColor: hex }}
      title={copied ? 'Copied!' : `Copy ${hex}`}
      aria-label={copied ? 'Copied to clipboard' : `Copy color ${hex}`}
    >
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-medium tracking-wide"
        style={{ color: swatchLabelColor(hex) }}
      >
        {hex}
      </span>
    </button>
  )
}

export function ImageLightbox({
  src,
  origin,
  colors = [],
  colorsLoading = false,
  paletteOrigin,
  getOriginRect,
  getPaletteOriginRect,
  onClose,
}: Props) {
  const [layout, setLayout] = useState<ReturnType<typeof computeLightboxLayout> | null>(null)
  const [imageFrame, setImageFrame] = useState<LightboxRect>(origin)
  const [paletteFrame, setPaletteFrame] = useState<LightboxRect | null>(null)
  const [backdropOpacity, setBackdropOpacity] = useState(0)
  const [chromeOpacity, setChromeOpacity] = useState(0)
  const [paletteOpacity, setPaletteOpacity] = useState(0)
  const [radius, setRadius] = useState(4)
  const [animate, setAnimate] = useState(false)
  const [opened, setOpened] = useState(false)
  const [swatchesReveal, setSwatchesReveal] = useState(false)
  const closingRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)
  const openedAtRef = useRef(0)

  const paletteSlots = colors.length > 0 ? colors.length : colorsLoading ? PALETTE_COLORS : 0
  const showPalette = paletteSlots > 0

  useEffect(() => {
    openedAtRef.current = Date.now()
    closingRef.current = false
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      const ar =
        img.naturalWidth > 0 && img.naturalHeight > 0
          ? img.naturalWidth / img.naturalHeight
          : origin.width / origin.height
      setLayout(computeLightboxLayout(ar, paletteSlots))
    }
    img.src = src
  }, [src, origin.width, origin.height, paletteSlots])

  useLayoutEffect(() => {
    if (!layout) return

    if (!opened) {
      setImageFrame(origin)
      setPaletteFrame(paletteOrigin ?? layout.palette)
      setBackdropOpacity(0)
      setChromeOpacity(0)
      setPaletteOpacity(0)
      setRadius(4)
      setAnimate(false)

      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimate(true)
          setImageFrame(layout.image)
          setPaletteFrame(layout.palette)
          setBackdropOpacity(1)
          setChromeOpacity(1)
          setPaletteOpacity(showPalette ? 1 : 0)
          setRadius(12)
          setOpened(true)
        })
      })

      return () => cancelAnimationFrame(raf)
    }

    if (showPalette && layout.palette) {
      setImageFrame(layout.image)
      setPaletteFrame(layout.palette)
      setPaletteOpacity(1)
    }
  }, [layout, origin, paletteOrigin, opened, showPalette])

  useEffect(() => {
    if (!opened) {
      setSwatchesReveal(false)
      return
    }
    if (colorsLoading && colors.length === 0) {
      setSwatchesReveal(false)
      return
    }

    setSwatchesReveal(false)
    const timer = window.setTimeout(() => setSwatchesReveal(true), DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [opened, colors.length, colorsLoading])

  const requestClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true

    setSwatchesReveal(false)

    const endImage = getOriginRect?.() ?? origin
    const endPalette = getPaletteOriginRect?.() ?? paletteOrigin ?? null

    setAnimate(true)
    setImageFrame(endImage)
    setPaletteFrame(endPalette)
    setBackdropOpacity(0)
    setChromeOpacity(0)
    setPaletteOpacity(0)
    setRadius(4)

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      onClose()
    }, DURATION_MS)
  }, [getOriginRect, getPaletteOriginRect, onClose, origin, paletteOrigin])

  const handleBackdropClick = useCallback(() => {
    if (Date.now() - openedAtRef.current < BACKDROP_DURATION_MS + 80) return
    requestClose()
  }, [requestClose])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [requestClose])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Image preview">
      <button
        type="button"
        className="absolute inset-0"
        style={{
          backgroundColor: '#000000',
          opacity: backdropOpacity,
          transition: animate ? BACKDROP_TRANSITION : 'none',
        }}
        aria-label="Close preview"
        onClick={handleBackdropClick}
      />

      <button
        type="button"
        onClick={requestClose}
        className="absolute right-4 top-4 z-20 flex size-10 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md hover:bg-black/70"
        style={{
          opacity: chromeOpacity,
          transition: animate ? `opacity ${DURATION_MS}ms ${EASING}` : 'none',
          pointerEvents: chromeOpacity > 0.1 ? 'auto' : 'none',
        }}
        aria-label="Close"
      >
        <CloseIcon />
      </button>

      {showPalette && paletteFrame && (
        <div
          className="fixed z-10 flex flex-col items-center justify-start gap-5"
          style={{
            top: paletteFrame.top,
            left: paletteFrame.left,
            width: paletteFrame.width,
            height: paletteFrame.height,
            opacity: paletteOpacity,
            transition: animate ? FRAME_TRANSITION : 'none',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {colorsLoading && colors.length === 0
            ? Array.from({ length: PALETTE_COLORS }, (_, i) => (
                <div
                  key={`loading-${i}`}
                  className="h-14 w-full shrink-0 animate-pulse rounded-xl border border-white/10 bg-white/10"
                />
              ))
            : colors.map((hex, i) => (
                <ColorSwatch key={`${hex}-${i}`} hex={hex} reveal={swatchesReveal} />
              ))}
        </div>
      )}

      <div
        className="fixed z-10 overflow-hidden shadow-2xl"
        style={{
          top: imageFrame.top,
          left: imageFrame.left,
          width: imageFrame.width,
          height: imageFrame.height,
          borderRadius: radius,
          transition: animate ? FRAME_TRANSITION : 'none',
        }}
      >
        <img
          src={src}
          alt=""
          className="h-full w-full select-none object-cover"
          draggable={false}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </div>,
    document.body,
  )
}
