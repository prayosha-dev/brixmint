// Brixmint local server. Runs only on this PC (127.0.0.1).
import express, { type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { strToU8, zipSync } from 'fflate'
import {
  type DesignSpec, type ImageRef, type InnerPage, type Section, allSections, applyDirection, normalizeDirection, normalizePage, normalizeSpec,
  pageSlug, pageView, withPage,
  limitLabels,
} from '../shared/spec.ts'
import { type BusinessInfo, basicPage, navWithPages, privacyPage, termsPage } from '../shared/pages.ts'
import { renderHtml } from '../shared/render.ts'
import { toElementor } from '../shared/elementor.ts'
import { type Brief, demoBrief, demoContent, demoDirections } from '../shared/demo.ts'
import {
  ROOT, SECRET_KEYS, type Project, type Settings, createProject, deleteProject, filesDir, getProject, getSettings,
  listProjects, pushHistory, saveProject, saveSettings,
} from './store.ts'
import { extractFileText, fetchPageText, fetchStyleSignals, kindFor, referenceUrls } from './extract.ts'
import { AIError, CLAUDE_MODELS, DEFAULT_CLAUDE, type Part, callAI, findWorkingGemini, listGeminiModels, listOpenRouterFree, pickDefaultGemini, testClaude } from './ai.ts'
import { ANALYZE_SYSTEM, DIRECTIONS_SYSTEM, EDIT_SYSTEM, PAGES_SYSTEM, SKILL_STEPS, type SkillStepName, guessSkillSteps, skillSentChars, withSkills } from './prompts.ts'
import { fetchSectionImage, searchStockVideo } from './images.ts'
import { buildKitPackage } from './kit.ts'
import { type AcfMode, acfGroups, bindAcf } from '../shared/acf.ts'

const PORT = 5178
const app = express()
app.use(express.json({ limit: '25mb' }))

const p = (req: Request) => String(req.params.id)
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site'

// ---------- settings ----------
const mask = (k: string) => (k ? `${k.slice(0, 4)}…${k.slice(-4)}` : '')
const publicSettings = (s: Settings) => ({
  ...s,
  ...Object.fromEntries(SECRET_KEYS.map((k) => [k, mask(s[k])])),
  hasClaude: Boolean(s.claudeKey), hasGemini: Boolean(s.geminiKey), hasOpenRouter: Boolean(s.openrouterKey),
  hasPexels: Boolean(s.pexelsKey), hasPixabay: Boolean(s.pixabayKey), hasPollinations: Boolean(s.pollinationsKey),
  skills: s.skills.map((k) => ({ ...k, sentChars: skillSentChars(k.content) })),
})

app.get('/api/settings', async (_req, res) => res.json(publicSettings(await getSettings())))
app.put('/api/settings', async (req, res) => {
  const cur = await getSettings()
  const body = req.body as Partial<Settings>
  const next: Settings = { ...cur }
  for (const k of ['claudeModel', 'geminiModel', 'openrouterModel', 'imageBaseUrl', 'reviewTemplate'] as const) {
    if (typeof body[k] === 'string') next[k] = body[k]!.trim()
  }
  if (body.imageMode === 'stock' || body.imageMode === 'ai' || body.imageMode === 'off') next.imageMode = body.imageMode
  // Keys: only replace when a new full key is typed (masked values are ignored).
  for (const k of SECRET_KEYS) {
    const v = body[k]
    if (typeof v === 'string' && !v.includes('…')) next[k] = v.trim()
  }
  // The Gemini model is chosen by Save & test (a real speed test), never guessed here.
  await saveSettings(next)
  res.json(publicSettings(next))
})
app.get('/api/models/gemini', async (_req, res) => {
  const s = await getSettings()
  if (!s.geminiKey) throw new AIError('Add your Gemini key first.', 400)
  const all = await listGeminiModels(s.geminiKey)
  // Test the top models for real: only offer the ones that answer quickly right now.
  const working = await findWorkingGemini(s.geminiKey, all.map((m) => m.id))
  const ok = new Set(working.map((w) => w.model))
  const models = all.filter((m) => ok.has(m.id)).map((m) => ({ ...m, ms: working.find((w) => w.model === m.id)!.ms }))
  const recommended = pickDefaultGemini(models.map((m) => m.id))
  if (!models.length) throw new AIError('The key works, but no Gemini model answered within 25 seconds. Google may be busy: try Save & test again in a few minutes.', 503)
  res.json({ models, recommended })
})
app.post('/api/models/claude/test', async (_req, res) => {
  const s = await getSettings()
  if (!s.claudeKey) throw new AIError('Add your Claude key first.', 400)
  const model = CLAUDE_MODELS.some((m) => m.id === s.claudeModel) ? s.claudeModel : DEFAULT_CLAUDE
  res.json({ ok: true, model, ms: await testClaude(s.claudeKey, model) })
})
app.get('/api/models/openrouter', async (_req, res) => res.json({ models: await listOpenRouterFree() }))

// ---------- skills (extra guidance the team adds to every AI step) ----------
// A GitHub page link is turned into its raw file; a GitHub folder/repo link loads its SKILL.md or README.md.
const rawGithub = (url: string): string[] => {
  const blob = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/)
  if (blob) return [`https://raw.githubusercontent.com/${blob[1]}/${blob[2]}/${blob[3]}`]
  const tree = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/#?]+)(?:\/tree\/([^/]+)\/?(.*))?\/?$/)
  if (tree) {
    const [, o, r, branch, dir] = tree
    const base = (b: string) => `https://raw.githubusercontent.com/${o}/${r}/${b}/${dir ? `${dir.replace(/\/$/, '')}/` : ''}`
    return (branch ? [branch] : ['main', 'master']).flatMap((b) => [`${base(b)}SKILL.md`, `${base(b)}README.md`])
  }
  return [url]
}
/** Reads a skill's text from its link (GitHub page, folder or raw file) or from the app's own skills folder ("local:<file>"). */
const fetchSkillText = async (source: string): Promise<string> => {
  if (source.startsWith('local:')) {
    const file = path.join(ROOT, 'skills', path.basename(source.slice(6)))
    return (await readFile(file, 'utf8')).slice(0, 40_000)
  }
  let last = ''
  for (const u of rawGithub(source)) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'Brixmint/1.0' } })
      if (!r.ok) { last = `HTTP ${r.status}`; continue }
      const type = r.headers.get('content-type') ?? ''
      if (!/text|markdown|json|octet/.test(type)) { last = 'not a text file'; continue }
      const text = (await r.text()).slice(0, 40_000)
      if (/<html|<!doctype/i.test(text.slice(0, 500))) { last = 'a web page, not a skill file'; continue }
      return text
    } catch (err) { last = (err as Error).message }
  }
  throw new Error(last || 'could not read')
}

