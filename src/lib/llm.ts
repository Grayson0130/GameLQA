import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { ModelConfig } from './types'

export interface ImageInput {
  base64: string
  mimeType: string
}

export async function callVisionLLM(config: ModelConfig, prompt: string, image: ImageInput): Promise<string> {
  const dataUrl = `data:${image.mimeType};base64,${image.base64}`

  if (config.provider === 'anthropic') {
    const client = new Anthropic({ apiKey: config.anthropicApiKey })
    const res = await client.messages.create({
      model: config.anthropicModel,
      max_tokens: 2048,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: image.mimeType as 'image/jpeg' | 'image/png' | 'image/webp', data: image.base64 },
          },
          { type: 'text', text: prompt },
        ],
      }],
    })
    return res.content[0].type === 'text' ? res.content[0].text : ''
  }

  // OpenAI-compatible
  const baseURL = config.provider === 'ollama' ? `${config.ollamaHost}/v1` : config.openaiBaseUrl
  const apiKey  = config.provider === 'ollama' ? 'ollama' : config.openaiApiKey
  const model   = config.provider === 'ollama' ? config.ollamaModel : config.openaiModel

  const client = new OpenAI({ baseURL, apiKey })
  const res = await client.chat.completions.create({
    model,
    messages: [{
      role: 'user',
      content: [
        { type: 'image_url', image_url: { url: dataUrl } },
        { type: 'text', text: prompt },
      ],
    }],
    temperature: 0.1,
  })
  return res.choices[0]?.message?.content ?? ''
}

export function safeParseJSON<T>(raw: string): T | null {
  try {
    return JSON.parse(raw.replace(/```json\s*/g,'').replace(/```\s*/g,'').trim()) as T
  } catch { return null }
}
