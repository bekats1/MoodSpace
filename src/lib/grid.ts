import type { ImageItem } from '../types'

export const GRID_SIZE = 8
export const GRID_GAP = 24
export const MAX_MASONRY_COLS = 4
export const LAYOUT_ANIM_DURATION = 0.21

export function snapValue(value: number, grid = GRID_SIZE): number {
  return Math.round(value / grid) * grid
}

export function snapPoint(x: number, y: number, grid = GRID_SIZE): { x: number; y: number } {
  return { x: snapValue(x, grid), y: snapValue(y, grid) }
}

type LayoutMode = 'row' | 'column' | 'masonry'

function totalSpan(values: number[], gap: number): number {
  if (values.length === 0) return 0
  return values.reduce((s, v) => s + v, 0) + gap * (values.length - 1)
}

/** Pick row, column, or masonry packing from selection shape. */
function chooseLayoutMode(items: ImageItem[]): LayoutMode {
  const n = items.length
  if (n <= 1) return 'column'

  const widths = items.map((i) => i.width)
  const heights = items.map((i) => i.height)
  const totalW = totalSpan(widths, GRID_GAP)
  const totalH = totalSpan(heights, GRID_GAP)
  const maxW = Math.max(...widths)
  const maxH = Math.max(...heights)

  if (n === 2) {
    return totalW <= totalH ? 'row' : 'column'
  }

  // Few items: prefer a single row or column when the strip is clearly one-dimensional
  if (n <= 4 && totalW <= maxH * 2.5) return 'row'
  if (n <= 4 && totalH <= maxW * 1.25) return 'column'

  return 'masonry'
}

function masonryColumnCount(items: ImageItem[]): number {
  const n = items.length
  if (n <= 1) return 1

  const avgW = items.reduce((s, i) => s + i.width, 0) / n
  const avgH = items.reduce((s, i) => s + i.height, 0) / n
  const aspect = avgW / Math.max(avgH, 1)

  const cols = Math.ceil(Math.sqrt(n * Math.max(0.75, Math.min(2, aspect))))
  return Math.min(MAX_MASONRY_COLS, Math.max(2, Math.min(n, cols)))
}

function layoutRow(
  items: ImageItem[],
  origin: { x: number; y: number },
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const sorted = [...items].sort((a, b) => b.height - a.height || a.x - b.x)

  let x = origin.x
  for (const item of sorted) {
    positions.set(item.id, snapPoint(x, origin.y))
    x += item.width + GRID_GAP
  }

  return positions
}

function layoutColumn(
  items: ImageItem[],
  origin: { x: number; y: number },
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x)

  let y = origin.y
  for (const item of sorted) {
    positions.set(item.id, snapPoint(origin.x, y))
    y += item.height + GRID_GAP
  }

  return positions
}

/** Variable-width masonry: 24px gaps between items and between columns. */
function layoutMasonry(
  items: ImageItem[],
  origin: { x: number; y: number },
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const cols = masonryColumnCount(items)
  const sorted = [...items].sort((a, b) => b.height - a.height || a.x - b.x)

  const assignments: { item: ImageItem; col: number }[] = []
  const colHeights = new Array(cols).fill(0)
  const colWidths = new Array(cols).fill(0)

  for (const item of sorted) {
    const col = colHeights.indexOf(Math.min(...colHeights))
    assignments.push({ item, col })
    colHeights[col] += item.height + GRID_GAP
    colWidths[col] = Math.max(colWidths[col], item.width)
  }

  const colX: number[] = []
  let x = origin.x
  for (let c = 0; c < cols; c++) {
    colX[c] = x
    x += colWidths[c] + GRID_GAP
  }

  const colY = new Array(cols).fill(origin.y)
  for (const { item, col } of assignments) {
    positions.set(item.id, snapPoint(colX[col], colY[col]))
    colY[col] += item.height + GRID_GAP
  }

  return positions
}

/**
 * Moodboard layout: 24px gaps, auto row / column / masonry hybrid packing.
 */
export function layoutItemsOnGrid(
  items: ImageItem[],
  origin: { x: number; y: number },
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  if (items.length === 0) return positions

  if (items.length === 1) {
    positions.set(items[0].id, snapPoint(origin.x, origin.y))
    return positions
  }

  const mode = chooseLayoutMode(items)
  if (mode === 'row') return layoutRow(items, origin)
  if (mode === 'column') return layoutColumn(items, origin)
  return layoutMasonry(items, origin)
}

export function getSelectionAnchor(items: ImageItem[]): { x: number; y: number } {
  if (items.length === 0) return { x: 0, y: 0 }
  return {
    x: Math.min(...items.map((i) => i.x)),
    y: Math.min(...items.map((i) => i.y)),
  }
}