/** Re-reads every installed skill from its link and keeps the newest text. Skills that were pasted by hand stay as they are. */
const updateSkills = async () => {
  const s = await getSettings()
  const result = { updated: [] as string[], unchanged: 0, failed: [] as string[] }
  for (const k of s.skills) {
    if (!/^(https:\/\/|local:)/.test(k.source)) continue
    try {
      const text = (await fetchSkillText(k.source)).trim()
      if (text && text !== k.content.trim()) {
        k.content = text
        k.updatedAt = new Date().toISOString()
        result.updated.push(k.name)
      } else result.unchanged++
    } catch {
      result.failed.push(k.name)
    }
  }
  s.skillsCheckedAt = new Date().toISOString()
  await saveSettings(s)
  return { ...result, settings: publicSettings(s) }
}
app.post('/api/skills/update', async (_req, res) => res.json(await updateSkills()))

app.post('/api/skills', async (req, res) => {
  const s = await getSettings()
  const url = String(req.body?.url ?? '').trim()
  let content = String(req.body?.text ?? '').trim()
  let name = String(req.body?.name ?? '').trim()
  if (url) {
    if (!/^https:\/\//.test(url)) throw new AIError('Use an https:// link (GitHub page, raw file or any text page).', 400)
    content = await fetchSkillText(url).catch(() => '')
    if (!content) throw new AIError('Could not read that link. Paste the skill text instead.', 400)
    if (!name) name = content.match(/^name:\s*(.+)$/m)?.[1]?.trim() || content.match(/^#\s+(.+)$/m)?.[1]?.trim() || url.split('/').filter(Boolean).slice(-2).join('/')
  }
  if (!content) throw new AIError('Add a link or paste the skill text.', 400)
  if (/<html|<!doctype/i.test(content.slice(0, 500))) throw new AIError('That link is a web page, not a skill file. Open the file on GitHub and use its link, or paste the text.', 400)
  const wanted = Array.isArray(req.body?.steps) ? (req.body.steps as unknown[]).filter((x): x is SkillStepName => (SKILL_STEPS as readonly unknown[]).includes(x)) : []
  const steps = wanted.length ? wanted : guessSkillSteps(name, content)
  s.skills = [...s.skills, { id: randomUUID(), name: (name || 'Skill').slice(0, 80), source: url || 'pasted', content, enabled: true, addedAt: new Date().toISOString(), steps }]
  await saveSettings(s)
  res.json(publicSettings(s))
})
app.patch('/api/skills/:sid', async (req, res) => {
  const s = await getSettings()
  const steps = Array.isArray(req.body?.steps) ? (req.body.steps as unknown[]).filter((x): x is SkillStepName => (SKILL_STEPS as readonly unknown[]).includes(x)) : undefined
  s.skills = s.skills.map((k) => (k.id !== req.params.sid ? k
    : steps ? { ...k, steps } : { ...k, enabled: Boolean(req.body?.enabled) }))
  await saveSettings(s)
  res.json(publicSettings(s))
})
app.delete('/api/skills/:sid', async (req, res) => {
  const s = await getSettings()
  s.skills = s.skills.filter((k) => k.id !== req.params.sid)
  await saveSettings(s)
  res.json(publicSettings(s))
})

// ---------- projects ----------
app.get('/api/projects', async (_req, res) => res.json(await listProjects()))
app.post('/api/projects', async (req, res) => res.json(await createProject(String(req.body?.name ?? ''))))
app.get('/api/projects/:id', async (req, res) => res.json(await getProject(p(req))))
app.delete('/api/projects/:id', async (req, res) => {
  await deleteProject(p(req))
  res.json({ ok: true })
})
app.put('/api/projects/:id', async (req, res) => {
  const proj = await getProject(p(req))
  const { name, client } = req.body as Partial<Project>
  if (typeof name === 'string' && name.trim()) proj.name = name.trim()
  if (client) proj.client = { ...proj.client, ...client }
  res.json(await saveProject(proj))
})

// ---------- files ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => cb(null, filesDir(String(req.params.id))),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')
      const base = path.basename(file.originalname, path.extname(file.originalname)).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)
      cb(null, `${Date.now().toString(36)}-${base || 'file'}${ext}`)
    },
  }),
  limits: { fileSize: 60 * 1024 * 1024, files: 300 },
})

