export type ProviderType = 'ollama' | 'openai' | 'anthropic'

export interface ModelConfig {
  provider: ProviderType
  ollamaHost: string
  ollamaModel: string
  openaiBaseUrl: string
  openaiApiKey: string
  openaiModel: string
  anthropicApiKey: string
  anthropicModel: string
}

export const DEFAULT_CONFIG: ModelConfig = {
  provider: 'ollama',
  ollamaHost: 'http://localhost:11434',
  ollamaModel: 'llava:13b',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiApiKey: '',
  openaiModel: 'gpt-4o',
  anthropicApiKey: '',
  anthropicModel: 'claude-3-5-sonnet-20241022',
}

export const PROVIDER_PRESETS: Record<string, { label: string; baseUrl: string; placeholder: string }> = {
  openai:    { label: 'OpenAI',    baseUrl: 'https://api.openai.com/v1',                         placeholder: 'gpt-4o' },
  dashscope: { label: 'DashScope', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', placeholder: 'qwen-vl-max' },
}

export type Severity = 'critical' | 'major' | 'minor'

export interface LQAIssue {
  id: number
  severity: Severity
  category: string
  description: string
  sourceText?: string
  suggestion?: string
}

export interface FrameResult {
  frameIndex: number
  frameName: string
  timestamp?: string   // for video frames
  issues: LQAIssue[]
  summary: string
}

export interface LQAReport {
  totalFrames: number
  critical: number
  major: number
  minor: number
  passCount: number  // frames with 0 issues
  results: FrameResult[]
}

export const SEV_META: Record<Severity, { label: string; color: string; bg: string }> = {
  critical: { label: 'Critical', color: '#c0392b', bg: '#fdf2f1' },
  major:    { label: 'Major',    color: '#b45309', bg: '#fef7ec' },
  minor:    { label: 'Minor',    color: '#5b9fd4', bg: '#eef5fb' },
}

export const LQA_CATEGORIES = [
  'Untranslated', 'Truncation', 'Overflow', 'Encoding/Font',
  'Terminology', 'Fluency', 'Placeholder', 'Reference Mismatch', 'Other'
]

export function buildLQAPrompt(referenceStrings?: Record<string, string>): string {
  const refSection = referenceStrings && Object.keys(referenceStrings).length > 0
    ? `\nReference strings (source → expected translation):\n${Object.entries(referenceStrings).slice(0, 50).map(([k,v]) => `  "${k}" → "${v}"`).join('\n')}\n`
    : ''

  return `You are a senior game localization LQA specialist. Analyze this screenshot for localization issues.${refSection}

Check for ALL of the following:
1. Untranslated text (source language still visible)
2. Text truncation or overflow outside UI bounds
3. Encoding/font rendering problems (garbled or missing characters)
4. Terminology inconsistencies vs. game glossary
5. Grammar, fluency, or register errors in translated text
6. Visible placeholder text, variables, or developer strings
7. Reference string mismatches (if reference data provided)

Respond ONLY in valid JSON, no markdown fences, no extra text:
{
  "issues": [
    {
      "severity": "critical|major|minor",
      "category": "Untranslated|Truncation|Overflow|Encoding/Font|Terminology|Fluency|Placeholder|Reference Mismatch|Other",
      "description": "<clear description of the issue>",
      "sourceText": "<exact text as seen on screen>",
      "suggestion": "<how to fix>"
    }
  ],
  "summary": "<one sentence overall LQA assessment>"
}`
}
