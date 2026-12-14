// Free images for sections: stock photos (Pexels / Pixabay / Openverse) or AI images (Pollinations).
// Every image is downloaded into the project's files, so it is exported with the site like an upload.
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

export type ImageKeys = { pexelsKey?: string; pixabayKey?: string; pollinationsKey?: string }
export type FoundImage = { url: string; credit: string; source: string }
export type SavedImage = { name: string; mime: string; size: number; credit: string; source: string }

const UA = { 'User-Agent': 'Brixmint/1.0 (local design tool)' }
const getJson = async (url: string, headers: Record<string, string> = {}) => {
  const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<any>
}

const pexels = async (q: string, key: string, n: number, portrait: boolean): Promise<FoundImage[]> => {
  const j = await getJson(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${n}&orientation=${portrait ? 'portrait' : 'landscape'}`, { Authorization: key })
  return (j.photos ?? []).map((p: any) => ({ url: p.src?.large2x ?? p.src?.large, credit: `Photo by ${p.photographer} on Pexels`, source: 'Pexels' }))
}
const pixabay = async (q: string, key: string, n: number, portrait: boolean): Promise<FoundImage[]> => {
  const j = await getJson(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&image_type=photo&orientation=${portrait ? 'vertical' : 'horizontal'}&per_page=${Math.max(3, n)}&safesearch=true&order=popular`)
  return (j.hits ?? []).map((h: any) => ({ url: h.largeImageURL, credit: `Image by ${h.user} on Pixabay`, source: 'Pixabay' }))
}
// No key needed. Public-domain (CC0) only, so no credit line is legally required on the client's site.
// Openverse ranks loosely, so keep only results whose title/tags mention a real subject word of the search.
const GENERIC = new Set(['friendly', 'modern', 'happy', 'smiling', 'bright', 'professional', 'beautiful', 'team', 'together', 'people', 'person',
  'with', 'and', 'the', 'for', 'showing', 'healthy', 'welcoming', 'interior', 'office', 'background', 'photo', 'image', 'close', 'view', 'young', 'great'])
const subjectWords = (q: string) => q.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !GENERIC.has(w))
const relevant = (r: any, words: string[]) => {
  if (!words.length) return false
  const hay = `${r.title ?? ''} ${(r.tags ?? []).map((t: any) => t.name).join(' ')}`.toLowerCase()
  return words.some((w) => hay.includes(w.replace(/s$/, '')))
}
const openverse = async (q: string, n: number): Promise<FoundImage[]> => {
  const j = await getJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=cc0,pdm&page_size=20&mature=false`)
  const words = subjectWords(q)
  return (j.results ?? []).filter((r: any) => (r.width ?? 0) >= 1000 && relevant(r, words)).slice(0, Math.max(3, n)).map((r: any) => ({ url: r.url, credit: `${r.title} (${r.license.toUpperCase()}, ${r.source})`, source: 'Openverse' }))
}

// Best free source first. Falls back to the next source when one fails or finds nothing.
export const searchStock = async (query: string, keys: ImageKeys, n = 3, portrait = false): Promise<FoundImage[]> => {
  const tries: (() => Promise<FoundImage[]>)[] = []
  if (keys.pexelsKey) tries.push(() => pexels(query, keys.pexelsKey!, n, portrait))
  if (keys.pixabayKey) tries.push(() => pixabay(query, keys.pixabayKey!, n, portrait))
  tries.push(() => openverse(query, n))
  for (const t of tries) {
    try {
      const r = (await t()).filter((x) => x.url)
      if (r.length) return r
    } catch { /* try the next source */ }
  }
  return []
}

// AI image from a text prompt (Pollinations, free key from enter.pollinations.ai).
export const aiImageUrl = (prompt: string, w = 1600, h = 1000, seed = Math.floor(Math.random() * 99999)) =>
  `https://gen.pollinations.ai/image/${encodeURIComponent(prompt.slice(0, 900))}?width=${w}&height=${h}&seed=${seed}`

export const download = async (url: string, dir: string, base: string, headers: Record<string, string> = {}, timeoutMs = 45_000): Promise<{ name: string; mime: string; size: number }> => {
  const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`)
  const mime = (res.headers.get('content-type') ?? 'image/jpeg').split(';')[0]!.trim()
  if (!mime.startsWith('image/')) throw new Error('Not an image')
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 2000) throw new Error('Image too small')
  const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg'
  const name = `${Date.now().toString(36)}-${base.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'image'}${ext}`
  await writeFile(path.join(dir, name), buf)
  return { name, mime, size: buf.length }
}

export const fetchSectionImage = async (
  query: string, keys: ImageKeys, dir: string, mode: 'stock' | 'ai', portrait = false, skip = 0,
): Promise<SavedImage | null> => {
  if (mode === 'ai' && keys.pollinationsKey) {
    const prompt = `${query}, professional website photo, natural light, high detail, no text, no watermark`
    const [w, h] = portrait ? [1000, 1300] : [1600, 1000]
    try {
      const f = await download(aiImageUrl(prompt, w, h), dir, `ai-${query}`, { Authorization: `Bearer ${keys.pollinationsKey}` }, 90_000)
      return { ...f, credit: 'AI image (Pollinations)', source: 'AI' }
    } catch { /* fall back to stock */ }
  }
  let found = await searchStock(query, keys, skip + 3, portrait)
  // Specific searches often find nothing: retry with the main words only.
  const words = query.split(/\s+/).filter((w) => w.length > 2)
  for (const q of [words.slice(0, 3).join(' '), words.slice(0, 2).join(' '), words[0] ?? '']) {
    if (found.length > skip || !q || q === query) continue
    found = await searchStock(q, keys, skip + 3, portrait)
  }
  for (const img of found.slice(skip)) {
    try {
      const f = await download(img.url, dir, query)
      return { ...f, credit: img.credit, source: img.source }
    } catch { /* next result */ }
  }
  return null
}

/** A free stock video (Pexels) for a hero background: a landscape HD .mp4 link that plays anywhere (preview, Elementor, plugin). */
export const searchStockVideo = async (query: string, pexelsKey: string): Promise<{ url: string; credit: string } | null> => {
  const j = await getJson(`https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=landscape&size=medium&per_page=6`, { Authorization: pexelsKey })
  for (const v of j.videos ?? []) {
    if ((v.duration ?? 0) < 6) continue
    const files = (v.video_files ?? []).filter((f: any) => f.file_type === 'video/mp4' && f.width >= 1280 && f.width <= 2048 && /^https:/.test(f.link))
    files.sort((a: any, b: any) => Math.abs(a.width - 1920) - Math.abs(b.width - 1920))
    if (files[0]) return { url: files[0].link, credit: `Video by ${v.user?.name ?? 'Pexels creator'} on Pexels` }
  }
  return null
}
