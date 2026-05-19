import { GoogleGenAI, Modality } from '@google/genai'
import { GEMINI_API_KEY, GEMINI_IMAGE_MODEL } from '../config/gemini'
import type { GeminiAspectRatio } from './aspectRatio'

const MAX_CONTEXT_IMAGES = 3

async function srcToInlineData(src: string): Promise<{ mimeType: string; data: string }> {
  if (src.startsWith('data:')) {
    const match = src.match(/^data:([^;]+);base64,(.+)$/)
    if (!match) throw new Error('Invalid data URL')
    return { mimeType: match[1], data: match[2] }
  }

  const res = await fetch(src)
  if (!res.ok) throw new Error('Failed to load image for context')
  const blob = await res.blob()
  const mimeType = blob.type || 'image/png'
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return { mimeType, data: btoa(binary) }
}

export function isGeminiConfigured(): boolean {
  return GEMINI_API_KEY.trim().length > 0
}

export type GenerateImageOptions = {
  aspectRatio?: GeminiAspectRatio
}

export async function generateImageFromPrompt(
  prompt: string,
  contextImageSrcs: string[],
  options: GenerateImageOptions = {},
): Promise<string> {
  const apiKey = GEMINI_API_KEY.trim()
  if (!apiKey) {
    throw new Error('Add your API key in src/config/gemini.ts')
  }

  const trimmedPrompt = prompt.trim()
  if (!trimmedPrompt) {
    throw new Error('Enter a prompt to generate an image')
  }

  const ai = new GoogleGenAI({ apiKey })
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = []

  const context = contextImageSrcs.slice(0, MAX_CONTEXT_IMAGES)
  for (const src of context) {
    const inline = await srcToInlineData(src)
    parts.push({ inlineData: inline })
  }

  if (context.length > 0) {
    parts.push({
      text: `Use the ${context.length} reference image(s) above as visual context. ${trimmedPrompt}`,
    })
  } else {
    parts.push({ text: trimmedPrompt })
  }

  const response = await ai.models.generateContent({
    model: GEMINI_IMAGE_MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: [Modality.IMAGE],
      imageConfig: {
        aspectRatio: options.aspectRatio ?? '1:1',
      },
    },
  })

  const responseParts = response.candidates?.[0]?.content?.parts ?? []
  for (const part of responseParts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png'
      return `data:${mime};base64,${part.inlineData.data}`
    }
  }

  const text = response.text?.trim()
  if (text) {
    throw new Error(text)
  }

  throw new Error('No image was returned. Try a different prompt.')
}

export { MAX_CONTEXT_IMAGES }
