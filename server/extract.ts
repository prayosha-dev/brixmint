// Reads text out of uploaded documents and the client's current website.
import { readFile } from 'node:fs/promises'
import mammoth from 'mammoth'
import { extractText, getDocumentProxy } from 'unpdf'
import type { FileKind } from './store.ts'

const MAX_TEXT = 30_000

export const kindFor = (mime: string, original: string): FileKind => {
  const lower = original.toLowerCase()
  if (mime.startsWith('image/')) return /logo/.test(lower) ? 'logo' : 'image'
  if (/\.(pdf|docx|txt|md|csv)$/.test(lower)) return 'doc'
  return 'other'
}

export const extractFileText = async (filePath: string, original: string): Promise<string | undefined> => {
  const lower = original.toLowerCase()
  try {
    if (lower.endsWith('.pdf')) {
      const pdf = await getDocumentProxy(new Uint8Array(await readFile(filePath)))
      const { text } = await extractText(pdf, { mergePages: true })
      return String(text).slice(0, MAX_TEXT)
    }
    if (lower.endsWith('.docx')) {
      const { value } = await mammoth.extractRawText({ path: filePath })
      return value.slice(0, MAX_TEXT)
    }
    if (/\.(txt|md|csv)$/.test(lower)) return (await readFile(filePath, 'utf8')).slice(0, MAX_TEXT)
  } catch (err) {
    return `[Could not read this file: ${(err as Error).message}]`
  }
  return undefined
}

// Fetch the visible text of a web page (e.g. the client's current site) to reuse real facts.
export const fetchPageText = async (url: string): Promise<string> => {
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Brixmint/0.1' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? ''
  const metaDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i)?.[1] ?? ''
  const body = html
    .replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/div|\/section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;/g, "'").replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
  return `TITLE: ${title}\nMETA DESCRIPTION: ${metaDesc}\n\n${body}`.slice(0, MAX_TEXT)
}

// ---------- Reference sites: measure their look (fonts, colours, surfaces) ----------
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' }
const getText = async (url: string, max = 800_000) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: UA, redirect: 'follow' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.text()).slice(0, max)
}
const top = (m: Map<string, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
const bump = (m: Map<string, number>, k: string, by = 1) => m.set(k, (m.get(k) ?? 0) + by)
const GENERIC = /^(inherit|initial|unset|sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|ui-sans-serif|ui-serif|ui-monospace|segoe ui|roboto|helvetica|helvetica neue|arial|apple color emoji|segoe ui emoji|segoe ui symbol|noto color emoji|var\(.*)$/i

const hexOf = (c: string): string | undefined => {
  let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (m) {
    const h = m[1]!.length === 3 ? m[1]!.split('').map((x) => x + x).join('') : m[1]!
    return `#${h.toUpperCase()}`
  }
  m = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i)
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) < (m[4].endsWith('%') ? 50 : 0.5)) return undefined // mostly transparent tints
    return `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase()}`
  }
  return undefined
}

