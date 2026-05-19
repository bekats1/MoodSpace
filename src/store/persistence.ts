import { get, set } from 'idb-keyval'
import type { PersistedState } from '../types'

const STORAGE_KEY = 'moodspace-state'

let saveTimer: ReturnType<typeof setTimeout> | null = null

export async function loadState(): Promise<PersistedState | null> {
  const data = await get<PersistedState>(STORAGE_KEY)
  return data ?? null
}

export function saveStateDebounced(state: PersistedState, delay = 300): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    void set(STORAGE_KEY, state)
  }, delay)
}

export async function saveStateImmediate(state: PersistedState): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer)
  await set(STORAGE_KEY, state)
}
