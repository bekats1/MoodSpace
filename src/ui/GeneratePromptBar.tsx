import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { buildGenerationContext, composeGenerationPrompt } from '../lib/generationContext'
import { generateImageFromPrompt, isGeminiConfigured, MAX_CONTEXT_IMAGES } from '../lib/gemini'
import { getContextPreviewSrc } from '../lib/paletteImage'
import { getImageDimensions } from '../lib/image'
import { extractPrimaryColors } from '../lib/colorExtract'
import { computePalettePlacement, createPaletteItem } from '../lib/colorPalette'
import { computeGenerationPlacement, getPlaceholderSize } from '../lib/placement'
import { ArrowUp } from 'lucide-react'
import { ColorExtractIcon, GenerateIcon, GridIcon, TrashIcon } from '../icons'
import { useBoardStore } from '../store/boardStore'
import { glassShell } from './overlay/GlassPanel'

const MODEL_LABEL = 'Nano Banana Pro'

type Props = {
  canvasWidth: number
  canvasHeight: number
}

function SendIcon() {
  return <ArrowUp width={14} height={14} aria-hidden strokeWidth={1.75} />
}

const tooltipClass =
  'pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-black/[0.08] bg-neutral-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/action-tip:opacity-100 group-focus-within/action-tip:opacity-100 dark:border-white/[0.08] dark:bg-neutral-100 dark:text-neutral-900'

function ActionBarButton({
  label,
  className,
  children,
  ...props
}: { label: string; className?: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <span className="group/action-tip relative inline-flex">
      <button type="button" className={className} aria-label={label} {...props}>
        {children}
      </button>
      <span role="tooltip" className={tooltipClass}>
        {label}
      </span>
    </span>
  )
}

const actionBarEase = 'cubic-bezier(0.22, 1, 0.36, 1)'

function CollapsibleActionSlot({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <span
      className="inline-grid overflow-visible transition-[max-width,opacity,margin] duration-300 motion-reduce:transition-none"
      style={{
        maxWidth: show ? '3.25rem' : 0,
        opacity: show ? 1 : 0,
        marginRight: show ? 0 : '-0.25rem',
        transitionTimingFunction: actionBarEase,
      }}
      aria-hidden={!show}
    >
      <span
        className="inline-flex min-w-max transition-[transform,opacity] duration-300 motion-reduce:transition-none"
        style={{
          transform: show ? 'scale(1)' : 'scale(0.92)',
          opacity: show ? 1 : 0,
          transitionTimingFunction: actionBarEase,
          pointerEvents: show ? 'auto' : 'none',
        }}
      >
        {children}
      </span>
    </span>
  )
}

