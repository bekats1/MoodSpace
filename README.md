# Moodspace

A local-first moodboard web app. Arrange images freely on an infinite canvas — no account, no server. Everything saves in your browser.

## Features

- Infinite canvas with pan (Space + drag) and zoom (scroll wheel)
- Add images via drag-and-drop, file picker, image URL, or clipboard paste
- Move, resize, and rotate images with transform handles
- Multi-select (Shift+click, marquee drag)
- Layer ordering controls
- Multiple boards with rename, duplicate, and delete
- Undo / redo
- Export board as PNG
- Auto-save to IndexedDB
- AI image generation (Gemini Nano Banana Pro) with canvas-selected images as context

## Gemini image generation

1. Get an API key from [Google AI Studio](https://aistudio.google.com/apikey)
2. Paste it in [`src/config/gemini.ts`](src/config/gemini.ts):

```ts
export const GEMINI_API_KEY = 'your-key-here'
```

3. On the canvas, optionally select up to 3 reference images, type a prompt in the bar at the bottom, and click **Generate** (or ⌘↵)

Uses the `gemini-3-pro-image-preview` model (Nano Banana Pro).

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Build

```bash
npm run build
npm run preview
```

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| Space + drag | Pan canvas |
| Scroll | Zoom |
| Delete / Backspace | Remove selected |
| ⌘Z / Ctrl+Z | Undo |
| ⌘⇧Z / Ctrl+Y | Redo |
| Arrow keys | Nudge selection |
| `[` / `]` | Send backward / bring forward |
| ⌘V / Ctrl+V | Paste image from clipboard |
| ⌘↵ / Ctrl+↵ | Generate image from prompt bar |
