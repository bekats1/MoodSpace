import { useEffect, useRef, useState } from 'react'
import { BoardCanvas } from './canvas/BoardCanvas'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useBoardStore } from './store/boardStore'
import { useGridStore } from './store/gridStore'
import { useThemeStore } from './store/themeStore'
import { GeneratePromptBar } from './ui/GeneratePromptBar'
import { CanvasOverlayNav } from './ui/overlay/CanvasOverlayNav'

export default function App() {
  const hydrate = useBoardStore((s) => s.hydrate)
  const hydrated = useBoardStore((s) => s.hydrated)
  const hydrateTheme = useThemeStore((s) => s.hydrate)
  const themeHydrated = useThemeStore((s) => s.hydrated)
  const hydrateGrid = useGridStore((s) => s.hydrate)
  const gridHydrated = useGridStore((s) => s.hydrated)

  const [size, setSize] = useState({ width: 0, height: 0 })
  const stageContainerRef = useRef<HTMLDivElement>(null)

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

  if (!hydrated || !themeHydrated || !gridHydrated) {
    return (
      <div className="flex h-full items-center justify-center bg-white text-black dark:bg-neutral-950 dark:text-white">
        <p className="text-neutral-500 dark:text-neutral-400">Loading MoodSpace…</p>
      </div>
    )
  }

  return (
    <div className="flex h-full bg-white text-black dark:bg-neutral-950 dark:text-white">
      <div ref={stageContainerRef} className="relative min-h-0 flex-1">
        {size.width > 0 && (
          <>
            <BoardCanvas width={size.width} height={size.height} />
            <CanvasOverlayNav canvasWidth={size.width} canvasHeight={size.height} />
            <GeneratePromptBar canvasWidth={size.width} canvasHeight={size.height} />
          </>
        )}
      </div>
    </div>
  )
}
