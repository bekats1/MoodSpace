export type ImageItem = {
  id: string
  src: string
  isGif?: boolean
  isVideo?: boolean
  videoUrl?: string
  videoEmbedUrl?: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  z: number
  exportBlocked?: boolean
  pending?: boolean
  /** When set, renders a vertical color swatch node instead of an image. */
  colorPalette?: string[]
}

export type Viewport = {
  x: number
  y: number
  scale: number
}

export type Board = {
  id: string
  name: string
  items: ImageItem[]
  viewport: Viewport
  updatedAt: number
}

export type PersistedState = {
  boards: Board[]
  activeBoardId: string | null
}
