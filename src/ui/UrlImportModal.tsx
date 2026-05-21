import { useState } from 'react'
import { loadUrlImage } from '../lib/image'

type Props = {
  open: boolean
  onClose: () => void
  onImport: (src: string, exportBlocked: boolean, isGif: boolean) => void
}

export function UrlImportModal({ open, onClose, onImport }: Props) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await loadUrlImage(url)
      onImport(result.src, result.exportBlocked, result.isGif)
      setUrl('')
      onClose()
    } catch {
      setError('Could not load that image URL. Check the link and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 text-black shadow-2xl dark:border-neutral-700 dark:bg-neutral-900 dark:text-white">
        <h2 className="text-lg font-semibold">Import image from URL</h2>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Paste a direct link to an image file (jpg, png, webp, gif).
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/image.jpg"
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black outline-none focus:border-black dark:border-neutral-600 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
            autoFocus
          />
          {error && <p className="text-sm font-medium">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !url.trim()}
              className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
            >
              {loading ? 'Loading…' : 'Import'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
