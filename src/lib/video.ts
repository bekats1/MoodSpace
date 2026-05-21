export type YouTubeVideo = {
  id: string
  url: string
  embedUrl: string
  thumbnailUrl: string
}

export function parseYouTubeVideo(urlLike: string): YouTubeVideo | null {
  const raw = urlLike.trim()
  if (!raw) return null

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }

  const host = url.hostname.replace(/^www\./, '')
  let id = ''

  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v') ?? ''
    else if (url.pathname.startsWith('/shorts/')) id = url.pathname.split('/')[2] ?? ''
    else if (url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2] ?? ''
  } else if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? ''
  } else {
    return null
  }

  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '')
  if (!cleanId) return null

  return {
    id: cleanId,
    url: raw,
    embedUrl: `https://www.youtube.com/embed/${cleanId}?rel=0`,
    thumbnailUrl: `https://img.youtube.com/vi/${cleanId}/hqdefault.jpg`,
  }
}