app.post('/api/projects/:id/files', upload.array('files', 300), async (req, res) => {
  const proj = await getProject(p(req))
  for (const f of (req.files as Express.Multer.File[]) ?? []) {
    // Browsers send file names as latin1; convert back to UTF-8.
    const original = Buffer.from(f.originalname, 'latin1').toString('utf8')
    const kind = proj.files.some((x) => x.kind === 'logo') && kindFor(f.mimetype, original) === 'logo' ? 'image' : kindFor(f.mimetype, original)
    proj.files.push({
      name: f.filename, original, mime: f.mimetype, size: f.size, kind,
      text: kind === 'doc' ? await extractFileText(f.path, original) : undefined,
      addedAt: new Date().toISOString(),
    })
  }
  res.json(await saveProject(proj))
})
app.patch('/api/projects/:id/files/:name', async (req, res) => {
  const proj = await getProject(p(req))
  const kind = req.body?.kind
  if (!['logo', 'image', 'reference', 'doc', 'other'].includes(kind)) throw new AIError('Unknown file type.', 400)
  for (const f of proj.files) {
    if (f.name === req.params.name) f.kind = kind
    else if (kind === 'logo' && f.kind === 'logo') f.kind = 'image' // only one logo
  }
  // A logo set after the design exists goes straight into the header and footer.
  if (kind === 'logo') {
    for (const spec of [proj.content, proj.spec]) if (spec) spec.site.logo = { src: String(req.params.name), alt: `${spec.site.name} logo` }
  }
  res.json(await saveProject(proj))
})
// Replace a file's content (used by the logo clean-up: background removed + trimmed, sent as PNG).
app.post('/api/projects/:id/files/:name/replace', express.raw({ type: 'image/png', limit: '15mb' }), async (req, res) => {
  const proj = await getProject(p(req))
  const old = proj.files.find((f) => f.name === req.params.name)
  if (!old) throw new AIError('File not found.', 404)
  const buf = req.body as Buffer
  if (!Buffer.isBuffer(buf) || buf.length < 100) throw new AIError('Empty image.', 400)
  const name = `${old.name.replace(/\.[^.]+$/, '')}-clean.png`
  await writeFile(path.join(filesDir(proj.id), name), buf)
  const swap = (spec?: DesignSpec) => (spec ? JSON.parse(JSON.stringify(spec).split(JSON.stringify(old.name)).join(JSON.stringify(name))) : spec)
  proj.content = swap(proj.content)
  proj.spec = swap(proj.spec)
  Object.assign(old, { name, mime: 'image/png', size: buf.length })
  res.json(await saveProject(proj))
})
app.delete('/api/projects/:id/files/:name', async (req, res) => {
  const proj = await getProject(p(req))
  proj.files = proj.files.filter((f) => f.name !== req.params.name)
  await unlink(path.join(filesDir(proj.id), path.basename(String(req.params.name)))).catch(() => {})
  res.json(await saveProject(proj))
})
app.get('/files/:id/:name', (req, res) => {
  const file = path.join(filesDir(p(req)), path.basename(String(req.params.name)))
  if (!existsSync(file)) return res.status(404).end()
  res.sendFile(file)
})

// ---------- helpers ----------
const imageNames = (proj: Project) => proj.files.filter((f) => f.kind === 'image' || f.kind === 'logo').map((f) => f.name)

// Drop any image the AI made up; keep only real uploaded files.
const sanitizeImages = (spec: DesignSpec, proj: Project): DesignSpec => {
  const ok = new Set(imageNames(proj))
  const fix = (r?: ImageRef) => (r?.src && (ok.has(r.src) || /^https?:/.test(r.src)) ? r : undefined)
  spec.site.logo = fix(spec.site.logo)
  const logo = proj.files.find((f) => f.kind === 'logo')
  if (!spec.site.logo && logo) spec.site.logo = { src: logo.name, alt: `${spec.site.name} logo` }
  const fixSection = (s: Section): Section => {
    const x = { ...s } as Section & { image?: ImageRef; images?: ImageRef[]; items?: unknown[] }
    if ('image' in x) x.image = fix(x.image)
    if (x.style?.image) x.style = { ...x.style, image: fix(x.style.image) }
    if (x.type === 'gallery') x.images = x.images.map(fix).filter((i): i is ImageRef => Boolean(i))
    if (x.type === 'services') x.items = x.items.map((it) => ({ ...it, image: fix(it.image) }))
    return x
  }
  spec.page.sections = spec.page.sections.map(fixSection)
  spec.pages = (spec.pages ?? []).map((pg) => ({ ...pg, sections: pg.sections.map(fixSection) }))
  return spec
}

const toInline = async (proj: Project, name: string, mime: string): Promise<Part | null> => {
  const file = path.join(filesDir(proj.id), name)
  if (mime === 'image/svg+xml') return { text: `LOGO SVG SOURCE (read the colours from it):\n${(await readFile(file, 'utf8')).slice(0, 4000)}` }
  if (!/^image\/(png|jpe?g|webp)$/.test(mime)) return null
  if ((await stat(file)).size > 3.5 * 1024 * 1024) return null
  return { inline: { mime, data: (await readFile(file)).toString('base64') } }
}

const logAI = (proj: Project, step: string, r: { provider: string; model: string }) => {
  proj.aiLog = [...(proj.aiLog ?? []), { at: new Date().toISOString(), step, provider: r.provider, model: r.model }].slice(-100)
}

const normalizeBrief = (v: any): Brief => ({
  summary: String(v?.summary ?? ''), businessType: String(v?.businessType ?? ''), audience: String(v?.audience ?? ''),
  tone: String(v?.tone ?? ''),
  services: Array.isArray(v?.services) ? v.services.map(String) : [],
  uniquePoints: Array.isArray(v?.uniquePoints) ? v.uniquePoints.map(String) : [],
  facts: Array.isArray(v?.facts) ? v.facts.map((f: any) => ({ label: String(f?.label ?? ''), value: String(f?.value ?? '') })) : [],
  missing: Array.isArray(v?.missing) ? v.missing.map(String) : [],
  brandPersonality: v?.brandPersonality ? String(v.brandPersonality) : undefined,
  goals: Array.isArray(v?.goals) ? v.goals.map(String) : undefined,
  keywords: Array.isArray(v?.keywords) ? v.keywords.map(String) : undefined,
  pages: Array.isArray(v?.pages) ? v.pages.map(String) : undefined,
})

