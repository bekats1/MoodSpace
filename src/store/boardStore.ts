import { create } from 'zustand'
import { getSelectionAnchor, layoutItemsOnGrid } from '../lib/grid'
import { createId } from '../lib/id'
import type { Board, ImageItem, Viewport } from '../types'
import { loadState, saveStateDebounced } from './persistence'

const MAX_HISTORY = 50

function makeBoard(name?: string): Board {
  return {
    id: createId(),
    name: name ?? 'Untitled board',
    items: [],
    viewport: { x: 0, y: 0, scale: 1 },
    updatedAt: Date.now(),
  }
}

function snapshotBoard(board: Board): Board {
  return structuredClone(board)
}

type BoardStore = {
  boards: Board[]
  activeBoardId: string | null
  selectedIds: string[]
  history: Board[]
  historyIndex: number
  hydrated: boolean

  hydrate: () => Promise<void>
  getActiveBoard: () => Board | null
  persist: () => void

  createBoard: (name?: string) => void
  duplicateBoard: (id: string) => void
  deleteBoard: (id: string) => void
  renameBoard: (id: string, name: string) => void
  setActiveBoard: (id: string) => void

  pushHistory: () => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean

  updateActiveBoard: (updater: (board: Board) => Board, recordHistory?: boolean) => void
  setViewport: (viewport: Partial<Viewport>) => void
  addItem: (item: Omit<ImageItem, 'id' | 'z'>) => string
  updateItem: (id: string, patch: Partial<ImageItem>) => void
  setItemsPositions: (updates: { id: string; x: number; y: number }[]) => void
  removeItem: (id: string) => void
  removeSelected: () => void
  setSelection: (ids: string[]) => void
  toggleSelection: (id: string) => void
  clearSelection: () => void
  bringForward: () => void
  sendBackward: () => void
  bringToFront: () => void
  sendToBack: () => void
  nudgeSelected: (dx: number, dy: number) => void
  alignSelectedToGrid: () => void

  layoutAnimationGeneration: number
  layoutAnimationFrom: Record<string, { x: number; y: number }>
  layoutAnimationTargets: Record<string, { x: number; y: number }>
  layoutAnimationPending: number
  completeLayoutAnimation: () => void
}

function getNextZ(items: ImageItem[]): number {
  if (items.length === 0) return 0
  return Math.max(...items.map((i) => i.z)) + 1
}

function reorderItems(
  get: () => BoardStore,
  direction: 'forward' | 'backward' | 'front' | 'back',
) {
  const { selectedIds } = get()
  get().updateActiveBoard((b) => {
    const sorted = [...b.items].sort((a, c) => a.z - c.z)

    if (direction === 'front') {
      const rest = sorted.filter((i) => !selectedIds.includes(i.id))
      const selected = sorted.filter((i) => selectedIds.includes(i.id))
      return { ...b, items: [...rest, ...selected].map((item, z) => ({ ...item, z })) }
    }
    if (direction === 'back') {
      const selected = sorted.filter((i) => selectedIds.includes(i.id))
      const rest = sorted.filter((i) => !selectedIds.includes(i.id))
      return { ...b, items: [...selected, ...rest].map((item, z) => ({ ...item, z })) }
    }

    const next = [...sorted]
    if (direction === 'forward') {
      for (let i = next.length - 2; i >= 0; i--) {
        if (selectedIds.includes(next[i].id) && !selectedIds.includes(next[i + 1].id)) {
          ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
        }
      }
    } else {
      for (let i = 1; i < next.length; i++) {
        if (selectedIds.includes(next[i].id) && !selectedIds.includes(next[i - 1].id)) {
          ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
        }
      }
    }
    return { ...b, items: next.map((item, z) => ({ ...item, z })) }
  })
}

