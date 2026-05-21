import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import {
  fileToDataUrl,
  getImageDimensions,
  isGifDataUrl,
  isGifFile,
} from '../../lib/image'
import { useBoardStore } from '../../store/boardStore'
import { useThemeStore } from '../../store/themeStore'
import { glassShell } from './GlassPanel'
import { SettingsIcon } from './OverlayIcons'

type Props = {
  canvasWidth: number
  canvasHeight: number
}

export function SettingsMenu({ canvasWidth, canvasHeight }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  const board = useBoardStore((s) => s.getActiveBoard())
  const addItem = useBoardStore((s) => s.addItem)
  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const addFile = async (file: File) => {
    const dataUrl = await fileToDataUrl(file)
    const dims = await getImageDimensions(dataUrl)
    const cx = canvasWidth / 2
    const cy = canvasHeight / 2
    const vp = board?.viewport ?? { x: 0, y: 0, scale: 1 }
    addItem({
      src: dataUrl,
      isGif: isGifFile(file) || isGifDataUrl(dataUrl),
      x: (cx - vp.x) / vp.scale - dims.width / 2,
      y: (cy - vp.y) / vp.scale - dims.height / 2,
      width: dims.width,
      height: dims.height,
      rotation: 0,
      exportBlocked: dims.exportBlocked,
    })
  }

  const iconBtn =
    'flex items-center rounded-xl px-3 py-2 text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-black dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white'

  const menuItem =
    'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-neutral-700 transition-colors hover:bg-black/[0.04] disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-white/[0.06]'

  return (
    <div ref={rootRef} className="relative">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files
          if (files) void Array.from(files).forEach((f) => addFile(f))
          e.target.value = ''
        }}
      />

      <div
        className={`flex items-center ${glassShell} p-1 shadow-[0_18px_45px_-24px_rgba(15,23,42,0.55)] dark:shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)]`}
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={iconBtn}
          aria-label="Add image"
          title="Add image"
        >
          <Plus size={20} />
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={iconBtn}
          aria-expanded={open}
          aria-label="Settings"
          title="Settings"
        >
          <SettingsIcon />
        </button>
      </div>

      {open && (
        <div
          className={`absolute right-0 top-full z-50 mt-2 w-56 ${glassShell} p-2 shadow-lg`}
        >
          <button type="button" onClick={toggleTheme} className={menuItem}>
            <span>Theme</span>
            <span className="text-neutral-500 dark:text-neutral-400">
              {theme === 'light' ? 'Light' : 'Dark'}
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