// ---------- automatic section images ----------
type Slot = { label: string; query: string; portrait: boolean; get: () => ImageRef | undefined; set: (r: ImageRef) => void }
const imageSlots = (spec: DesignSpec, only?: string): Slot[] => {
  const out: Slot[] = []
  const name = spec.site.name
  for (const s of allSections(spec)) {
    if (only && s.id !== only) continue
    const q = s.imageQuery || ''
    const x = s as Section & { image?: ImageRef }
    if (['hero', 'about', 'checklist', 'cta', 'pagehero'].includes(s.type) && q) {
      out.push({ label: s.type, query: q, portrait: s.type === 'about' || (s.type === 'hero' && s.variant === 'split'), get: () => x.image, set: (r) => { x.image = r } })
    }
    if (s.type === 'services' && q) {
      s.items.forEach((it, k) => out.push({
        label: `${s.type} ${k + 1}`, query: `${it.title} ${q.split(' ').slice(-2).join(' ')}`.trim(), portrait: false,
        get: () => it.image, set: (r) => { it.image = r },
      }))
    }
    if (s.type === 'gallery' && q && s.images.length < 4) {
      for (let k = s.images.length; k < 5; k++) out.push({ label: `gallery ${k + 1}`, query: q, portrait: false, get: () => undefined, set: (r) => { s.images.push(r) } })
    }
  }
  return out.filter((sl) => !sl.get()?.src).map((sl) => ({ ...sl, query: sl.query || name }))
}

// Finds free photos (or AI images) for every empty image slot that has a search query. Runs a few at a time.
const fillImages = async (proj: Project, spec: DesignSpec, settings: Settings, opts: { only?: string; max?: number; replace?: boolean } = {}) => {
  if (settings.imageMode === 'off' && !opts.only) return 0
  const mode = settings.imageMode === 'ai' ? 'ai' : 'stock'
  if (opts.replace && opts.only) {
    const s = allSections(spec).find((x) => x.id === opts.only) as (Section & { image?: ImageRef }) | undefined
    if (s && 'image' in s) s.image = undefined
    if (s?.type === 'services') s.items.forEach((it) => { it.image = undefined })
  }
  const slots = imageSlots(spec, opts.only).slice(0, opts.max ?? 12)
  const used = new Map<string, number>()
  let filled = 0
  for (let i = 0; i < slots.length; i += 4) {
    await Promise.all(slots.slice(i, i + 4).map(async (sl) => {
      const skip = used.get(sl.query) ?? (opts.replace ? Math.floor(Math.random() * 3) : 0)
      used.set(sl.query, skip + 1)
      const img = await fetchSectionImage(sl.query, settings, filesDir(proj.id), mode, sl.portrait, skip).catch(() => null)
      if (!img) return
      proj.files.push({ name: img.name, original: `${img.source}: ${sl.query}`, mime: img.mime, size: img.size, kind: 'image', credit: img.credit, addedAt: new Date().toISOString() })
      sl.set({ src: img.name, alt: sl.query })
      filled++
    }))
  }
  // Hero background video (Pexels videos need the free Pexels key).
  if (!opts.only && settings.pexelsKey) {
    for (const h of allSections(spec)) {
      if (h.type !== 'hero' || h.video || !h.videoQuery) continue
      const v = await searchStockVideo(h.videoQuery, settings.pexelsKey).catch(() => null)
      if (v) { h.video = v.url; filled++ }
    }
  }
  return filled
}

// ---------- AI steps ----------
app.post('/api/projects/:id/analyze', async (req, res) => {
  const proj = await getProject(p(req))
  const settings = await getSettings()
  const c = proj.client
  const parts: Part[] = [{
    text: `CLIENT / PROJECT: ${proj.name}
Business name: ${c.business || proj.name}
Current website: ${c.website || '-'}
Location: ${c.location || '-'}
Phone: ${c.phone || '-'}
Email: ${c.email || '-'}
Reference sites the owner likes (style only, never copy their text): ${c.references || '-'}
Owner notes / brief:
${c.notes || '-'}`,
  }]
  for (const f of proj.files.filter((x) => x.kind === 'doc' && x.text)) {
    parts.push({ text: `DOCUMENT "${f.original}":\n${f.text}` })
  }
  if (c.website) {
    try {
      parts.push({ text: `TEXT FROM THE CLIENT'S CURRENT WEBSITE (${c.website}) – reuse the real facts, rewrite the copy better:\n${await fetchPageText(c.website)}` })
    } catch (err) {
      parts.push({ text: `(Could not read ${c.website}: ${(err as Error).message})` })
    }
  }
  const imgs = proj.files.filter((f) => f.kind === 'image' || f.kind === 'logo')
  const refs = proj.files.filter((f) => f.kind === 'reference')
  const refList = refs.length ? `DESIGN REFERENCE IMAGES (style only, never place on the page):\n${refs.map((f) => `- ${f.name}  [REFERENCE]`).join('\n')}\n` : ''
  parts.push({
    text: `UPLOADED IMAGES (use these exact file names as "src"):\n${imgs.map((f) => `- ${f.name}${f.kind === 'logo' ? '  [LOGO]' : '  [PHOTO]'}  (original: ${f.original})`).join('\n') || '- none'}\n${refList}Each attached picture below is labelled with its file name.`,
  })
  const logo = imgs.find((f) => f.kind === 'logo')
  let budget = 14 * 1024 * 1024
  for (const f of [...(logo ? [logo] : []), ...imgs.filter((f) => f.kind === 'image').slice(0, 8), ...refs.slice(0, 4)]) {
    const part = await toInline(proj, f.name, f.mime)
    if (!part) continue
    const size = 'inline' in part ? part.inline.data.length : part.text.length
    if (size > budget) continue
    budget -= size
    parts.push({ text: `Image: ${f.name}${f.kind === 'reference' ? ' [REFERENCE]' : ''}` }, part)
  }

  const r = await callAI(settings, withSkills(ANALYZE_SYSTEM, settings.skills, 'brief'), parts)
  const out = r.json as { brief?: unknown; content?: unknown; designReferences?: unknown }
  // Screenshots / mockups the AI recognised move to "Design reference", so they never appear on the site.
  const found = new Set(Array.isArray(out.designReferences) ? out.designReferences.map(String) : [])
  for (const f of proj.files) if (f.kind === 'image' && found.has(f.name)) f.kind = 'reference'
  proj.brief = normalizeBrief(out.brief)
  proj.content = sanitizeImages(normalizeSpec(out.content), proj)
  proj.content.page.sections = limitLabels(proj.content.page.sections)
  if (!proj.content.page.sections.length) throw new AIError('The AI did not return any sections. Please try again.')
  await fillImages(proj, proj.content, settings)
  proj.directions = undefined
  logAI(proj, 'analyze', r)
  res.json(await saveProject(proj))
})