export const useBoardStore = create<BoardStore>((set, get) => ({
  boards: [],
  activeBoardId: null,
  selectedIds: [],
  history: [],
  historyIndex: -1,
  hydrated: false,
  layoutAnimationGeneration: 0,
  layoutAnimationFrom: {},
  layoutAnimationTargets: {},
  layoutAnimationPending: 0,

  completeLayoutAnimation: () => {
    const { layoutAnimationPending, layoutAnimationTargets } = get()
    const pending = Math.max(0, layoutAnimationPending - 1)
    if (pending > 0) {
      set({ layoutAnimationPending: pending })
      return
    }

    const targets = layoutAnimationTargets
    if (Object.keys(targets).length > 0) {
      get().updateActiveBoard(
        (b) => ({
          ...b,
          items: b.items.map((i) => {
            const pos = targets[i.id]
            return pos ? { ...i, x: pos.x, y: pos.y } : i
          }),
        }),
        false,
      )
    }

    set({
      layoutAnimationPending: 0,
      layoutAnimationFrom: {},
      layoutAnimationTargets: {},
    })
  },

  hydrate: async () => {
    const saved = await loadState()
    if (saved && saved.boards.length > 0) {
      set({
        boards: saved.boards,
        activeBoardId: saved.activeBoardId ?? saved.boards[0].id,
        hydrated: true,
      })
    } else {
      const board = makeBoard('My moodboard')
      set({
        boards: [board],
        activeBoardId: board.id,
        hydrated: true,
      })
    }
    const board = get().getActiveBoard()
    if (board) {
      set({ history: [snapshotBoard(board)], historyIndex: 0 })
    }
  },

  getActiveBoard: () => {
    const { boards, activeBoardId } = get()
    return boards.find((b) => b.id === activeBoardId) ?? null
  },

  persist: () => {
    const { boards, activeBoardId, hydrated } = get()
    if (!hydrated) return
    saveStateDebounced({ boards, activeBoardId })
  },

  createBoard: (name) => {
    const board = makeBoard(name)
    set((s) => ({
      boards: [...s.boards, board],
      activeBoardId: board.id,
      selectedIds: [],
      history: [snapshotBoard(board)],
      historyIndex: 0,
    }))
    get().persist()
  },

  duplicateBoard: (id) => {
    const source = get().boards.find((b) => b.id === id)
    if (!source) return
    const copy: Board = {
      ...structuredClone(source),
      id: createId(),
      name: `${source.name} (copy)`,
      updatedAt: Date.now(),
    }
    set((s) => ({
      boards: [...s.boards, copy],
      activeBoardId: copy.id,
      selectedIds: [],
      history: [snapshotBoard(copy)],
      historyIndex: 0,
    }))
    get().persist()
  },

  deleteBoard: (id) => {
    const { boards, activeBoardId } = get()
    if (boards.length <= 1) return
    const next = boards.filter((b) => b.id !== id)
    const newActive = activeBoardId === id ? next[0].id : activeBoardId
    const board = next.find((b) => b.id === newActive)!
    set({
      boards: next,
      activeBoardId: newActive,
      selectedIds: [],
      history: [snapshotBoard(board)],
      historyIndex: 0,
    })
    get().persist()
  },

  renameBoard: (id, name) => {
    set((s) => ({
      boards: s.boards.map((b) =>
        b.id === id ? { ...b, name, updatedAt: Date.now() } : b,
      ),
    }))
    get().persist()
  },

  setActiveBoard: (id) => {
    const board = get().boards.find((b) => b.id === id)
    if (!board) return
    set({
      activeBoardId: id,
      selectedIds: [],
      history: [snapshotBoard(board)],
      historyIndex: 0,
    })
    get().persist()
  },

  pushHistory: () => {
    const board = get().getActiveBoard()
    if (!board) return
    const snap = snapshotBoard(board)
    set((s) => {
      const trimmed = s.history.slice(0, s.historyIndex + 1)
      const next = [...trimmed, snap].slice(-MAX_HISTORY)
      return { history: next, historyIndex: next.length - 1 }
    })
  },

  undo: () => {
    const { historyIndex, history, activeBoardId } = get()
    if (historyIndex <= 0) return
    const newIndex = historyIndex - 1
    const snap = history[newIndex]
    set((s) => ({
      historyIndex: newIndex,
      boards: s.boards.map((b) => (b.id === activeBoardId ? snap : b)),
      selectedIds: [],
    }))
    get().persist()
  },

  redo: () => {
    const { historyIndex, history, activeBoardId } = get()
    if (historyIndex >= history.length - 1) return
    const newIndex = historyIndex + 1
    const snap = history[newIndex]
    set((s) => ({
      historyIndex: newIndex,
      boards: s.boards.map((b) => (b.id === activeBoardId ? snap : b)),
      selectedIds: [],
    }))
    get().persist()
  },

  canUndo: () => get().historyIndex > 0,
  canRedo: () => get().historyIndex < get().history.length - 1,

  updateActiveBoard: (updater, recordHistory = true) => {
    const { activeBoardId } = get()
    if (!activeBoardId) return
    if (recordHistory) get().pushHistory()
    set((s) => ({
      boards: s.boards.map((b) =>
        b.id === activeBoardId
          ? { ...updater(b), updatedAt: Date.now() }
          : b,
      ),
    }))
    get().persist()
  },

  setViewport: (viewport) => {
    get().updateActiveBoard(
      (b) => ({ ...b, viewport: { ...b.viewport, ...viewport } }),
      false,
    )
  },

  addItem: (item) => {
    const id = createId()
    get().updateActiveBoard((b) => {
      const z = getNextZ(b.items)
      const newItem: ImageItem = { ...item, id, z }
      return { ...b, items: [...b.items, newItem] }
    })
    set({ selectedIds: [id] })
    return id
  },

  removeItem: (id) => {
    get().updateActiveBoard((b) => ({
      ...b,
      items: b.items.filter((i) => i.id !== id),
    }))
    set((s) => ({
      selectedIds: s.selectedIds.filter((sid) => sid !== id),
    }))
  },

  updateItem: (id, patch) => {
    get().updateActiveBoard((b) => ({
      ...b,
      items: b.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }), false)
    get().persist()
  },

  setItemsPositions: (updates) => {
    if (updates.length === 0) return
    const byId = new Map(updates.map((u) => [u.id, u]))
    get().updateActiveBoard(
      (b) => ({
        ...b,
        items: b.items.map((i) => {
          const next = byId.get(i.id)
          return next ? { ...i, x: next.x, y: next.y } : i
        }),
      }),
      false,
    )
    get().persist()
  },

  removeSelected: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    get().updateActiveBoard((b) => ({
      ...b,
      items: b.items.filter((i) => !selectedIds.includes(i.id)),
    }))
    set({ selectedIds: [] })
  },

  setSelection: (ids) => set({ selectedIds: ids }),

  toggleSelection: (id) => {
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((x) => x !== id)
        : [...s.selectedIds, id],
    }))
  },

  clearSelection: () => set({ selectedIds: [] }),

  bringForward: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    reorderItems(get, 'forward')
  },
  sendBackward: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    reorderItems(get, 'backward')
  },
  bringToFront: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    reorderItems(get, 'front')
  },
  sendToBack: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    reorderItems(get, 'back')
  },

  nudgeSelected: (dx, dy) => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    get().updateActiveBoard((b) => ({
      ...b,
      items: b.items.map((i) =>
        selectedIds.includes(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i,
      ),
    }))
  },

  alignSelectedToGrid: () => {
    const { selectedIds } = get()
    if (selectedIds.length === 0) return
    const board = get().getActiveBoard()
    if (!board) return

    const selected = board.items.filter((i) => selectedIds.includes(i.id))
    const anchor = getSelectionAnchor(selected)
    const positions = layoutItemsOnGrid(selected, anchor)

    const from: Record<string, { x: number; y: number }> = {}
    const targets: Record<string, { x: number; y: number }> = {}
    let animatedCount = 0

    for (const item of selected) {
      const pos = positions.get(item.id)
      if (!pos) continue
      if (pos.x !== item.x || pos.y !== item.y) {
        from[item.id] = { x: item.x, y: item.y }
        targets[item.id] = { x: pos.x, y: pos.y }
        animatedCount++
      }
    }

    if (animatedCount === 0) return

    get().pushHistory()
    set((s) => ({
      layoutAnimationGeneration: s.layoutAnimationGeneration + 1,
      layoutAnimationFrom: from,
      layoutAnimationTargets: targets,
      layoutAnimationPending: animatedCount,
    }))
  },
}))