/** Fetches a reference site and its stylesheets and summarises the visual system in plain text for the AI. */
export const fetchStyleSignals = async (url: string): Promise<string> => {
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  const html = await getText(url)
  const base = new URL(url)
  const sheets = [...html.matchAll(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi)]
    .map((m) => m[0].match(/href=["']([^"']+)["']/i)?.[1])
    .filter((h): h is string => Boolean(h))
    .map((h) => new URL(h.replace(/&amp;/g, '&'), base).toString())
  const googleFamilies = new Set<string>()
  for (const s of [...sheets, ...[...html.matchAll(/@import\s+url\(["']?([^"')]+)/gi)].map((m) => m[1]!)]) {
    if (!/fonts\.googleapis\.com/.test(s)) continue
    for (const f of s.matchAll(/family=([^&:]+)/g)) googleFamilies.add(decodeURIComponent(f[1]!).replace(/\+/g, ' '))
  }
  let css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n')
  css += '\n' + [...html.matchAll(/style=["']([^"']+)["']/gi)].map((m) => `x{${m[1]}}`).join('\n')
  const external = sheets.filter((s) => !/fonts\.googleapis\.com/.test(s)).slice(0, 5)
  const loaded = await Promise.allSettled(external.map((s) => getText(s, 600_000)))
  for (const l of loaded) if (l.status === 'fulfilled') css += '\n' + l.value

  const fonts = new Map<string, number>()
  for (const m of css.matchAll(/font-family\s*:\s*([^;}]+)/gi)) {
    const first = m[1]!.split(',')[0]!.trim().replace(/^["']|["']$/g, '').replace(/!important/, '').trim()
    if (first && !GENERIC.test(first)) bump(fonts, first)
  }
  for (const m of css.matchAll(/@font-face\s*{[^}]*font-family\s*:\s*["']?([^;"'}]+)/gi)) bump(fonts, m[1]!.trim(), 3)
  for (const g of googleFamilies) bump(fonts, g, 5)

  const colors = new Map<string, number>()
  for (const m of css.matchAll(/(#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]+\))/gi)) {
    const h = hexOf(m[1]!)
    if (h) bump(colors, h)
  }
  const bgColors = new Map<string, number>()
  for (const m of css.matchAll(/(?:background(?:-color)?)\s*:\s*(#[0-9a-f]{3,6}\b|rgba?\([^)]+\))/gi)) {
    const h = hexOf(m[1]!)
    if (h) bump(bgColors, h)
  }
  const radii = new Map<string, number>()
  for (const m of css.matchAll(/border-radius\s*:\s*([\d.]+(?:px|rem))/gi)) bump(radii, m[1]!)
  const count = (re: RegExp) => (css.match(re) ?? []).length
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim().replace(/&amp;/g, '&').slice(0, 100)
  const traits = [
    count(/backdrop-filter\s*:\s*blur/gi) ? `glass surfaces (backdrop blur used ${count(/backdrop-filter\s*:\s*blur/gi)}x)` : '',
    /<video[\s>]/i.test(html) ? 'video in the page (likely a video hero/background)' : '',
    count(/linear-gradient|radial-gradient/gi) > 5 ? 'gradients used often' : '',
    count(/text-transform\s*:\s*uppercase/gi) > 8 ? 'many uppercase labels' : '',
    count(/letter-spacing\s*:\s*-/gi) > 3 ? 'tight negative letter-spacing on headings' : '',
    count(/mix-blend-mode/gi) ? 'blend modes' : '',
    /<canvas[\s>]/i.test(html) || /three(\.min)?\.js|webgl/i.test(html) ? 'WebGL / canvas effects' : '',
    /gsap|ScrollTrigger/i.test(html) ? 'GSAP scroll animation' : '',
    /framer/i.test(html) ? 'built with Framer (motion-heavy)' : '',
  ].filter(Boolean)
  return [
    `REFERENCE SITE ${url}${title ? ` ("${title}")` : ''}`,
    `Fonts (most used first): ${top(fonts, 5).map(([f]) => f).join(', ') || 'not found'}`,
    `Colours (most used first): ${top(colors, 10).map(([c]) => c).join(', ') || 'not found'}`,
    `Background colours: ${top(bgColors, 5).map(([c]) => c).join(', ') || 'not found'}`,
    `Common corner radius: ${top(radii, 3).map(([r]) => r).join(', ') || 'not found'}`,
    `Traits: ${traits.join('; ') || 'plain'}`,
    h1 ? `Hero headline style example (do not copy): "${h1}"` : '',
  ].filter(Boolean).join('\n')
}

export const referenceUrls = (text: string) =>
  [...new Set((text.match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,;)]*)?/gi) ?? []).map((u) => u.replace(/[.,;:!?]+$/, '')))].slice(0, 3)