app.post('/api/projects/:id/directions', async (req, res) => {
  const proj = await getProject(p(req))
  if (!proj.brief || !proj.content) throw new AIError('Run "Analyse" first so there is a brief.', 400)
  const settings = await getSettings()
  const parts: Part[] = [{
    text: `BRIEF:\n${JSON.stringify(proj.brief, null, 2)}\n\nSITE NAME: ${proj.content.site.name}\nOWNER NOTES: ${proj.client.notes || '-'}\nREFERENCE SITES THE OWNER LIKES: ${proj.client.references || '-'}`,
  }]
  const logo = proj.files.find((f) => f.kind === 'logo')
  if (logo) {
    const part = await toInline(proj, logo.name, logo.mime)
    if (part) parts.push({ text: 'CLIENT LOGO (match its colours and personality):' }, part)
  }
  for (const f of proj.files.filter((x) => x.kind === 'reference').slice(0, 6)) {
    const part = await toInline(proj, f.name, f.mime)
    if (part) parts.push({ text: 'DESIGN REFERENCE IMAGE the owner likes (study its type, colour, layout, surfaces and mood; style only):' }, part)
  }
  // Measure the reference sites (fonts, colours, glass, video...) so the AI works from facts, not from a URL.
  const urls = referenceUrls(proj.client.references || '')
  if (urls.length) {
    const measured = await Promise.allSettled(urls.map((u) => fetchStyleSignals(u)))
    const notes = measured.map((m, i) => (m.status === 'fulfilled' ? m.value : `REFERENCE SITE ${urls[i]}: could not be read (${(m.reason as Error).message})`))
    parts.push({ text: `MEASURED STYLE OF THE REFERENCE SITES (from their real CSS):\n${notes.join('\n\n')}` })
  }
  const r = await callAI(settings, withSkills(DIRECTIONS_SYSTEM, settings.skills, 'design'), parts)
  const list = ((r.json as { directions?: unknown[] }).directions ?? []).map(normalizeDirection)
  const fallback = demoDirections()
  proj.directions = [0, 1].map((i) => list[i] ?? fallback[i]!)
  logAI(proj, 'directions', r)
  res.json(await saveProject(proj))
})

app.post('/api/projects/:id/demo', async (req, res) => {
  const proj = await getProject(p(req))
  const photos = proj.files.filter((f) => f.kind === 'image').map((f) => ({ src: f.name, alt: f.original.replace(/\.[^.]+$/, '') }))
  const logo = proj.files.find((f) => f.kind === 'logo')
  proj.brief = demoBrief()
  proj.content = demoContent(photos, logo ? { src: logo.name, alt: 'Logo' } : undefined)
  proj.directions = demoDirections().slice(0, 2)
  res.json(await saveProject(proj))
})

app.post('/api/projects/:id/choose', async (req, res) => {
  const proj = await getProject(p(req))
  const i = Number(req.body?.index)
  const dir = proj.directions?.[i]
  if (!dir || !proj.content) throw new AIError('Pick a direction first.', 400)
  pushHistory(proj)
  proj.chosen = i
  proj.spec = applyDirection(proj.content, dir)
  // A centred hero shows the product: use the drawn mockup unless the hero image is a screenshot the owner uploaded
  // (found stock/AI photos carry a credit; uploads do not).
  proj.spec.page.sections = proj.spec.page.sections.map((s) => {
    if (s.type !== 'hero' || s.variant !== 'centered' || s.mockup !== undefined) return s
    const file = proj.files.find((f) => f.name === s.image?.src)
    return !file || file.credit ? { ...s, mockup: true } : s
  })
  proj.chat = [...proj.chat, { role: 'ai', text: `Started from the "${dir.name}" direction. Click any section to select it, double-click any text to edit it, or ask me for changes.`, at: new Date().toISOString() }]
  res.json(await saveProject(proj))
})

app.put('/api/projects/:id/spec', async (req, res) => {
  const proj = await getProject(p(req))
  pushHistory(proj)
  proj.spec = sanitizeImages(normalizeSpec(req.body?.spec), proj)
  res.json(await saveProject(proj))
})

app.post('/api/projects/:id/undo', async (req, res) => {
  const proj = await getProject(p(req))
  const prev = proj.history.pop()
  if (prev) proj.spec = prev
  res.json(await saveProject(proj))
})

