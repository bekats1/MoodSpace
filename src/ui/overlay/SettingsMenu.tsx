import { useEffect, useRef, useState } from 'react'
import { estimateStorageBytes, fileToDataUrl, formatBytes, getImageDimensions } from '../../lib/image'
import { useBoardStore } from '../../store/boardStore'
import { useGridStore } from '../../store/gridStore'
import { useThemeStore } from '../../store/themeStore'
import { glassShell } from './GlassPanel'
import { SettingsIcon } from './OverlayIcons'

type Props = {
  onUrlImport: () => void
  onExport: () => void
  canvasWidth: number
  canvasHeight: number
}

export function SettingsMenu({ onUrlImport, onExport, canvasWidth, canvasHeight }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  const boards = useBoardStore((s) => s.boards)
  const board = useBoardStore((s) => s.getActiveBoard())
  const addItem = useBoardStore((s) => s.addItem)
  const undo = useBoardStore((s) => s.undo)
  const redo = useBoardStore((s) => s.redo)
  const canUndo = useBoardStore((s) => s.canUndo)
  const canRedo = useBoardStore((s) => s.canRedo)
  const snapToGrid = useGridStore((s) => s.snapToGrid)
  const toggleSnapToGrid = useGridStore((s) => s.toggleSnapToGrid)

  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)

  const storageBytes = estimateStorageBytes(boards)
  const hasExportBlocked = board?.items.some((i) => i.exportBlocked)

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

      <div className={`${glassShell} p-1`}>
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
          <p className="px-3 pb-1 pt-1 text-[10px] font-medium uppercase tracking-wide text-neutral-400">
            Appearance
          </p>
          <button type="button" onClick={toggleTheme} className={menuItem}>
            <span>Theme</span>
            <span className="text-neutral-500 dark:text-neutral-400">
              {theme === 'light' ? 'Light' : 'Dark'}
            </span>
          </button>

          <div className="my-2 h-px bg-black/[0.06] dark:bg-white/[0.08]" />

          <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-neutral-400">
            Canvas
          </p>
          <button
            type="button"
            onClick={() => {
              fileRef.current?.click()
              setOpen(false)
            }}
            className={menuItem}
          >
            Add image
          </button>
          <button
            type="button"
            onClick={() => {
              onUrlImport()
              setOpen(false)
            }}
            className={menuItem}
          >
            Import from URL
          </button>
          <button type="button" onClick={undo} disabled={!canUndo()} className={menuItem}>
            Undo
          </button>
          <button type="button" onClick={redo} disabled={!canRedo()} className={menuItem}>
            Redo
          </button>
          <button type="button" onClick={toggleSnapToGrid} className={menuItem}>
            <span>Snap to grid</span>
            <span className="text-neutral-500 dark:text-neutral-400">
              {snapToGrid ? 'On' : 'Off'}
            </span>
          </button>

          <div className="my-2 h-px bg-black/[0.06] dark:bg-white/[0.08]" />

          <p className="px-3 pb-1 text-[10px] font-medium uppercase tracking-wide text-neutral-400">
            Export
          </p>
          <button
            type="button"
            onClick={() => {
              onExport()
              setOpen(false)
            }}
            className={menuItem}
          >
            Export PNG
          </button>
          {hasExportBlocked && (
            <p className="px-3 py-1 text-[10px] text-neutral-500">Some images may block export</p>
          )}

          <p className="mt-2 px-3 text-[10px] text-neutral-400">
            Storage · {formatBytes(storageBytes)}
          </p>
        </div>
      )}
    </div>
  )
}
