import { useEffect, useRef, useState } from 'react'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { useBoardStore } from '../../store/boardStore'
import { glassShell } from './GlassPanel'
import { ChevronDownIcon, SpaceIcon } from './OverlayIcons'

export function SpaceSelector() {
  const boards = useBoardStore((s) => s.boards)
  const activeBoardId = useBoardStore((s) => s.activeBoardId)
  const board = useBoardStore((s) => s.getActiveBoard())
  const setActiveBoard = useBoardStore((s) => s.setActiveBoard)
  const createBoard = useBoardStore((s) => s.createBoard)
  const duplicateBoard = useBoardStore((s) => s.duplicateBoard)
  const deleteBoard = useBoardStore((s) => s.deleteBoard)
  const renameBoard = useBoardStore((s) => s.renameBoard)

  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setEditingId(null)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const commitRename = (id: string) => {
    const trimmed = editName.trim()
    if (trimmed) renameBoard(id, trimmed)
    setEditingId(null)
  }

  const triggerClass =
    'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-black transition-colors hover:bg-black/[0.06] dark:text-white dark:hover:bg-white/[0.06]'
  const itemActionBtn =
    'inline-flex size-6 items-center justify-center rounded-md text-neutral-500 opacity-0 transition hover:bg-black/[0.06] hover:text-black group-hover/item:opacity-100 focus-visible:opacity-100 dark:text-neutral-400 dark:hover:bg-white/[0.08] dark:hover:text-white'

  return (
    <div ref={rootRef} className="relative">
      <div
        className={`${glassShell} p-1 shadow-[0_18px_45px_-24px_rgba(15,23,42,0.55)] dark:shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)]`}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={triggerClass}
          aria-expanded={open}
          aria-haspopup="listbox"
        >
          <SpaceIcon />
          <span className="max-w-[140px] truncate">{board?.name ?? 'Space'}</span>
          <ChevronDownIcon />
        </button>
      </div>

      {open && (
        <div
          className={`absolute left-0 top-full z-50 mt-2 min-w-[220px] ${glassShell} p-1 shadow-lg`}
          role="listbox"
        >
          <div className="max-h-64 overflow-y-auto">
            {boards.map((b) => {
              const isActive = b.id === activeBoardId
              return (
                <div key={b.id} className="group/item">
                  {editingId === b.id ? (
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={() => commitRename(b.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(b.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      className="mx-1 mb-1 w-[calc(100%-0.5rem)] rounded-lg border border-black/[0.08] bg-white px-2 py-1.5 text-sm text-black outline-none focus:border-black dark:border-white/[0.12] dark:bg-neutral-900 dark:text-white dark:focus:border-white"
                      autoFocus
                    />
                  ) : (
                    <div
                      className={`mb-0.5 flex items-center gap-1 rounded-xl pr-1 ${
                        isActive ? 'bg-black/[0.08] dark:bg-white/[0.12]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          setActiveBoard(b.id)
                          setOpen(false)
                        }}
                        onDoubleClick={() => {
                          setEditName(b.name)
                          setEditingId(b.id)
                        }}
                        className={`flex-1 rounded-l-xl px-3 py-2 text-left text-sm ${
                          isActive
                            ? 'font-medium text-black dark:text-white'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setEditName(b.name)
                          setEditingId(b.id)
                        }}
                        className={itemActionBtn}
                        aria-label="Rename board"
                        title="Rename"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicateBoard(b.id)
                        }}
                        className={itemActionBtn}
                        aria-label="Copy board"
                        title="Copy"
                      >
                        <Copy size={14} />
                      </button>
                      {boards.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteBoard(b.id)
                          }}
                          className={itemActionBtn}
                          aria-label="Delete board"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              createBoard()
              setOpen(false)
            }}
            className="mt-0.5 flex w-full items-center justify-center rounded-xl border border-dashed border-black/[0.12] py-2 text-sm text-neutral-500 transition-colors hover:border-black/30 hover:text-black dark:border-white/[0.12] dark:text-neutral-400 dark:hover:border-white/30 dark:hover:text-white"
          >
            + New space
          </button>
        </div>
      )}
    </div>
  )
}