app.post('/api/projects/:id/chat', async (req, res) => {
  const proj = await getProject(p(req))
  if (!proj.spec) throw new AIError('Choose a design direction first.', 400)
  const message = String(req.body?.message ?? '').trim()
  const selectedId = String(req.body?.selectedId ?? '')
  if (!message) throw new AIError('Type a message first.', 400)
  const settings = await getSettings()
  // The AI sees and edits only the page that is open in the editor (smaller, faster, and other pages stay safe).
  const pageId = String(req.body?.pageId ?? '')
  const view = pageView(proj.spec, pageId)
  const selected = view.page.sections.find((s) => s.id === selectedId)
  const recent = proj.chat.slice(-6).map((m) => `${m.role === 'user' ? 'USER' : 'YOU'}: ${m.text}`).join('\n')
  proj.chat.push({ role: 'user', text: message, at: new Date().toISOString() })
  const r = await callAI(settings, withSkills(EDIT_SYSTEM, settings.skills, 'chat'), [{
    text: `UPLOADED IMAGE FILE NAMES: ${imageNames(proj).join(', ') || 'none'}
RECENT CHAT:
${recent || '-'}

SELECTED SECTION: ${selected ? `${selected.id} (${selected.type})` : 'none'}

CURRENT PAGE: ${pageId ? `inner page "${view.page.title}" (start it with a "pagehero" section, never "hero")` : 'homepage'}
CURRENT SPEC:
${JSON.stringify({ ...view, pages: undefined })}

USER REQUEST: ${message}`,
  }])
  const out = r.json as { reply?: string; spec?: unknown }
  if (out.spec) {
    const edited = normalizeSpec(out.spec)
    if (edited.page.sections.length) {
      const next = sanitizeImages(withPage(proj.spec, pageId, edited), proj)
      pushHistory(proj)
      await fillImages(proj, next, settings, { max: 4 })
      proj.spec = next
    }
  }
  proj.chat.push({ role: 'ai', text: String(out.reply ?? 'Done.'), at: new Date().toISOString() })
  logAI(proj, 'edit', r)
  res.json(await saveProject(proj))
})

// ---------- inner pages ----------
const LEGAL = /privacy|terms|conditions|cookie|disclaimer/i
const businessInfo = (proj: Project, spec: DesignSpec): BusinessInfo => ({
  name: (proj.client.business || spec.site.name).trim(),
  businessType: proj.brief?.businessType,
  services: proj.brief?.services,
  email: spec.site.email || proj.client.email || undefined,
  phone: spec.site.phone || proj.client.phone || undefined,
  address: spec.site.address || undefined,
  location: [proj.client.location, spec.site.address].filter(Boolean).join(' '),
  website: proj.client.website || undefined,
})

// Create (or re-create) inner pages. Legal pages come from a template; the others are written by the AI,
// with a simple version built from the homepage when the AI is not available.
app.post('/api/projects/:id/pages', async (req, res) => {
  const proj = await getProject(p(req))
  if (!proj.spec) throw new AIError('Choose a design direction first.', 400)
  const titles = (Array.isArray(req.body?.titles) ? req.body.titles : []).map((t: unknown) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 8) as string[]
  if (!titles.length) throw new AIError('Pick at least one page.', 400)
  const settings = await getSettings()
  const spec = structuredClone(proj.spec)
  const info = businessInfo(proj, spec)
  const made: InnerPage[] = []
  for (const t of titles.filter((x) => LEGAL.test(x))) made.push(/terms|conditions/i.test(t) ? termsPage(info) : privacyPage(info))
  const normal = titles.filter((x) => !LEGAL.test(x))
  let note = ''
  if (normal.length) {
    try {
      const home = { site: spec.site, page: spec.page }
      const r = await callAI(settings, withSkills(PAGES_SYSTEM, settings.skills, 'pages'), [{
        text: `PAGES TO WRITE: ${normal.join(', ')}
BRIEF:
${JSON.stringify(proj.brief ?? {}, null, 2)}
CLIENT: ${info.name} · ${proj.client.location || '-'} · ${info.phone || '-'} · ${info.email || '-'}
UPLOADED IMAGE FILE NAMES: ${imageNames(proj).join(', ') || 'none'}
FINISHED HOMEPAGE (same voice, do not copy word for word):
${JSON.stringify(home)}`,
      }])
      logAI(proj, 'pages', r)
      const got = ((r.json as { pages?: unknown[] }).pages ?? []).map((x) => normalizePage(x, spec.site.name)).filter((x): x is InnerPage => Boolean(x))
      for (const t of normal) {
        const pg = got.find((x) => x.slug === pageSlug(t) || x.title.toLowerCase() === t.toLowerCase()) ?? got.shift()
        if (!pg) continue
        got.splice(got.indexOf(pg), 1)
        if (pg.sections[0]?.type !== 'pagehero') pg.sections.unshift({ id: 'page-header', type: 'pagehero', title: pg.title })
        made.push({ ...pg, title: t, slug: pageSlug(t), kind: 'page', sections: limitLabels(pg.sections, 2) })
      }
    } catch (err) {
      note = ` The AI was not available (${(err as Error).message.slice(0, 120)}), so they were built from the homepage content. Try again later for fresh copy.`
    }
    for (const t of normal) if (!made.some((x) => x.slug === pageSlug(t))) made.push(basicPage(spec, t))
  }
  // Section ids stay unique across the whole site (image tools look sections up by id).
  const used = new Set(allSections({ ...spec, pages: spec.pages.filter((x) => !made.some((m) => m.slug === x.slug)) }).map((x) => x.id))
  for (const pg of made) for (const sec of pg.sections) { if (used.has(sec.id)) sec.id = `${pg.slug}-${sec.id}`.slice(0, 60); used.add(sec.id) }
  // Replace pages with the same slug, keep the order: standard pages first, legal pages last.
  const bySlug = new Map(spec.pages.map((x) => [x.slug, x]))
  for (const pg of made) bySlug.set(pg.slug, pg)
  spec.pages = [...bySlug.values()].sort((a, b) => Number(a.kind === 'legal') - Number(b.kind === 'legal'))
  spec.site.nav = navWithPages(spec)
  const next = sanitizeImages(spec, proj)
  await fillImages(proj, next, settings, { max: 10 })
  pushHistory(proj)
  proj.spec = next
  proj.chat.push({ role: 'ai', text: `Created ${made.map((x) => x.title).join(', ')}.${note}${made.some((x) => x.kind === 'legal') ? ' The legal pages are a professional starting template, not legal advice: please have them checked for this business.' : ''}`, at: new Date().toISOString() })
  res.json(await saveProject(proj))
})

