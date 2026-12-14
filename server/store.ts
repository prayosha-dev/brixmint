// Local storage: everything lives in ./data on this PC.
import { mkdir, readFile, readdir, rm, writeFile, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { DesignSpec, Direction, ElementorMode } from '../shared/spec.ts'
import type { Brief } from '../shared/demo.ts'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const DATA = path.join(ROOT, 'data')
export const PROJECTS = path.join(DATA, 'projects')

export type FileKind = 'logo' | 'image' | 'reference' | 'doc' | 'other'
export type FileItem = {
  name: string // stored file name (safe)
  original: string
  mime: string
  size: number
  kind: FileKind
  text?: string // extracted text for PDF / DOCX / TXT
  credit?: string // stock / AI images: where the image came from
  addedAt: string
}
export type ChatMessage = { role: 'user' | 'ai'; text: string; at: string }
export type ClientInfo = {
  business: string
  website: string
  location: string
  phone: string
  email: string
  notes: string
  references: string
  mode: ElementorMode
}
export type Project = {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  client: ClientInfo
  files: FileItem[]
  brief?: Brief
  content?: DesignSpec
  directions?: Direction[]
  chosen?: number
  spec?: DesignSpec
  history: DesignSpec[]
  chat: ChatMessage[]
  aiLog: { at: string; step: string; provider: string; model: string }[]
}

export type Settings = {
  claudeKey: string
  claudeModel: string
  geminiKey: string
  geminiModel: string
  openrouterKey: string
  openrouterModel: string
  pexelsKey: string
  pixabayKey: string
  pollinationsKey: string
  imageMode: ImageMode
  imageBaseUrl: string
  reviewTemplate: string
  skills: Skill[]
  /** Last time the installed skills were re-read from their links (automatic weekly check). */
  skillsCheckedAt?: string
}

export type SkillStep = 'brief' | 'design' | 'pages' | 'chat'
/** steps: which AI steps receive this skill (missing = all). */
export type Skill = { id: string; name: string; source: string; content: string; enabled: boolean; addedAt: string; steps?: SkillStep[]; updatedAt?: string }
export type ImageMode = 'stock' | 'ai' | 'off'
export const SECRET_KEYS = ['claudeKey', 'geminiKey', 'openrouterKey', 'pexelsKey', 'pixabayKey', 'pollinationsKey'] as const

export const DEFAULT_REVIEW =
  `Hi {client},\n\nWe have redesigned your homepage. Please have a look and compare it with your current homepage.\n\nLet us know if you would like any changes. Once you are happy with it, we will start on the other pages.\n\nThank you`
const OLD_REVIEW_START = 'Hi {client} 👋\n\nGreat news!'

const settingsFile = path.join(DATA, 'settings.json')
const projectDir = (id: string) => path.join(PROJECTS, id.replace(/[^a-z0-9-]/gi, ''))
export const filesDir = (id: string) => path.join(projectDir(id), 'files')

const writeJson = async (file: string, data: unknown) => {
  await mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await rename(tmp, file) // atomic replace so a crash never leaves half a file
}

export const getSettings = async (): Promise<Settings> => {
  const base: Settings = {
    claudeKey: '', claudeModel: 'claude-opus-5-5', geminiKey: '', geminiModel: '', openrouterKey: '', openrouterModel: '', pexelsKey: '', pixabayKey: '', pollinationsKey: '',
    imageMode: 'stock', imageBaseUrl: '', reviewTemplate: DEFAULT_REVIEW, skills: [],
  }
  if (!existsSync(settingsFile)) return base
  const s: Settings = { ...base, ...JSON.parse(await readFile(settingsFile, 'utf8')) }
  // The old default message used emoji; anyone still on it moves to the new short one.
  if (s.reviewTemplate.startsWith(OLD_REVIEW_START)) s.reviewTemplate = DEFAULT_REVIEW
  if (!Array.isArray(s.skills)) s.skills = []
  return s
}
export const saveSettings = async (s: Settings) => writeJson(settingsFile, s)

export const listProjects = async () => {
  if (!existsSync(PROJECTS)) return []
  const ids = await readdir(PROJECTS)
  const out: { id: string; name: string; updatedAt: string; stage: string }[] = []
  for (const id of ids) {
    try {
      const p = await getProject(id)
      out.push({ id: p.id, name: p.name, updatedAt: p.updatedAt, stage: p.spec ? 'Design' : p.directions ? 'Directions' : p.brief ? 'Brief' : 'Client' })
    } catch { /* skip broken folders */ }
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export const getProject = async (id: string): Promise<Project> =>
  JSON.parse(await readFile(path.join(projectDir(id), 'project.json'), 'utf8'))

export const saveProject = async (p: Project) => {
  p.updatedAt = new Date().toISOString()
  await writeJson(path.join(projectDir(p.id), 'project.json'), p)
  return p
}

export const createProject = async (name: string): Promise<Project> => {
  const now = new Date().toISOString()
  const p: Project = {
    id: randomUUID(),
    name: name.trim() || 'New client',
    createdAt: now,
    updatedAt: now,
    client: { business: '', website: '', location: '', phone: '', email: '', notes: '', references: '', mode: 'pro' },
    files: [],
    history: [],
    chat: [],
    aiLog: [],
  }
  await mkdir(filesDir(p.id), { recursive: true })
  return saveProject(p)
}

// Deleting moves the project to data/trash (newest 20 kept), so a project deleted by mistake can be put back by moving its folder.
export const deleteProject = async (id: string) => {
  const dir = projectDir(id)
  if (!existsSync(dir) || dir === PROJECTS) return
  const trash = path.join(DATA, 'trash')
  await mkdir(trash, { recursive: true })
  await rename(dir, path.join(trash, `${path.basename(dir)}--deleted-${new Date().toISOString().replace(/[:.]/g, '-')}`))
  const byAge = (await readdir(trash)).map((n) => ({ n, t: n.split('--deleted-')[1] ?? '' })).sort((x, y) => y.t.localeCompare(x.t))
  for (const { n } of byAge.slice(20)) await rm(path.join(trash, n), { recursive: true, force: true })
}

// Keep the last 30 versions so the user can undo.
export const pushHistory = (p: Project) => {
  if (p.spec) p.history = [...p.history, p.spec].slice(-30)
}
