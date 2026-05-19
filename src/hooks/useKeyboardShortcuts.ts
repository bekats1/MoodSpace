import { useEffect } from 'react'
import { useBoardStore } from '../store/boardStore'

export function useKeyboardShortcuts() {
  const undo = useBoardStore((s) => s.undo)
  const redo = useBoardStore((s) => s.redo)
  const removeSelected = useBoardStore((s) => s.removeSelected)
  const nudgeSelected = useBoardStore((s) => s.nudgeSelected)
  const bringForward = useBoardStore((s) => s.bringForward)
  const sendBackward = useBoardStore((s) => s.sendBackward)
  const alignSelectedToGrid = useBoardStore((s) => s.alignSelectedToGrid)
  const selectedIds = useBoardStore((s) => s.selectedIds)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      const mod = e.metaKey || e.ctrlKey

      if (mod && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
        return
      }
      if ((mod && e.key === 'y') || (mod && e.shiftKey && e.key === 'z')) {
        e.preventDefault()
        redo()
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        removeSelected()
        return
      }
      if (e.key === '[') {
        e.preventDefault()
        sendBackward()
        return
      }
      if (e.key === ']') {
        e.preventDefault()
        bringForward()
        return
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'g' && selectedIds.length > 0) {
        e.preventDefault()
        alignSelectedToGrid()
        return
      }

      const step = e.shiftKey ? 10 : 1
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault()
          nudgeSelected(0, -step)
          break
        case 'ArrowDown':
          e.preventDefault()
          nudgeSelected(0, step)
          break
        case 'ArrowLeft':
          e.preventDefault()
          nudgeSelected(-step, 0)
          break
        case 'ArrowRight':
          e.preventDefault()
          nudgeSelected(step, 0)
          break
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [
    undo,
    redo,
    removeSelected,
    nudgeSelected,
    bringForward,
    sendBackward,
    alignSelectedToGrid,
    selectedIds,
  ])
}
