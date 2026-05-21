import { useCallback, useEffect, useRef, useState } from 'react'
import { Group, Layer, Rect, Stage } from 'react-konva'
import type Konva from 'konva'
import { GRID_GAP } from '../lib/grid'
import type { ImageItem } from '../types'
import { fileToDataUrl, getImageDimensions, isGifDataUrl, isGifFile } from '../lib/image'
import { useBoardStore } from '../store/boardStore'
import { useGridStore } from '../store/gridStore'
import { useThemeStore } from '../store/themeStore'
import { extractPrimaryColors } from '../lib/colorExtract'
import { PALETTE_COLORS } from '../lib/colorPalette'
import { findPaletteItemForImage } from '../lib/findPaletteForImage'
import {
  getNodeScreenRect,
  pseudoPaletteOriginBesideImage,
  type LightboxRect,
} from '../lib/lightboxRect'
import { ImageLightbox } from '../ui/ImageLightbox'
import { VideoLightbox } from '../ui/VideoLightbox'
import { parseYouTubeVideo } from '../lib/video'
import { ImageNode } from './ImageNode'

/** Lower = slower zoom. ~3.5% per typical mouse wheel tick (deltaY ≈ 100). */
const ZOOM_SENSITIVITY = 0.02

function selectionIdsInMarquee(
  items: ImageItem[],
  box: { x1: number; y1: number; x2: number; y2: number },
): string[] {
  const x1 = Math.min(box.x1, box.x2)
  const y1 = Math.min(box.y1, box.y2)
  const x2 = Math.max(box.x1, box.x2)
  const y2 = Math.max(box.y1, box.y2)

  return items
    .filter((item) => {
      if (item.pending) return false
      const ix2 = item.x + item.width
      const iy2 = item.y + item.height
      return item.x < x2 && ix2 > x1 && item.y < y2 && iy2 > y1
    })
    .map((item) => item.id)
}

type Props = {
  width: number
  height: number
  stageRef?: React.MutableRefObject<Konva.Stage | null>
}