app.delete('/api/projects/:id/pages/:pid', async (req, res) => {
  const proj = await getProject(p(req))
  if (!proj.spec) throw new AIError('No design yet.', 404)
  pushHistory(proj)
  const spec = structuredClone(proj.spec)
  const gone = spec.pages.find((x) => x.id === req.params.pid)
  spec.pages = spec.pages.filter((x) => x.id !== req.params.pid)
  if (gone) spec.site.nav = spec.site.nav.filter((n) => n.url !== `/${gone.slug}/`)
  proj.spec = spec
  res.json(await saveProject(proj))
})

// Fill empty image slots (whole page, or one section; "replace" swaps that section's photos for new ones).
app.post('/api/projects/:id/images', async (req, res) => {
  const proj = await getProject(p(req))
  if (!proj.spec) throw new AIError('Choose a design direction first.', 400)
  const settings = await getSettings()
  const only = req.body?.sectionId ? String(req.body.sectionId) : undefined
  const next = structuredClone(proj.spec)
  if (only) {
    const s = allSections(next).find((x) => x.id === only)
    if (s && !s.imageQuery) s.imageQuery = [s.eyebrow, 'title' in s ? (s as { title?: string }).title : '', proj.brief?.businessType].filter(Boolean).join(' ').slice(0, 80)
  }
  const n = await fillImages(proj, next, settings, { only, replace: Boolean(req.body?.replace), max: only ? 8 : 12 })
  if (!n) throw new AIError(settings.pexelsKey || settings.pixabayKey ? 'No matching photos found. Try again or upload your own.' : 'No matching photos found. Add a free Pexels key in Settings for much better photos.', 404)
  pushHistory(proj)
  proj.spec = next
  res.json(await saveProject(proj))
})

// ---------- preview + exports ----------
const usedImages = (spec: DesignSpec): string[] => {
  const out = new Set<string>()
  const walk = (v: unknown) => {
    if (!v || typeof v !== 'object') return
    if (Array.isArray(v)) return v.forEach(walk)
    const o = v as Record<string, unknown>
    if (typeof o.src === 'string' && !/^(https?:|data:)/.test(o.src)) out.add(o.src)
    Object.values(o).forEach(walk)
  }
  walk(spec)
  return [...out]
}

const specFor = (proj: Project, dir?: string): DesignSpec => {
  if (dir !== undefined && proj.content && proj.directions?.[Number(dir)]) return applyDirection(proj.content, proj.directions[Number(dir)])
  if (proj.spec) return proj.spec
  throw new AIError('No design yet.', 404)
}

app.get('/preview/:id', async (req, res) => {
  const proj = await getProject(p(req))
  const spec = specFor(proj, req.query.dir as string | undefined)
  const page = String(req.query.page ?? '')
  const html = renderHtml(pageView(spec, page), { assetBase: `/files/${proj.id}` })
  // Links between pages stay inside the preview.
  const slugs = new Set(spec.pages.map((x) => x.slug))
  res.type('html').send(html.replace(/href="\/([a-z0-9-]*)\/?(#[^"]*)?"/g, (m, sl: string, hash = '') =>
    !sl ? `href="/preview/${proj.id}${hash}"` : slugs.has(sl) ? `href="/preview/${proj.id}?page=${sl}${hash}"` : m))
})

const acfOf = (req: Request): AcfMode => (req.query.acf === 'free' || req.query.acf === 'pro' ? req.query.acf : 'none')

const imagesOf = async (proj: Project, spec: DesignSpec) => {
  const out: Record<string, Uint8Array> = {}
  for (const name of usedImages(spec)) {
    const file = path.join(filesDir(proj.id), name)
    if (existsSync(file)) out[name] = new Uint8Array(await readFile(file))
  }
  return out
}

// One page's native Elementor template ('' = homepage).
const elementorFor = async (req: Request, proj: Project, pageId = '') => {
  const settings = await getSettings()
  const spec = specFor(proj)
  const pg = spec.pages.find((x) => x.id === pageId || x.slug === pageId)
  const view = pageView(spec, pg?.id ?? '')
  const mode = req.query.mode === 'free' ? 'free' : req.query.mode === 'pro' ? 'pro' : proj.client.mode
  const tpl = toElementor(view, {
    mode,
    includeHeaderFooter: req.query.hf === '1',
    imageBaseUrl: typeof req.query.base === 'string' ? req.query.base : settings.imageBaseUrl,
  })
  // ACF dynamic tags are an Elementor Pro feature.
  const acf = acfOf(req)
  if (acf !== 'none' && mode === 'pro') bindAcf(tpl as never, view, proj.id, acf, pg?.slug ?? '')
  return tpl
}

app.get('/api/projects/:id/export/elementor', async (req, res) => {
  const proj = await getProject(p(req))
  const page = String(req.query.page ?? '')
  const tpl = await elementorFor(req, proj, page)
  res.setHeader('content-disposition', `attachment; filename="${slug(proj.name)}-${page || 'home'}-elementor.json"`)
  res.json(tpl)
})

