// AI providers: Claude (Anthropic, paid, best design quality) first when a key is set,
// then Google Gemini (free tier), then OpenRouter free models as fallback.
import Anthropic from '@anthropic-ai/sdk'
import type { Settings } from './store.ts'

export type Part = { text: string } | { inline: { mime: string; data: string } }
export type AIResult = { json: unknown; provider: string; model: string }

export class AIError extends Error {
  status: number
  constructor(message: string, status = 500) {
    super(message)
    this.status = status
  }
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'

// Pull the JSON object out of a model reply, even if it is wrapped in ``` fences or extra words.
export const parseJson = (raw: string): unknown => {
  const cleaned = raw.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1))
    throw new AIError('The AI reply was not valid JSON. Please try again.')
  }
}

export const listGeminiModels = async (key: string) => {
  const res = await fetch(`${GEMINI}/models?pageSize=1000`, { headers: { 'x-goog-api-key': key } })
  if (!res.ok) throw new AIError(`Gemini key check failed (HTTP ${res.status}). Check the key in Google AI Studio.`, res.status)
  const data = (await res.json()) as { models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[] }
  return (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), name: m.displayName ?? m.name }))
    .filter((m) => !/(embedding|tts|audio|live|image|imagen|veo|robotics|computer|aqa)/i.test(m.id))
}

// Rank Gemini models: newest stable "flash" first, then "lite"; skip previews and special-purpose models.
const rankGemini = (ids: string[]) => {
  const score = (id: string) => {
    const v = Number(id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0)
    return v * 10 + (/flash/.test(id) ? 5 : 0) - (/lite/.test(id) ? 3 : 0) - (/preview|exp/.test(id) ? 4 : 0)
  }
  return ids
    .filter((id) => /^gemini-\d/.test(id) && /flash/.test(id) && !/(omni|tts|image)/.test(id))
    .sort((a, b) => score(b) - score(a))
}

export const pickDefaultGemini = (ids: string[]): string => rankGemini(ids)[0] ?? 'gemini-flash-latest'

// Newer Gemini models "think" before answering. "low" keeps them fast; older models do not support the setting.
const thinkingFor = (model: string) => (/gemini-([3-9]|\d\d)/.test(model) ? { thinkingConfig: { thinkingLevel: 'low' } } : {})

// Send a tiny real request to each of the top models at the same time and keep the ones that answer quickly.
// Brand-new models are sometimes overloaded on the free tier and never answer, so listing them is not enough.
export const findWorkingGemini = async (key: string, ids: string[]) => {
  const candidates = rankGemini(ids).slice(0, 6)
  const results = await Promise.all(candidates.map(async (model) => {
    const t0 = Date.now()
    try {
      await callGemini(key, model, 'You are a test.', [{ text: 'Reply with JSON {"ok":true}' }], 25_000)
      return { model, ms: Date.now() - t0 }
    } catch {
      return null
    }
  }))
  return results.filter((r): r is { model: string; ms: number } => r !== null)
}

export const listOpenRouterFree = async () => {
  const res = await fetch('https://openrouter.ai/api/v1/models')
  if (!res.ok) throw new AIError(`Could not load OpenRouter models (HTTP ${res.status}).`, res.status)
  const data = (await res.json()) as { data: { id: string; name: string; pricing?: { prompt?: string; completion?: string }; context_length?: number }[] }
  return data.data
    .filter((m) => m.id.endsWith(':free') || (m.pricing?.prompt === '0' && m.pricing?.completion === '0'))
    .map((m) => ({ id: m.id, name: m.name, context: m.context_length ?? 0 }))
    .sort((a, b) => b.context - a.context)
}

