import { create } from 'zustand'

const STORAGE_KEY = 'moodspace-snap-grid'

function loadSnap(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(STORAGE_KEY) === 'true'
}

type GridStore = {
  snapToGrid: boolean
  hydrated: boolean
  hydrate: () => void
  toggleSnapToGrid: () => void
}

export const useGridStore = create<GridStore>((set, get) => ({
  snapToGrid: false,
  hydrated: false,

  hydrate: () => {
    set({ snapToGrid: loadSnap(), hydrated: true })
  },

  toggleSnapToGrid: () => {
    const next = !get().snapToGrid
    localStorage.setItem(STORAGE_KEY, String(next))
    set({ snapToGrid: next })
  },
}))
