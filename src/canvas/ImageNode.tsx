import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Image, Group, Rect, Text } from 'react-konva'
import Konva from 'konva'
import { getNodeScreenRect, type LightboxRect } from '../lib/lightboxRect'
import { isGifDataUrl, isGifUrl } from '../lib/image'
import type { ImageItem } from '../types'
import { LAYOUT_ANIM_DURATION, snapPoint } from '../lib/grid'
import { useBoardStore } from '../store/boardStore'
import { useGridStore } from '../store/gridStore'
import { useThemeStore } from '../store/themeStore'
import { useImageLoader } from './useImageLoader'

const CORNER_RADIUS = 4
const SELECTED_SCALE = 1.01
const SELECT_SCALE_DURATION = 0.18

function ScaledNodeBody({
  width,
  height,
  selected,
  children,
}: {
  width: number
  height: number
  selected: boolean
  children: ReactNode
}) {
  const scaleRef = useRef<Konva.Group>(null)

  useEffect(() => {
    const node = scaleRef.current
    if (!node) return

    const tween = new Konva.Tween({
      node,
      scaleX: selected ? SELECTED_SCALE : 1,
      scaleY: selected ? SELECTED_SCALE : 1,
      duration: SELECT_SCALE_DURATION,
      easing: Konva.Easings.EaseOut,
    })
    tween.play()
    return () => {
      tween.destroy()
    }
  }, [selected])

  return (
    <Group ref={scaleRef} x={width / 2} y={height / 2} offsetX={width / 2} offsetY={height / 2}>
      {children}
    </Group>
  )
}

function nodeBorderColor(isDark: boolean): string {
  return isDark ? '#525252' : '#d4d4d4'
}

function selectionStrokeColor(isDark: boolean): string {
  return isDark ? '#ffffff' : '#000000'
}

function NodeChrome({
  width,
  height,
  selected,
  interactive,
  isDark,
}: {
  width: number
  height: number
  selected: boolean
  interactive: boolean
  isDark: boolean
}) {
  return (
    <>
      <Rect
        width={width}
        height={height}
        cornerRadius={CORNER_RADIUS}
        stroke={nodeBorderColor(isDark)}
        strokeWidth={1}
        strokeScaleEnabled={false}
        listening={false}
      />
      {selected && interactive && (
        <Rect
          width={width}
          height={height}
          cornerRadius={CORNER_RADIUS}
          stroke={selectionStrokeColor(isDark)}
          strokeWidth={2}
          strokeScaleEnabled={false}
          listening={false}
        />
      )}
      {interactive && (
        <Rect
          width={width}
          height={height}
          cornerRadius={CORNER_RADIUS}
          fill="rgba(0,0,0,0.01)"
          listening
        />
      )}
    </>
  )
}