const README = (proj: Project, base: string) => `BRIXMINT EXPORT – ${proj.name}
==========================================

1) Upload the images
   - WordPress > Media > Add New: upload everything in the "images" folder
     (or upload the folder by FTP / File Manager to wp-content/uploads/brixmint/${slug(proj.name)}/).
   ${base ? `- This export expects the images at: ${base}` : '- No image address was set, so images are empty placeholders. Set "Image address" in Brixmint > Export and export again to fill them automatically.'}

2) Import the template
   - WordPress > Templates > Saved Templates > Import Templates > choose the .json file.
   - If the upload is blocked: Elementor > Settings > Advanced > "Enable Unfiltered File Uploads" (turn it off again after).

3) Use it
   - Create a page > Edit with Elementor > folder icon > My Templates > Insert.
   - Page Layout: "Elementor Canvas" if you included header + footer, otherwise "Elementor Full Width".

4) SEO
   - SEO title: ${proj.spec?.page.seo.title ?? ''}
   - Meta description: ${proj.spec?.page.seo.description ?? ''}
   Paste them into Yoast or Rank Math for this page.
`

app.get('/api/projects/:id/export/elementor-zip', async (req, res) => {
  const proj = await getProject(p(req))
  const spec = specFor(proj)
  const acf = acfOf(req)
  const bound = acf !== 'none' && (req.query.mode ?? proj.client.mode) === 'pro'
  const files: Record<string, Uint8Array> = {
    [`${slug(proj.name)}-home-elementor.json`]: strToU8(JSON.stringify(await elementorFor(req, proj), null, 2)),
  }
  for (const pg of spec.pages) files[`${slug(proj.name)}-${pg.slug}-elementor.json`] = strToU8(JSON.stringify(await elementorFor(req, proj, pg.id), null, 2))
  Object.assign(files, {
    'README.txt': strToU8(README(proj, String(req.query.base ?? '')) + (spec.pages.length ? `
PAGES
   One template per page. Create the pages first (Pages > Add New) with these slugs so the menu links work:
   ${spec.pages.map((x) => `${x.title}: /${x.slug}/`).join('\n   ')}
   Then insert each page's template. Set the homepage in Settings > Reading > "A static page".${spec.pages.some((x) => x.kind === 'legal') ? `
   The Privacy Policy and Terms are a professional starting template, not legal advice: have them checked for this business.` : ''}
` : '') + (bound ? `
5) ACF fields
   Texts, links and images are connected to ACF fields with Elementor Pro Dynamic Tags.
   Install Advanced Custom Fields${acf === 'pro' ? ' PRO' : ''}, then ACF > Tools > Import Field Groups > choose acf-field-groups.json
   (skip this if you installed the Brixmint plugin, which registers the same fields).
   Edit the values on the page set as the homepage (Settings > Reading), and on each inner page (after import,
   set each inner page group's Location to that page in ACF > Field Groups). Until a field has a value, the design's own text shows.
` : '')),
  })
  if (bound) files['acf-field-groups.json'] = strToU8(JSON.stringify(acfGroups(spec, proj.id, acf as 'free' | 'pro').groups, null, 2))
  for (const [name, bytes] of Object.entries(await imagesOf(proj, spec))) files[`images/${name}`] = bytes
  res.setHeader('content-type', 'application/zip')
  res.setHeader('content-disposition', `attachment; filename="${slug(proj.name)}-elementor.zip"`)
  res.send(Buffer.from(zipSync(files, { level: 6 })))
})

// Site kit: installable WordPress plugin (Elementor widgets + optional ACF) + template + steps.
app.get('/api/projects/:id/export/kit', async (req, res) => {
  const proj = await getProject(p(req))
  const spec = specFor(proj)
  const { slug: kit, zip } = await buildKitPackage(spec, proj.id, acfOf(req), req.query.hf !== '0', await imagesOf(proj, spec))
  res.setHeader('content-type', 'application/zip')
  res.setHeader('content-disposition', `attachment; filename="${kit}-site-kit.zip"`)
  res.send(Buffer.from(zip))
})

app.get('/api/projects/:id/export/html-zip', async (req, res) => {
  const proj = await getProject(p(req))
  const spec = specFor(proj)
  const files: Record<string, Uint8Array> = { 'index.html': strToU8(renderHtml(spec, { assetBase: 'images' })) }
  for (const pg of spec.pages) files[`${pg.slug}/index.html`] = strToU8(renderHtml(pageView(spec, pg.id), { assetBase: '../images' }))
  for (const name of usedImages(spec)) {
    const file = path.join(filesDir(proj.id), name)
    if (existsSync(file)) files[`images/${name}`] = new Uint8Array(await readFile(file))
  }
  res.setHeader('content-type', 'application/zip')
  res.setHeader('content-disposition', `attachment; filename="${slug(proj.name)}-html.zip"`)
  res.send(Buffer.from(zipSync(files, { level: 6 })))
})

// ---------- app (built) ----------
{
  const dist = path.join(ROOT, 'dist')
  app.use(express.static(dist, { index: 'index.html', etag: false, maxAge: 0 }))
  app.get(/^(?!\/(api|files|preview)\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

// ---------- errors ----------
app.use((err: Error & { status?: number; code?: string }, _req: Request, res: Response, _next: NextFunction) => {
  const status = err.code === 'ENOENT' ? 404 : err instanceof AIError ? err.status : err.status ?? 500
  res.status(status >= 400 && status < 600 ? status : 500).json({ error: err.code === 'ENOENT' ? 'Not found.' : err.message })
})

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Brixmint server running on http://localhost:${PORT}`)
  // Keep the installed skills current: re-read them from their links about once a week, quietly in the background.
  setTimeout(async () => {
    try {
      const s = await getSettings()
      const last = s.skillsCheckedAt ? Date.parse(s.skillsCheckedAt) : 0
      if (s.skills.length && Date.now() - last > 7 * 24 * 3600_000) {
        const r = await updateSkills()
        console.log(`Skills checked: ${r.updated.length} updated, ${r.unchanged} unchanged, ${r.failed.length} could not be read.`)
      }
    } catch (err) {
      console.log(`Skill check skipped: ${(err as Error).message}`)
    }
  }, 20_000)
})
