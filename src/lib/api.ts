import type { DesignSpec, Direction, ElementorMode } from '../../shared/spec.ts'
import type { Brief } from '../../shared/demo.ts'

export type FileItem = { name: string; original: string; mime: string; size: number; kind: 'logo' | 'image' | 'reference' | 'doc' | 'other'; text?: string; credit?: string }
export type ClientInfo = { business: string; website: string; location: string; phone: string; email: string; notes: string; references: string; mode: ElementorMode }
export type Project = {
  id: string; name: string; createdAt: string; updatedAt: string; client: ClientInfo; files: FileItem[]
  brief?: Brief; content?: DesignSpec; directions?: Direction[]; chosen?: number; spec?: DesignSpec
  history: DesignSpec[]; chat: { role: 'user' | 'ai'; text: string; at: string }[]
  aiLog: { at: string; step: string; provider: string; model: string }[]
}
export type ProjectSummary = { id: string; name: string; updatedAt: string; stage: string }
export type SkillStep = 'brief' | 'design' | 'pages' | 'chat'
export type Skill = { id: string; name: string; source: string; content: string; enabled: boolean; addedAt: string; steps?: SkillStep[]; sentChars?: number }
export type Settings = {
  claudeKey: string; claudeModel: string; geminiKey: string; geminiModel: string; openrouterKey: string; openrouterModel: string
  pexelsKey: string; pixabayKey: string; pollinationsKey: string; imageMode: 'stock' | 'ai' | 'off'
  imageBaseUrl: string; reviewTemplate: string; skills: Skill[]; skillsCheckedAt?: string
  hasClaude: boolean; hasGemini: boolean; hasOpenRouter: boolean; hasPexels: boolean; hasPixabay: boolean; hasPollinations: boolean
}

const req = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, {
    ...init,
    headers: init?.body instanceof FormData ? init.headers : { 'content-type': 'application/json', ...init?.headers },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
  return data as T
}
const body = (v: unknown) => JSON.stringify(v)

export const api = {
  settings: () => req<Settings>('/api/settings'),
  saveSettings: (s: Partial<Settings>) => req<Settings>('/api/settings', { method: 'PUT', body: body(s) }),
  testClaude: () => req<{ ok: boolean; model: string; ms: number }>('/api/models/claude/test', { method: 'POST' }),
  geminiModels: () => req<{ models: { id: string; name: string; ms: number }[]; recommended: string }>('/api/models/gemini'),
  openrouterModels: () => req<{ models: { id: string; name: string }[] }>('/api/models/openrouter'),
  projects: () => req<ProjectSummary[]>('/api/projects'),
  create: (name: string) => req<Project>('/api/projects', { method: 'POST', body: body({ name }) }),
  get: (id: string) => req<Project>(`/api/projects/${id}`),
  update: (id: string, patch: Partial<Pick<Project, 'name' | 'client'>>) => req<Project>(`/api/projects/${id}`, { method: 'PUT', body: body(patch) }),
  remove: (id: string) => req<{ ok: true }>(`/api/projects/${id}`, { method: 'DELETE' }),
  upload: (id: string, files: File[]) => {
    const fd = new FormData()
    files.forEach((f) => fd.append('files', f))
    return req<Project>(`/api/projects/${id}/files`, { method: 'POST', body: fd })
  },
  setKind: (id: string, name: string, kind: FileItem['kind']) => req<Project>(`/api/projects/${id}/files/${encodeURIComponent(name)}`, { method: 'PATCH', body: body({ kind }) }),
  removeFile: (id: string, name: string) => req<Project>(`/api/projects/${id}/files/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  analyze: (id: string) => req<Project>(`/api/projects/${id}/analyze`, { method: 'POST' }),
  directions: (id: string) => req<Project>(`/api/projects/${id}/directions`, { method: 'POST' }),
  demo: (id: string) => req<Project>(`/api/projects/${id}/demo`, { method: 'POST' }),
  choose: (id: string, index: number) => req<Project>(`/api/projects/${id}/choose`, { method: 'POST', body: body({ index }) }),
  saveSpec: (id: string, spec: DesignSpec) => req<Project>(`/api/projects/${id}/spec`, { method: 'PUT', body: body({ spec }) }),
  undo: (id: string) => req<Project>(`/api/projects/${id}/undo`, { method: 'POST' }),
  images: (id: string, sectionId?: string, replace = false) => req<Project>(`/api/projects/${id}/images`, { method: 'POST', body: body({ sectionId, replace }) }),
  replaceFile: async (id: string, name: string, png: Blob) => {
    const res = await fetch(`/api/projects/${id}/files/${encodeURIComponent(name)}/replace`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: png })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
    return data as Project
  },
  addSkill: (v: { url?: string; text?: string; name?: string }) => req<Settings>('/api/skills', { method: 'POST', body: body(v) }),
  toggleSkill: (sid: string, enabled: boolean) => req<Settings>(`/api/skills/${sid}`, { method: 'PATCH', body: body({ enabled }) }),
  setSkillSteps: (sid: string, steps: SkillStep[]) => req<Settings>(`/api/skills/${sid}`, { method: 'PATCH', body: body({ steps }) }),
  updateSkills: () => req<{ updated: string[]; unchanged: number; failed: string[]; settings: Settings }>('/api/skills/update', { method: 'POST' }),
  removeSkill: (sid: string) => req<Settings>(`/api/skills/${sid}`, { method: 'DELETE' }),
  chat: (id: string, message: string, selectedId?: string, pageId?: string) => req<Project>(`/api/projects/${id}/chat`, { method: 'POST', body: body({ message, selectedId, pageId }) }),
  addPages: (id: string, titles: string[]) => req<Project>(`/api/projects/${id}/pages`, { method: 'POST', body: body({ titles }) }),
  removePage: (id: string, pageId: string) => req<Project>(`/api/projects/${id}/pages/${pageId}`, { method: 'DELETE' }),
}