function hexLuminance(hex: string): number {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function labelColor(hex: string): string {
  return hexLuminance(hex) > 150 ? '#000000' : '#FFFFFF'
}

type PositionUpdate = { id: string; x: number; y: number }

type GroupDragState = {
  startPrimary: { x: number; y: number }
  starts: Map<string, { x: number; y: number }>
}

type Props = {
  item: ImageItem
  selected: boolean
  selectedIds: string[]
  onSelect: (shiftKey: boolean) => void
  onChange: (patch: Partial<ImageItem>) => void
  onGroupDragEnd: (updates: PositionUpdate[]) => void
  onDragEnd: () => void
  onOpenFullscreen?: (origin: LightboxRect) => void
  hideForLightbox?: boolean
}

function collectNodePositions(stage: Konva.Stage, ids: string[]): Map<string, { x: number; y: number }> {
  const starts = new Map<string, { x: number; y: number }>()
  for (const id of ids) {
    const node = stage.findOne(`#${id}`) as Konva.Group | undefined
    if (node) starts.set(id, { x: node.x(), y: node.y() })
  }
  return starts
}

function applyGroupDragDelta(
  stage: Konva.Stage,
  starts: Map<string, { x: number; y: number }>,
  primaryId: string,
  dx: number,
  dy: number,
) {
  for (const [id, start] of starts) {
    if (id === primaryId) continue
    const node = stage.findOne(`#${id}`) as Konva.Group | undefined
    node?.position({ x: start.x + dx, y: start.y + dy })
  }
}

function SkeletonPlaceholder({
  width,
  height,
  isDark,
}: {
  width: number
  height: number
  isDark: boolean
}) {
  const rectRef = useRef<Konva.Rect>(null)

  useEffect(() => {
    const rect = rectRef.current
    const layer = rect?.getLayer()
    if (!rect || !layer) return

    const anim = new Konva.Animation((frame) => {
      const t = (frame?.time ?? 0) / 1000
      rect.opacity(0.45 + 0.3 * Math.sin(t * 2.5))
    }, layer)

    anim.start()
    return () => {
      anim.stop()
    }
  }, [])

  return (
    <>
      <Rect
        ref={rectRef}
        width={width}
        height={height}
        cornerRadius={CORNER_RADIUS}
        fill={isDark ? '#262626' : '#e5e5e5'}
      />
      <Rect
        width={width}
        height={height}
        cornerRadius={CORNER_RADIUS}
        stroke={nodeBorderColor(isDark)}
        strokeWidth={1}
        strokeScaleEnabled={false}
        listening={false}
      />
    </>
  )
}

export function ImageNode({
  item,
  selected,
  selectedIds,
  onSelect,
  onChange,
  onGroupDragEnd,
  onDragEnd,
  onOpenFullscreen,
  hideForLightbox = false,
}: Props) {
  const theme = useThemeStore((s) => s.theme)
  const snapToGrid = useGridStore((s) => s.snapToGrid)
  const layoutAnimationGeneration = useBoardStore((s) => s.layoutAnimationGeneration)
  const layoutAnimationFrom = useBoardStore((s) => s.layoutAnimationFrom)
  const layoutAnimationTargets = useBoardStore((s) => s.layoutAnimationTargets)
  const layoutAnimationPending = useBoardStore((s) => s.layoutAnimationPending)
  const completeLayoutAnimation = useBoardStore((s) => s.completeLayoutAnimation)
  const isDark = theme === 'dark'
  const image = useImageLoader(item.pending ? '' : item.src)
  const isGifNode = item.isGif || isGifDataUrl(item.src) || isGifUrl(item.src)

  const [pos, setPos] = useState({ x: item.x, y: item.y })
  const animatingRef = useRef(false)
  const activeTweenGenRef = useRef(0)
  const groupDragRef = useRef<GroupDragState | null>(null)
  const rootGroupRef = useRef<Konva.Group>(null)

  const isGroupDrag = selected && selectedIds.length > 1

  const finishDrag = (
    node: Konva.Group,
    interactive: boolean,
  ) => {
    if (!interactive) return

    const x = node.x()
    const y = node.y()

    if (groupDragRef.current) {
      const { startPrimary, starts } = groupDragRef.current
      groupDragRef.current = null

      const snappedPrimary = snapToGrid ? snapPoint(x, y) : { x, y }
      if (snapToGrid) node.position(snappedPrimary)

      const dx = snappedPrimary.x - startPrimary.x
      const dy = snappedPrimary.y - startPrimary.y
      const updates: PositionUpdate[] = []

      for (const [id, start] of starts) {
        const next = { x: start.x + dx, y: start.y + dy }
        if (id !== item.id) {
          const stage = node.getStage()
          const other = stage?.findOne(`#${id}`) as Konva.Group | undefined
          other?.position(next)
        }
        updates.push({ id, ...next })
      }

      setPos(snappedPrimary)
      onGroupDragEnd(updates)
      return
    }

    const next = snapToGrid ? snapPoint(x, y) : { x, y }
    if (snapToGrid) node.position(next)
    setPos(next)
    onChange(next)
    onDragEnd()
  }

  const dragHandlersFor = (interactive: boolean) => ({
    onDragStart: (e: Konva.KonvaEventObject<DragEvent>) => {
      if (!interactive || !isGroupDrag) return
      const node = e.target as Konva.Group
      const stage = node.getStage()
      if (!stage) return
      groupDragRef.current = {
        startPrimary: { x: node.x(), y: node.y() },
        starts: collectNodePositions(stage, selectedIds),
      }
    },
    onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => {
      if (!interactive || !groupDragRef.current) return
      const node = e.target as Konva.Group
      const stage = node.getStage()
      if (!stage) return
      const { startPrimary, starts } = groupDragRef.current
      applyGroupDragDelta(
        stage,
        starts,
        item.id,
        node.x() - startPrimary.x,
        node.y() - startPrimary.y,
      )
    },
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
      finishDrag(e.target as Konva.Group, interactive)
    },
  })

  const pointerSelectHandlers = (interactive: boolean) => ({
    onMouseDown: (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!interactive) return
      e.cancelBubble = true
      if (e.evt.shiftKey) {
        onSelect(true)
      } else if (!selected) {
        onSelect(false)
      }
    },
    onClick: (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (!interactive) return
      e.cancelBubble = true
      if (e.evt.shiftKey) onSelect(true)
    },
    onTap: (e: Konva.KonvaEventObject<TouchEvent>) => {
      if (!interactive) return
      e.cancelBubble = true
      if (!selected) onSelect(false)
    },
  })

  useEffect(() => {
    if (!animatingRef.current) {
      setPos({ x: item.x, y: item.y })
    }
  }, [item.x, item.y])

  useLayoutEffect(() => {
    const from = layoutAnimationFrom[item.id]
    const target = layoutAnimationTargets[item.id]
    if (!from || !target) return
    if (activeTweenGenRef.current === layoutAnimationGeneration) return

    activeTweenGenRef.current = layoutAnimationGeneration

    if (from.x === target.x && from.y === target.y) {
      completeLayoutAnimation()
      return
    }

    animatingRef.current = true
    setPos(from)

    const start = performance.now()
    const durationMs = LAYOUT_ANIM_DURATION * 1000
    const dx = target.x - from.x
    const dy = target.y - from.y

    let rafId = 0

    const tick = (now: number) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / durationMs)
      const eased = Konva.Easings.EaseInOut(t, 0, 1, 1)
      setPos({
        x: from.x + dx * eased,
        y: from.y + dy * eased,
      })

      if (t < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        animatingRef.current = false
        setPos(target)
        activeTweenGenRef.current = 0
        completeLayoutAnimation()
      }
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      animatingRef.current = false
      activeTweenGenRef.current = 0
    }
  }, [
    layoutAnimationGeneration,
    layoutAnimationFrom,
    layoutAnimationTargets,
    item.id,
    completeLayoutAnimation,
  ])

  useEffect(() => {
    if (!isGifNode || item.pending || hideForLightbox || !image) return
    const layer = rootGroupRef.current?.getLayer()
    if (!layer) return

    // Force regular redraws so animated GIF frames advance on canvas.
    let rafId = 0
    const tick = () => {
      layer.batchDraw()
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [hideForLightbox, image, isGifNode, item.pending])

  const colors = item.colorPalette
  if (colors?.length) {
    const layoutAnimating = layoutAnimationPending > 0
    const swatchH = item.height / colors.length

    return (
      <Group
        ref={rootGroupRef}
        id={item.id}
        x={pos.x}
        y={pos.y}
        rotation={item.rotation}
        visible={!hideForLightbox}
        listening={!hideForLightbox}
        draggable={!layoutAnimating && !hideForLightbox}
        {...pointerSelectHandlers(true)}
        {...dragHandlersFor(true)}
      >
        <ScaledNodeBody width={item.width} height={item.height} selected={selected}>
        <Group
          clipFunc={(ctx) => {
            const w = item.width
            const h = item.height
            const r = CORNER_RADIUS
            ctx.beginPath()
            ctx.moveTo(r, 0)
            ctx.lineTo(w - r, 0)
            ctx.quadraticCurveTo(w, 0, w, r)
            ctx.lineTo(w, h - r)
            ctx.quadraticCurveTo(w, h, w - r, h)
            ctx.lineTo(r, h)
            ctx.quadraticCurveTo(0, h, 0, h - r)
            ctx.lineTo(0, r)
            ctx.quadraticCurveTo(0, 0, r, 0)
            ctx.closePath()
          }}
        >
          {colors.map((hex, i) => (
            <Group key={hex + i} y={i * swatchH}>
              <Rect width={item.width} height={swatchH} fill={hex} listening={false} />
              <Text
                text={hex}
                width={item.width}
                height={swatchH}
                align="center"
                verticalAlign="middle"
                fontSize={9}
                fontFamily="DM Sans, system-ui, sans-serif"
                fill={labelColor(hex)}
                listening={false}
              />
              {i < colors.length - 1 && (
                <Rect
                  y={swatchH - 0.5}
                  width={item.width}
                  height={0.5}
                  fill="rgba(0,0,0,0.12)"
                  listening={false}
                />
              )}
            </Group>
          ))}
        </Group>
        <NodeChrome
          width={item.width}
          height={item.height}
          selected={selected}
          interactive
          isDark={isDark}
        />
        </ScaledNodeBody>
      </Group>
    )
  }

  if (!item.pending && !image) return null

  const interactive = !item.pending
  const layoutAnimating = layoutAnimationPending > 0

  const openFullscreenFromNode = (node: Konva.Group) => {
    if (!interactive || !item.src) return
    const rect = getNodeScreenRect(node)
    if (rect) onOpenFullscreen?.(rect)
  }

  return (
    <Group
      ref={rootGroupRef}
      id={item.id}
      x={pos.x}
      y={pos.y}
      rotation={item.rotation}
      visible={!hideForLightbox}
      listening={!hideForLightbox}
      draggable={interactive && !layoutAnimating && !hideForLightbox}
      {...pointerSelectHandlers(interactive)}
      {...dragHandlersFor(interactive)}
      onDblClick={(e) => {
        e.cancelBubble = true
        openFullscreenFromNode(e.currentTarget as Konva.Group)
      }}
      onDblTap={(e) => {
        e.cancelBubble = true
        openFullscreenFromNode(e.currentTarget as Konva.Group)
      }}
    >
      <ScaledNodeBody width={item.width} height={item.height} selected={selected}>
        {item.pending ? (
          <SkeletonPlaceholder width={item.width} height={item.height} isDark={isDark} />
        ) : (
          <Image
            image={image!}
            width={item.width}
            height={item.height}
            cornerRadius={CORNER_RADIUS}
            perfectDrawEnabled={false}
            shadowForStrokeEnabled={false}
            listening={false}
          />
        )}
        <NodeChrome
          width={item.width}
          height={item.height}
          selected={selected}
          interactive={interactive}
          isDark={isDark}
        />
      </ScaledNodeBody>
    </Group>
  )
}