export function GeneratePromptBar({ canvasWidth, canvasHeight }: Props) {
  const board = useBoardStore((s) => s.getActiveBoard())
  const selectedIds = useBoardStore((s) => s.selectedIds)
  const setSelection = useBoardStore((s) => s.setSelection)
  const addItem = useBoardStore((s) => s.addItem)
  const updateItem = useBoardStore((s) => s.updateItem)
  const removeItem = useBoardStore((s) => s.removeItem)
  const removeSelected = useBoardStore((s) => s.removeSelected)
  const alignSelectedToGrid = useBoardStore((s) => s.alignSelectedToGrid)
  const pushHistory = useBoardStore((s) => s.pushHistory)

  const [chatOpen, setChatOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const selectedItems =
    board?.items.filter((i) => selectedIds.includes(i.id) && !i.pending) ?? []
  const selectedImages = selectedItems.filter((i) => !i.colorPalette)
  const hasPaletteSelected = selectedItems.some((i) => i.colorPalette?.length)
  const showGridAction = selectedImages.length >= 2
  const extractSource = selectedItems.find((i) => i.src && !i.colorPalette)
  const showPaletteAction = !hasPaletteSelected && !!extractSource
  const configured = isGeminiConfigured()
  const canSubmit = configured && prompt.trim().length > 0 && !loading
  const hasSelection = selectedIds.length > 0
  const shouldShowBar = !!board
  const showComposer = chatOpen || !hasSelection

  useEffect(() => {
    if (shouldShowBar) {
      setExiting(false)
      setMounted(true)
      return
    }

    if (!mounted) return

    setChatOpen(false)
    setExiting(true)
    const timer = window.setTimeout(() => {
      setMounted(false)
      setExiting(false)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [mounted, shouldShowBar])

  useEffect(() => {
    if (chatOpen && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [chatOpen])

  const removeFromSelection = (id: string) => {
    setSelection(selectedIds.filter((sid) => sid !== id))
  }

  const handleExtractColors = async () => {
    if (!extractSource || extracting) return
    setError(null)
    setExtracting(true)
    try {
      const colors = await extractPrimaryColors(extractSource.src, 5)
      const position = computePalettePlacement(extractSource)
      addItem(createPaletteItem(colors, position))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not extract colors')
    } finally {
      setExtracting(false)
    }
  }

  const handleGenerate = async () => {
    if (!board || loading || !canSubmit) return
    setError(null)
    setLoading(true)

    const contextItems = selectedItems.slice(0, MAX_CONTEXT_IMAGES)
    const placeholderSize = getPlaceholderSize(contextItems, selectedIds)
    const vp = board.viewport
    const fallbackCenter = {
      x: (canvasWidth / 2 - vp.x) / vp.scale,
      y: (canvasHeight / 2 - vp.y) / vp.scale,
    }
    const position = computeGenerationPlacement(contextItems, placeholderSize, fallbackCenter)

    const pendingId = addItem({
      src: '',
      x: position.x,
      y: position.y,
      width: placeholderSize.width,
      height: placeholderSize.height,
      rotation: 0,
      pending: true,
    })

    try {
      const generationContext = buildGenerationContext(contextItems, selectedIds)
      const fullPrompt = composeGenerationPrompt(prompt, generationContext)
      const dataUrl = await generateImageFromPrompt(fullPrompt, generationContext.imageSrcs, {
        aspectRatio: generationContext.aspectRatio,
      })
      const dims = await getImageDimensions(dataUrl)

      const patch: Parameters<typeof updateItem>[1] = {
        src: dataUrl,
        width: dims.width,
        height: dims.height,
        pending: false,
        exportBlocked: dims.exportBlocked,
      }

      if (contextItems.length > 0) {
        const minY = Math.min(...contextItems.map((i) => i.y))
        const maxY = Math.max(...contextItems.map((i) => i.y + i.height))
        patch.y = (minY + maxY) / 2 - dims.height / 2
      }

      updateItem(pendingId, patch)
      pushHistory()
      setPrompt('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    } catch (err) {
      removeItem(pendingId)
      setError(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      void handleGenerate()
    }
    if (e.key === 'Escape') {
      setChatOpen(false)
    }
  }

  if (!mounted) return null

  const actionBtn =
    'flex items-center rounded-xl px-3 py-2 text-neutral-500 transition-colors hover:bg-black/[0.06] hover:text-black dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white'

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-4">
      <div
        className={`pointer-events-auto w-full max-w-[420px] ${exiting ? 'action-bar-exit' : 'action-bar-enter'}`}
        onKeyDown={onKeyDown}
      >
        {showComposer ? (
          <>
            {!configured && (
              <p className="mb-2 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Add your API key in{' '}
                <code className="rounded bg-neutral-100 px-1 dark:bg-neutral-800">
                  src/config/gemini.ts
                </code>
              </p>
            )}

            <div
              className={`w-full flex flex-col gap-3 p-3 shadow-[0_18px_45px_-24px_rgba(15,23,42,0.55)] dark:shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)] ${glassShell}`}
            >
              {selectedItems.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedItems.map((item) => {
                    const previewSrc = getContextPreviewSrc(item)
                    if (!previewSrc) return null
                    return (
                    <div key={item.id} className="group relative shrink-0">
                      <img
                        src={previewSrc}
                        alt={item.colorPalette ? 'Color palette' : ''}
                        className="size-12 rounded-lg border border-black/[0.08] object-cover dark:border-white/[0.08]"
                      />
                      <button
                        type="button"
                        onClick={() => removeFromSelection(item.id)}
                        title="Remove from context"
                        className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-black/[0.08] bg-white text-xs leading-none text-neutral-700 opacity-0 shadow transition-opacity group-hover:opacity-100 dark:border-white/[0.12] dark:bg-neutral-800 dark:text-neutral-200"
                      >
                        ×
                      </button>
                    </div>
                    )
                  })}
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  configured
                    ? 'Describe image to generate...'
                    : 'Set API key first, then describe your image…'
                }
                disabled={loading || !configured}
                rows={1}
                className="min-h-8 w-full resize-none border-0 bg-transparent p-0 text-sm leading-normal text-black outline-none placeholder:text-neutral-500 disabled:opacity-50 dark:text-white dark:placeholder:text-[#666]"
                onInput={(e) => {
                  const el = e.currentTarget
                  el.style.height = 'auto'
                  el.style.height = `${Math.min(el.scrollHeight, 120)}px`
                }}
              />

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-6 shrink-0 items-center rounded-lg border border-black/[0.08] px-2 text-xs text-neutral-500 dark:border-white/[0.08] dark:text-[#666]">
                  {MODEL_LABEL}
                </span>

                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={!canSubmit}
                  title={loading ? 'Generating…' : 'Generate (⌘↵)'}
                  aria-label={loading ? 'Generating' : 'Generate image'}
                  className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-black text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-black"
                >
                  {loading ? (
                    <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <SendIcon />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400">{error}</p>
            )}
          </>
        ) : (
          <>
            {error && (
              <p className="mb-2 text-center text-xs text-red-600 dark:text-red-400">{error}</p>
            )}
            <div className="flex items-center justify-center gap-3">
            <div
              className={`flex items-center gap-1 overflow-visible p-1 shadow-[0_18px_45px_-24px_rgba(15,23,42,0.55)] dark:shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)] ${glassShell}`}
            >
              <CollapsibleActionSlot show={showGridAction}>
                <ActionBarButton
                  label="Grid"
                  title="Align selection to grid"
                  onClick={() => alignSelectedToGrid()}
                  className={actionBtn}
                >
                  <GridIcon />
                </ActionBarButton>
              </CollapsibleActionSlot>
              <CollapsibleActionSlot show={showPaletteAction}>
                <ActionBarButton
                  label="Palette"
                  title="Extract color palette"
                  onClick={() => void handleExtractColors()}
                  disabled={extracting}
                  className={actionBtn}
                >
                  {extracting ? (
                    <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <ColorExtractIcon />
                  )}
                </ActionBarButton>
              </CollapsibleActionSlot>
              <ActionBarButton label="Delete" onClick={() => removeSelected()} className={actionBtn}>
                <TrashIcon />
              </ActionBarButton>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="rounded-2xl bg-black p-1 text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-black"
              title="Generate with AI"
              aria-label="Generate with AI"
            >
              <span className="flex items-center rounded-xl px-3 py-2">
                <GenerateIcon />
              </span>
            </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