export function BoardCanvas({ width, height, stageRef: externalStageRef }: Props) {
  const internalStageRef = useRef<Konva.Stage>(null)
  const stageRef = externalStageRef ?? internalStageRef
  const viewportGroupRef = useRef<Konva.Group>(null)
  const board = useBoardStore((s) => s.getActiveBoard())
  const selectedIds = useBoardStore((s) => s.selectedIds)
  const setSelection = useBoardStore((s) => s.setSelection)
  const toggleSelection = useBoardStore((s) => s.toggleSelection)
  const clearSelection = useBoardStore((s) => s.clearSelection)
  const updateItem = useBoardStore((s) => s.updateItem)
  const setItemsPositions = useBoardStore((s) => s.setItemsPositions)
  const addItem = useBoardStore((s) => s.addItem)
  const setViewport = useBoardStore((s) => s.setViewport)
  const pushHistory = useBoardStore((s) => s.pushHistory)

  const [isPanning, setIsPanning] = useState(false)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const [lightbox, setLightbox] = useState<{
    sessionId: number
    src: string
    itemId: string
    paletteItemId?: string
    origin: LightboxRect
    colors?: string[]
    colorsLoading?: boolean
    paletteOrigin?: LightboxRect
  } | null>(null)
  const [videoLightbox, setVideoLightbox] = useState<{
    sessionId: number
    itemId: string
    embedUrl: string
  } | null>(null)
  const lightboxSessionRef = useRef(0)
  const panStart = useRef({ x: 0, y: 0, vx: 0, vy: 0 })
  const marqueeStart = useRef({ x: 0, y: 0 })
  const lastTouchCenter = useRef<{ x: number; y: number } | null>(null)

  const viewport = board?.viewport ?? { x: 0, y: 0, scale: 1 }

  const getItemScreenRect = useCallback((itemId: string): LightboxRect | null => {
    const stage = stageRef.current
    if (!stage) return null
    const node = stage.findOne(`#${itemId}`)
    if (!node) return null
    return getNodeScreenRect(node)
  }, [stageRef])

  const openImageLightbox = useCallback(
    (item: ImageItem, origin: LightboxRect) => {
      const items = board?.items ?? []
      const paletteItem = findPaletteItemForImage(item, items)
      const canvasColors = paletteItem?.colorPalette
      const paletteNode = paletteItem ? stageRef.current?.findOne(`#${paletteItem.id}`) : null
      const paletteOriginRect = paletteNode
        ? getNodeScreenRect(paletteNode)
        : pseudoPaletteOriginBesideImage(origin)

      const sessionId = ++lightboxSessionRef.current

      setLightbox({
        sessionId,
        src: item.src,
        itemId: item.id,
        paletteItemId: paletteItem?.id,
        origin,
        colors: canvasColors,
        colorsLoading: !canvasColors?.length,
        paletteOrigin: paletteOriginRect ?? undefined,
      })

      if (canvasColors?.length) return

      void extractPrimaryColors(item.src, PALETTE_COLORS)
        .then((colors) => {
          setLightbox((prev) =>
            prev?.sessionId === sessionId ? { ...prev, colors, colorsLoading: false } : prev,
          )
        })
        .catch(() => {
          setLightbox((prev) =>
            prev?.sessionId === sessionId ? { ...prev, colorsLoading: false } : prev,
          )
        })
    },
    [board?.items, stageRef],
  )

  const screenToWorld = useCallback(
    (sx: number, sy: number) => ({
      x: (sx - viewport.x) / viewport.scale,
      y: (sy - viewport.y) / viewport.scale,
    }),
    [viewport],
  )

  const applyMarqueeSelection = useCallback(
    (box: { x1: number; y1: number; x2: number; y2: number }) => {
      if (!board) return
      setSelection(selectionIdsInMarquee(board.items, box))
    },
    [board, setSelection],
  )

  const addImageAt = useCallback(
    async (
      src: string,
      worldX: number,
      worldY: number,
      exportBlocked = false,
      isGif = false,
    ) => {
      const dims = await getImageDimensions(src)
      addItem({
        src,
        isGif,
        x: worldX - dims.width / 2,
        y: worldY - dims.height / 2,
        width: dims.width,
        height: dims.height,
        rotation: 0,
        exportBlocked: exportBlocked || dims.exportBlocked,
      })
    },
    [addItem],
  )

  const handleFiles = useCallback(
    async (files: FileList | File[], clientX: number, clientY: number) => {
      const rect = stageRef.current?.container().getBoundingClientRect()
      if (!rect) return
      const world = screenToWorld(clientX - rect.left, clientY - rect.top)
      let offset = 0
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue
        const dataUrl = await fileToDataUrl(file)
        await addImageAt(
          dataUrl,
          world.x + offset,
          world.y + offset,
          false,
          isGifFile(file) || isGifDataUrl(dataUrl),
        )
        offset += 24
      }
    },
    [addImageAt, screenToWorld],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.code === 'Space' && !typing) {
        e.preventDefault()
        setSpaceHeld(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (e.code === 'Space' && !typing) setSpaceHeld(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.type.startsWith('image/')) {
          e.preventDefault()
          const file = item.getAsFile()
          if (!file) continue
          const centerX = width / 2
          const centerY = height / 2
          const world = screenToWorld(centerX, centerY)
          const dataUrl = await fileToDataUrl(file)
          await addImageAt(dataUrl, world.x, world.y, false, isGifFile(file) || isGifDataUrl(dataUrl))
          break
        }
      }

      const text = e.clipboardData?.getData('text/plain')?.trim()
      if (!text) return

      const youtube = parseYouTubeVideo(text)
      if (!youtube) return

      e.preventDefault()
      const centerX = width / 2
      const centerY = height / 2
      const world = screenToWorld(centerX, centerY)
      addItem({
        src: youtube.thumbnailUrl,
        isVideo: true,
        videoUrl: youtube.url,
        videoEmbedUrl: youtube.embedUrl,
        x: world.x - 160,
        y: world.y - 90,
        width: 320,
        height: 180,
        rotation: 0,
      })
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [addImageAt, addItem, screenToWorld, width, height])

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault()
    const stage = stageRef.current
    if (!stage) return

    const evt = e.evt

    // Pinch-to-zoom on trackpad (ctrl/cmd + scroll)
    if (evt.ctrlKey || evt.metaKey) {
      const pointer = stage.getPointerPosition()
      if (!pointer) return

      const scaleFactor = Math.exp(-evt.deltaY * ZOOM_SENSITIVITY)
      const newScale = Math.min(4, Math.max(0.1, viewport.scale * scaleFactor))

      const mousePointTo = {
        x: (pointer.x - viewport.x) / viewport.scale,
        y: (pointer.y - viewport.y) / viewport.scale,
      }

      setViewport({
        scale: newScale,
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      })
      return
    }

    // Two-finger trackpad pan (scroll without modifier)
    const vp = useBoardStore.getState().getActiveBoard()?.viewport ?? viewport
    setViewport({
      x: vp.x - evt.deltaX,
      y: vp.y - evt.deltaY,
    })
  }

  const getTouchCenter = (touches: TouchList) => {
    if (touches.length < 2) return null
    let x = 0
    let y = 0
    for (let i = 0; i < touches.length; i++) {
      x += touches[i].clientX
      y += touches[i].clientY
    }
    return { x: x / touches.length, y: y / touches.length }
  }

  const handleTouchStart = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length === 2) {
      lastTouchCenter.current = getTouchCenter(e.evt.touches)
    }
  }

  const handleTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length !== 2) {
      lastTouchCenter.current = null
      return
    }
    e.evt.preventDefault()

    const center = getTouchCenter(e.evt.touches)
    if (!center || !lastTouchCenter.current) return

    const vp = useBoardStore.getState().getActiveBoard()?.viewport ?? viewport
    setViewport({
      x: vp.x + (center.x - lastTouchCenter.current.x),
      y: vp.y + (center.y - lastTouchCenter.current.y),
    })
    lastTouchCenter.current = center
  }

  const handleTouchEnd = (e: Konva.KonvaEventObject<TouchEvent>) => {
    if (e.evt.touches.length < 2) {
      lastTouchCenter.current = null
    }
  }

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const isMiddle = e.evt.button === 1
    const isPan = spaceHeld || isMiddle

    if (isPan) {
      setIsPanning(true)
      panStart.current = { x: e.evt.clientX, y: e.evt.clientY, vx: viewport.x, vy: viewport.y }
      return
    }

    const stage = e.target.getStage()
    const clickedEmpty =
      e.target === stage || e.target.getClassName() === 'Layer'

    if (clickedEmpty) {
      clearSelection()
      const pos = stageRef.current?.getPointerPosition()
      if (pos) {
        const world = screenToWorld(pos.x, pos.y)
        marqueeStart.current = world
        setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y })
      }
    }
  }

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (isPanning) {
      const dx = e.evt.clientX - panStart.current.x
      const dy = e.evt.clientY - panStart.current.y
      setViewport({ x: panStart.current.vx + dx, y: panStart.current.vy + dy })
      return
    }

    if (marquee) {
      const pos = stageRef.current?.getPointerPosition()
      if (pos) {
        const world = screenToWorld(pos.x, pos.y)
        const next = { ...marquee, x2: world.x, y2: world.y }
        setMarquee(next)
        applyMarqueeSelection(next)
      }
    }
  }

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false)
      return
    }

    if (marquee) {
      applyMarqueeSelection(marquee)
      setMarquee(null)
    }
  }

  const theme = useThemeStore((s) => s.theme)
  const snapToGrid = useGridStore((s) => s.snapToGrid)
  const sortedItems = [...(board?.items ?? [])].sort((a, b) => a.z - b.z)

  const gridStep = GRID_GAP * viewport.scale
  const gridLine = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'
  const gridBackground = snapToGrid
    ? {
        backgroundImage: `
          linear-gradient(to right, ${gridLine} 1px, transparent 1px),
          linear-gradient(to bottom, ${gridLine} 1px, transparent 1px)
        `,
        backgroundSize: `${gridStep}px ${gridStep}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }
    : undefined

  const marqueeStroke = theme === 'dark' ? '#ffffff' : '#000000'
  const marqueeFill = theme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'

  return (
    <div
      className="relative flex-1 overflow-hidden bg-white dark:bg-neutral-950"
      style={{
        cursor: spaceHeld || isPanning ? 'grab' : 'default',
        touchAction: 'none',
        ...gridBackground,
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (e.dataTransfer.files.length) {
          void handleFiles(e.dataTransfer.files, e.clientX, e.clientY)
        }
      }}
    >
      {sortedItems.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-lg font-regular text-transparent bg-gradient-to-r from-neutral-500 via-neutral-900 to-neutral-500 bg-[length:200%_100%] bg-clip-text shimmer-text dark:from-neutral-500 dark:via-neutral-100 dark:to-neutral-500">
              Generate or drop something in...
            </p>
          </div>
        </div>
      )}

      <Stage
        ref={stageRef}
        width={width}
        height={height}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <Layer>
          <Group
            ref={viewportGroupRef}
            name="viewport"
            x={viewport.x}
            y={viewport.y}
            scaleX={viewport.scale}
            scaleY={viewport.scale}
          >
            {sortedItems.map((item) => (
              <ImageNode
                key={item.id}
                item={item}
                selected={selectedIds.includes(item.id)}
                selectedIds={selectedIds}
                onSelect={(shift) => {
                  if (shift) toggleSelection(item.id)
                  else setSelection([item.id])
                }}
                onChange={(patch) => updateItem(item.id, patch)}
                onGroupDragEnd={(updates) => {
                  setItemsPositions(updates)
                  pushHistory()
                }}
                onDragEnd={() => pushHistory()}
                hideForLightbox={
                  !!lightbox &&
                  (lightbox.itemId === item.id || lightbox.paletteItemId === item.id)
                }
                onOpenFullscreen={
                  item.src && !item.pending && !item.colorPalette
                    ? (origin) => {
                        if (item.isVideo && item.videoEmbedUrl) {
                          const sessionId = ++lightboxSessionRef.current
                          setVideoLightbox({ sessionId, itemId: item.id, embedUrl: item.videoEmbedUrl })
                          return
                        }
                        openImageLightbox(item, origin)
                      }
                    : undefined
                }
              />
            ))}
            {marquee && (
              <Rect
                x={Math.min(marquee.x1, marquee.x2)}
                y={Math.min(marquee.y1, marquee.y2)}
                width={Math.abs(marquee.x2 - marquee.x1)}
                height={Math.abs(marquee.y2 - marquee.y1)}
                fill={marqueeFill}
                stroke={marqueeStroke}
                strokeWidth={1 / viewport.scale}
                dash={[4 / viewport.scale, 4 / viewport.scale]}
                listening={false}
              />
            )}
          </Group>
        </Layer>
      </Stage>

      {lightbox && (
        <ImageLightbox
          key={lightbox.sessionId}
          src={lightbox.src}
          origin={lightbox.origin}
          colors={lightbox.colors}
          colorsLoading={lightbox.colorsLoading}
          paletteOrigin={lightbox.paletteOrigin}
          getOriginRect={() => getItemScreenRect(lightbox.itemId)}
          getPaletteOriginRect={
            lightbox.paletteItemId
              ? () => getItemScreenRect(lightbox.paletteItemId!)
              : undefined
          }
          onClose={() => {
            const sessionId = lightbox.sessionId
            setLightbox((prev) => (prev?.sessionId === sessionId ? null : prev))
          }}
        />
      )}
      {videoLightbox && (
        <VideoLightbox
          key={videoLightbox.sessionId}
          embedUrl={videoLightbox.embedUrl}
          onClose={() => {
            const sessionId = videoLightbox.sessionId
            setVideoLightbox((prev) => (prev?.sessionId === sessionId ? null : prev))
          }}
        />
      )}
    </div>
  )
}
