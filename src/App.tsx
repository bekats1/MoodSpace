import { useCallback, useEffect, useRef, useState } from 'react'
import type Konva from 'konva'
import { BoardCanvas } from './canvas/BoardCanvas'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { getImageDimensions } from './lib/image'
import { useBoardStore } from './store/boardStore'
import { useGridStore } from './store/gridStore'
import { useThemeStore } from './store/themeStore'
import { GeneratePromptBar } from './ui/GeneratePromptBar'
import { CanvasOverlayNav } from './ui/overlay/CanvasOverlayNav'
import { UrlImportModal } from './ui/UrlImportModal'

export default function App() {
  const hydrate = useBoardStore((s) => s.hydrate)
  const hydrated = useBoardStore((s) => s.hydrated)
  const hydrateTheme = useThemeStore((s) => s.hydrate)
  const themeHydrated = useThemeStore((s) => s.hydrated)
  const hydrateGrid = useGridStore((s) => s.hydrate)
  const gridHydrated = useGridStore((s) => s.hydrated)
  const board = useBoardStore((s) => s.getActiveBoard())
  const addItem = useBoardStore((s) => s.addItem)

  const [urlModalOpen, setUrlModalOpen] = useState(false)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const stageContainerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)

  useKeyboardShortcuts()

  useEffect(() => {
    hydrateTheme()
    hydrateGrid()
    void hydrate()
  }, [hydrate, hydrateTheme, hydrateGrid])

  useEffect(() => {
    const el = stageContainerRef.current
    if (!el) return

    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setSize({ width, height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [hydrated])

  const handleUrlImport = useCallback(
    async (src: string, exportBlocked: boolean) => {
      const dims = await getImageDimensions(src)
      const cx = size.width / 2
      const cy = size.height / 2
      const vp = board?.viewport ?? { x: 0, y: 0, scale: 1 }
      addItem({
        src,
        x: (cx - vp.x) / vp.scale - dims.width / 2,
        y: (cy - vp.y) / vp.scale - dims.height / 2,
        width: dims.width,
        height: dims.height,
        rotation: 0,
        exportBlocked: exportBlocked || dims.exportBlocked,
      })
    },
    [addItem, board?.viewport, size],
  )

  const handleExport = useCallback(() => {
    const stage = stageRef.current
    if (!stage || !board) return

    const items = board.items
    if (items.length === 0) return

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity

    for (const item of items) {
      minX = Math.min(minX, item.x)
      minY = Math.min(minY, item.y)
      maxX = Math.max(maxX, item.x + item.width)
      maxY = Math.max(maxY, item.y + item.height)
    }

    const padding = 40
    const exportWidth = maxX - minX + padding * 2
    const exportHeight = maxY - minY + padding * 2

    const viewportGroup = stage.findOne('#viewport')
    const exportTarget = viewportGroup ?? stage

    const dataUrl = exportTarget.toDataURL({
      x: minX - padding,
      y: minY - padding,
      width: exportWidth,
      height: exportHeight,
      pixelRatio: 2,
    })

    const link = document.createElement('a')
    link.download = `${board.name.replace(/\s+/g, '-').toLowerCase()}.png`
    link.href = dataUrl
    link.click()
  }, [board])

  if (!hydrated || !themeHydrated || !gridHydrated) {
    return (
      <div className="flex h-full items-center justify-center bg-white text-black dark:bg-neutral-950 dark:text-white">
        <p className="text-neutral-500 dark:text-neutral-400">Loading Moodspace…</p>
      </div>
    )
  }

  return (
    <div className="flex h-full bg-white text-black dark:bg-neutral-950 dark:text-white">
      <div ref={stageContainerRef} className="relative min-h-0 flex-1">
        {size.width > 0 && (
          <>
            <BoardCanvas width={size.width} height={size.height} stageRef={stageRef} />
            <CanvasOverlayNav
              onUrlImport={() => setUrlModalOpen(true)}
              onExport={handleExport}
              canvasWidth={size.width}
              canvasHeight={size.height}
            />
            <GeneratePromptBar canvasWidth={size.width} canvasHeight={size.height} />
          </>
        )}
      </div>

      <UrlImportModal
        open={urlModalOpen}
        onClose={() => setUrlModalOpen(false)}
        onImport={(src, exportBlocked) => void handleUrlImport(src, exportBlocked)}
      />
    </div>
  )
}