const callGemini = async (key: string, model: string, system: string, parts: Part[], timeoutMs = 120_000, thinking = true): Promise<string> => {
  const res = await fetch(`${GEMINI}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{
        role: 'user',
        parts: parts.map((p) => ('text' in p ? { text: p.text } : { inline_data: { mime_type: p.inline.mime, data: p.inline.data } })),
      }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.8, ...(thinking ? thinkingFor(model) : {}) },
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    const msg = body.match(/"message":\s*"([^"]+)/)?.[1] ?? body.slice(0, 300)
    if (res.status === 400 && thinking && /thinking/i.test(msg)) return callGemini(key, model, system, parts, timeoutMs, false)
    throw new AIError(
      res.status === 429 ? `Gemini free limit reached for now (${msg}). Try again later or add an OpenRouter key in Settings.` : `Gemini error (HTTP ${res.status}): ${msg}`,
      res.status,
    )
  }
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] }
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text) throw new AIError(`Gemini returned no text (${data.candidates?.[0]?.finishReason ?? 'unknown reason'}).`)
  return text
}

const callOpenRouter = async (key: string, model: string, system: string, parts: Part[], timeoutMs = 120_000) => {
  const userText = parts.filter((p): p is { text: string } => 'text' in p).map((p) => p.text).join('\n\n')
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'X-Title': 'Brixmint' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      temperature: 0.8,
      messages: [
        { role: 'system', content: `${system}\n\nReply with ONE valid JSON object only. No markdown fences.` },
        { role: 'user', content: userText },
      ],
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new AIError(`OpenRouter error (HTTP ${res.status}): ${body.slice(0, 300)}`, res.status)
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const text = data.choices?.[0]?.message?.content ?? ''
  if (!text) throw new AIError('OpenRouter returned an empty reply.')
  return text
}

// ---------- Claude (Anthropic API) ----------
export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (best quality, about $4 / $20 per million tokens)' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (faster, about half the price)' },
] as const
export const DEFAULT_CLAUDE = 'claude-opus-5-5'
const CLAUDE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])

/** Claude call: one streamed request (long JSON replies), stable system prompt cached, images sent as images. */
export const callClaude = async (key: string, model: string, system: string, parts: Part[], timeoutMs = 240_000): Promise<string> => {
  const client = new Anthropic({ apiKey: key, timeout: timeoutMs, maxRetries: 1 })
  const content: Anthropic.Beta.BetaContentBlockParam[] = []
  for (const part of parts) {
    if ('text' in part) content.push({ type: 'text', text: part.text })
    else if (CLAUDE_IMAGE_TYPES.has(part.inline.mime)) {
      content.push({ type: 'image', source: { type: 'base64', media_type: part.inline.mime as 'image/png', data: part.inline.data } })
    }
  }
  if (!content.length) content.push({ type: 'text', text: '-' })
  try {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 32_000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high' },
      // The system prompt (rules + skills) is the same for every request of a step: cache it.
      system: [{ type: 'text', text: `${system}\n\nReply with the JSON object only, no other text.`, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content }],
    })
    const msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw new AIError('Claude declined this request. Try rewording the brief or notes.', 422)
    const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    if (!text.trim()) throw new AIError(`Claude returned no text (${msg.stop_reason ?? 'unknown reason'}).`)
    if (msg.stop_reason === 'max_tokens') throw new AIError('Claude ran out of room for the reply. Try again with shorter notes.')
    return text
  } catch (err) {
    if (err instanceof AIError) throw err
    if (err instanceof Anthropic.AuthenticationError) throw new AIError('Claude key was not accepted. Check it at platform.claude.com.', 401)
    if (err instanceof Anthropic.PermissionDeniedError) throw new AIError('This Claude key may not use that model.', 403)
    if (err instanceof Anthropic.RateLimitError) throw new AIError('Claude limit reached for now. Try again in a minute.', 429)
    if (err instanceof Anthropic.BadRequestError) throw new AIError(`Claude rejected the request: ${err.message}`, 400)
    if (err instanceof Anthropic.APIError) throw new AIError(`Claude error${err.status ? ` (HTTP ${err.status})` : ''}: ${err.message}`, err.status ?? 502)
    throw err
  }
}

/** Cheap key check for Settings: a tiny request on the chosen model. */
export const testClaude = async (key: string, model: string) => {
  const t = Date.now()
  const text = await callClaude(key, model, 'You are a test.', [{ text: 'Reply with JSON {"ok":true}' }], 60_000)
  parseJson(text)
  return Date.now() - t
}

// Known-good fallbacks, tried after the chosen model when it is slow, overloaded or over its daily limit.
const GEMINI_FALLBACKS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest']
const OPENROUTER_ID = /^[a-z0-9._-]+\/[a-z0-9._:-]+$/i

const shortError = (e: unknown) => {
  const m = (e as Error).message
  return /aborted due to timeout|TimeoutError/i.test(m) ? 'no answer in time (model busy)' : m
}

export const callAI = async (settings: Settings, system: string, parts: Part[]): Promise<AIResult> => {
  const errors: string[] = []
  if (settings.claudeKey) {
    const model = CLAUDE_MODELS.some((m) => m.id === settings.claudeModel) ? settings.claudeModel : DEFAULT_CLAUDE
    try {
      return { json: parseJson(await callClaude(settings.claudeKey, model, system, parts)), provider: 'Claude', model }
    } catch (err) {
      errors.push(`Claude ${model}: ${shortError(err)}`)
    }
  }
  if (settings.geminiKey) {
    const models = [...new Set([settings.geminiModel, ...GEMINI_FALLBACKS].filter(Boolean))].slice(0, 3)
    for (const [i, model] of models.entries()) {
      try {
        // The first model gets more time; fallbacks are tried quicker so the total wait stays reasonable.
        const text = await callGemini(settings.geminiKey, model, system, parts, i === 0 ? 100_000 : 80_000)
        return { json: parseJson(text), provider: 'Gemini', model }
      } catch (err) {
        errors.push(`Gemini ${model}: ${shortError(err)}`)
        if ((err as AIError).status === 400 || (err as AIError).status === 403) break // bad key or bad request: other models will fail too
      }
    }
  }
  if (settings.openrouterKey) {
    let models = OPENROUTER_ID.test(settings.openrouterModel ?? '') ? [settings.openrouterModel] : []
    if (!models.length) {
      try {
        models = (await listOpenRouterFree()).filter((m) => m.context >= 32_000).slice(0, 2).map((m) => m.id)
      } catch (err) {
        errors.push(shortError(err))
      }
    }
    for (const model of models) {
      try {
        return { json: parseJson(await callOpenRouter(settings.openrouterKey, model, system, parts, 90_000)), provider: 'OpenRouter', model }
      } catch (err) {
        errors.push(`OpenRouter ${model}: ${shortError(err)}`)
      }
    }
  }
  if (!errors.length) throw new AIError('No AI key yet. Open Settings and add a Claude key (best) or your free Gemini key (or use Demo content).', 400)
  throw new AIError(errors.join(' | '), 502)
}
