import { NextRequest, NextResponse } from 'next/server'
import { ModelConfig, LQAIssue, FrameResult, buildLQAPrompt } from '@/lib/types'
import { callVisionLLM, safeParseJSON } from '@/lib/llm'

export const runtime = 'nodejs'
export const maxDuration = 180

interface AnalyzeRequest {
  frames: { index: number; name: string; base64: string; mimeType: string; timestamp?: string }[]
  referenceStrings?: Record<string, string>
  modelConfig: ModelConfig
}

export async function POST(req: NextRequest) {
  const { frames, referenceStrings, modelConfig }: AnalyzeRequest = await req.json()
  if (!frames?.length) return NextResponse.json({ error: 'No frames provided' }, { status: 400 })

  const prompt = buildLQAPrompt(referenceStrings)
  const results: FrameResult[] = []

  for (const frame of frames) {
    try {
      const raw = await callVisionLLM(modelConfig, prompt, { base64: frame.base64, mimeType: frame.mimeType })
      const parsed = safeParseJSON<{ issues: Omit<LQAIssue,'id'>[]; summary: string }>(raw)

      if (!parsed) throw new Error('Invalid response')

      results.push({
        frameIndex: frame.index,
        frameName: frame.name,
        timestamp: frame.timestamp,
        issues: (parsed.issues || []).map((iss, i) => ({ id: i+1, ...iss, severity: iss.severity || 'minor' })),
        summary: parsed.summary || '',
      })
    } catch {
      results.push({
        frameIndex: frame.index, frameName: frame.name, timestamp: frame.timestamp,
        issues: [{ id:1, severity:'critical', category:'Other', description:'Analysis failed — check model config and ensure it supports vision' }],
        summary: 'Analysis failed',
      })
    }
  }

  return NextResponse.json({ results })
}
