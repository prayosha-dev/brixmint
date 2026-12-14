import { useCallback, useEffect, useState } from 'react'
import {
  Blocks, Check, CircleAlert, CircleCheck, FileText, Palette, Pencil, Plus, Settings as Cog,
  Trash2, Upload, X,
} from 'lucide-react'
import { api, type Project, type ProjectSummary, type Settings } from './lib/api.ts'
import { Button, Kbd, inputCls } from './components/ui.tsx'
import { Mascot } from './components/Mascot.tsx'
import { SettingsDialog } from './components/Settings.tsx'
import { ClientTab } from './components/ClientTab.tsx'
import { BriefTab } from './components/BriefTab.tsx'
import { DirectionsTab } from './components/DirectionsTab.tsx'
import { EditorTab } from './components/EditorTab.tsx'
import { ExportTab } from './components/ExportTab.tsx'

export type Tab = 'client' | 'brief' | 'directions' | 'editor' | 'export'
export type Ctx = {
  project: Project
  setProject: (p: Project) => void
  settings: Settings | null
  goTo: (t: Tab) => void
  toast: (msg: string, kind?: 'error' | 'ok') => void
  openSettings: () => void
}

const STEPS: { id: Tab; label: string; hint: string; icon: typeof Upload }[] = [
  { id: 'client', label: 'Client', hint: 'Logo, photos and documents', icon: Upload },
  { id: 'brief', label: 'Brief', hint: 'AI writes brief and copy', icon: FileText },
  { id: 'directions', label: '2 Directions', hint: 'Compare live homepages', icon: Palette },
  { id: 'editor', label: 'Design', hint: 'Edit text, style, sections', icon: Pencil },
  { id: 'export', label: 'Export', hint: 'Native Elementor template', icon: Blocks },
]

const stepEnabled = (p: Project, t: Tab) =>
  t === 'client' || (t === 'brief' && !!p.brief) || (t === 'directions' && !!p.directions) || ((t === 'editor' || t === 'export') && !!p.spec)

/** A step counts as finished once the data for the following step exists. */
const stepCompleted = (p: Project, t: Tab) =>
  (t === 'client' && !!p.brief) || (t === 'brief' && !!p.directions) || (t === 'directions' && !!p.spec)

const bestTab = (p: Project): Tab => (p.spec ? 'editor' : p.directions ? 'directions' : p.brief ? 'brief' : 'client')

export const App = () => {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [project, setProjectState] = useState<Project | null>(null)
  const [tab, setTab] = useState<Tab>('client')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [toastMsg, setToastMsg] = useState<{ msg: string; kind: 'error' | 'ok' } | null>(null)

  const toast = useCallback((msg: string, kind: 'error' | 'ok' = 'error') => {
    setToastMsg({ msg, kind })
    window.setTimeout(() => setToastMsg((t) => (t?.msg === msg ? null : t)), kind === 'error' ? 9000 : 3500)
  }, [])

  const refreshList = useCallback(() => api.projects().then(setProjects).catch((e) => toast(e.message)), [toast])

  useEffect(() => {
    refreshList()
    api.settings().then((s) => {
      setSettings(s)
      if (!s.hasClaude && !s.hasGemini && !s.hasOpenRouter && !sessionStorage.getItem('bx-settings-shown')) {
        sessionStorage.setItem('bx-settings-shown', '1')
        setShowSettings(true)
      }
    }).catch((e) => toast(e.message))
  }, [refreshList, toast])

  // Window title (shown in the app window's title bar)
  const projectName = project?.name
  useEffect(() => {
    document.title = projectName ? `${projectName} · Brixmint` : 'Brixmint'
  }, [projectName])

  const setProject = useCallback((p: Project) => {
    setProjectState(p)
    setProjects((list) => {
      const stage = p.spec ? 'Design' : p.directions ? 'Directions' : p.brief ? 'Brief' : 'Client'
      const item = { id: p.id, name: p.name, updatedAt: p.updatedAt, stage }
      return [item, ...list.filter((x) => x.id !== p.id)]
    })
  }, [])

  const open = async (id: string) => {
    try {
      const p = await api.get(id)
      setProjectState(p)
      setTab(bestTab(p))
    } catch (e) {
      toast((e as Error).message)
    }
  }

  const create = async () => {
    const name = newName.trim()
    if (!name) return
    try {
      const p = await api.create(name)
      setProject(p)
      setTab('client')
      setNewName('')
      setCreating(false)
    } catch (e) {
      toast((e as Error).message)
    }
  }

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"? It moves to the trash folder (data\\trash) inside the Brixmint folder, so it can be put back if needed.`)) return
    await api.remove(id)
    if (project?.id === id) setProjectState(null)
    refreshList()
  }

  const ctx: Ctx | null = project
    ? { project, setProject, settings, goTo: setTab, toast, openSettings: () => setShowSettings(true) }
    : null

  const aiReady = !!(settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter)

  return (
    <div className="flex h-full bg-ink-950 text-gray-200">
      {/* ---------- Sidebar ---------- */}
      <aside className="flex w-[248px] shrink-0 select-none flex-col border-r border-ink-800 bg-ink-900">
        <div className="flex h-14 items-center px-3">
          <button
            onClick={() => setProjectState(null)} aria-label="Brixmint home"
            className="-ml-1 flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-ink-800 cursor-pointer"
          >
            <Mascot size={32} mood={creating ? 'happy' : 'idle'} />
            <span className="font-display text-[15.5px] font-semibold tracking-[-0.02em] text-gray-50">Brixmint</span>
          </button>
        </div>

        <div className="px-3">
          {creating ? (
            <div className="flex animate-bx-in flex-col gap-2 rounded-lg border border-ink-700 bg-ink-850 p-2">
              <input
                autoFocus value={newName} onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') create(); if (e.key === 'Escape') setCreating(false) }}
                placeholder="Client or project name" aria-label="Client or project name" className={inputCls}
              />
              <div className="flex items-center gap-1.5">
                <Button variant="primary" size="sm" className="flex-1" onClick={create} disabled={!newName.trim()}>Create project</Button>
                <Button variant="ghost" size="sm" className="w-7 px-0" onClick={() => setCreating(false)} aria-label="Cancel"><X className="size-4" /></Button>
              </div>
              <div className="flex items-center gap-1.5 px-0.5 text-[11px] text-gray-500"><Kbd>Enter</Kbd> create <Kbd>Esc</Kbd> cancel</div>
            </div>
          ) : (
            <Button className="w-full justify-start" icon={<Plus className="size-4 text-mint-400" />} onClick={() => setCreating(true)}>
              New client project
            </Button>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between px-5 text-[11.5px] font-medium text-gray-500">
          <span>Projects</span>
          {projects.length > 0 && <span className="font-mono text-[10.5px] text-gray-600">{projects.length}</span>}
        </div>
        <nav aria-label="Projects" className="mt-1.5 flex-1 space-y-px overflow-y-auto px-2 pb-3">
          {projects.length === 0 && <p className="px-3 py-2 text-[12.5px] leading-relaxed text-gray-500">No projects yet. Create your first client project.</p>}
          {projects.map((p) => {
            const active = project?.id === p.id
            return (
              <div key={p.id} className={`group relative flex items-center rounded-md transition-colors ${active ? 'bg-ink-800' : 'hover:bg-ink-850'}`}>
                <button
                  onClick={() => open(p.id)} aria-current={active ? 'page' : undefined}
                  className="flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-md pl-2 pr-16 text-left cursor-pointer"
                >
                  <span className={`grid size-5 shrink-0 place-items-center rounded-[5px] border text-[10.5px] font-semibold ${
                    active ? 'border-mint-400/30 bg-mint-400/12 text-mint-300' : 'border-ink-700 bg-ink-850 text-gray-400'}`}>
                    {p.name.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <span className={`truncate text-[13px] ${active ? 'font-medium text-gray-50' : 'text-gray-300 group-hover:text-gray-100'}`}>{p.name}</span>
                </button>
                <span className="pointer-events-none absolute right-2.5 text-[11px] text-gray-500 transition-opacity group-hover:opacity-0 group-focus-within:opacity-0">{p.stage}</span>
                <button
                  onClick={() => remove(p.id, p.name)} aria-label={`Delete ${p.name}`} title="Delete project"
                  className="absolute right-1 grid size-6 place-items-center rounded-md text-gray-500 opacity-0 transition hover:bg-red-500/10 hover:text-red-300 group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-ink-800 p-2">
          <button
            onClick={() => setShowSettings(true)}
            className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] text-gray-300 transition-colors hover:bg-ink-800 hover:text-gray-50 cursor-pointer"
          >
            <Cog className="size-4 text-gray-500" /> Settings
            <span className={`ml-auto flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              aiReady ? 'border-mint-400/20 text-mint-300' : 'border-amber-400/25 text-amber-300'}`}>
              <span className={`size-1.5 rounded-full ${aiReady ? 'bg-mint-400' : 'bg-amber-400'}`} />
              {aiReady ? 'AI ready' : 'No AI key'}
            </span>
          </button>
        </div>
      </aside>

      {/* ---------- Main ---------- */}
      <main className="flex min-w-0 flex-1 flex-col">
        {ctx ? (
          <>
            <header className="flex h-14 shrink-0 select-none items-center gap-5 border-b border-ink-800 bg-ink-950 px-5">
              <div className="flex min-w-0 items-center gap-2 text-[13px]">
                <span className="hidden text-gray-500 xl:inline">Projects</span>
                <span className="hidden text-gray-600 xl:inline">/</span>
                <h1 className="max-w-[240px] truncate font-medium text-gray-50">{ctx.project.name}</h1>
              </div>
              <span aria-hidden className="h-5 w-px bg-ink-700" />
              <Stepper project={ctx.project} tab={tab} onSelect={setTab} />
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {tab === 'client' && <ClientTab {...ctx} />}
              {tab === 'brief' && <BriefTab {...ctx} />}
              {tab === 'directions' && <DirectionsTab {...ctx} />}
              {tab === 'editor' && <EditorTab {...ctx} />}
              {tab === 'export' && <ExportTab {...ctx} />}
            </div>
          </>
        ) : (
          <Welcome
            mood={creating ? 'happy' : 'idle'}
            aiReady={settings ? aiReady : true}
            onCreate={() => setCreating(true)}
            onSettings={() => setShowSettings(true)}
          />
        )}
      </main>

      {showSettings && (
        <SettingsDialog
          onClose={() => setShowSettings(false)}
          onSaved={(s) => setSettings(s)}
          toast={toast}
        />
      )}

      {toastMsg && (
        <div
          key={toastMsg.msg} role={toastMsg.kind === 'error' ? 'alert' : 'status'}
          className="fixed bottom-5 left-1/2 z-50 w-max max-w-[min(560px,calc(100vw-2rem))] -translate-x-1/2"
        >
          <div className={`flex animate-bx-in items-start gap-2.5 rounded-xl border bg-ink-850 py-2.5 pl-3.5 pr-2 text-[13px] leading-snug text-gray-100 shadow-xl ${
            toastMsg.kind === 'error' ? 'border-red-500/30' : 'border-ink-700'}`}>
            {toastMsg.kind === 'error'
              ? <CircleAlert className="mt-px size-4 shrink-0 text-red-400" />
              : <CircleCheck className="mt-px size-4 shrink-0 text-mint-400" />}
            <span className="flex-1 py-px">{toastMsg.msg}</span>
            <button onClick={() => setToastMsg(null)} aria-label="Close" className="-my-0.5 grid size-6 shrink-0 place-items-center rounded-md text-gray-500 hover:bg-ink-700 hover:text-gray-100 cursor-pointer">
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- Header stepper: numbered steps with done / active / available / locked states ---------- */
const Stepper = ({ project, tab, onSelect }: { project: Project; tab: Tab; onSelect: (t: Tab) => void }) => {
  const current = STEPS.findIndex((s) => s.id === tab)
  return (
    <ol aria-label="Project steps" className="flex min-w-0 items-center">
      {STEPS.map((s, i) => {
        const enabled = stepEnabled(project, s.id)
        const active = tab === s.id
        const done = !active && enabled && (stepCompleted(project, s.id) || i < current)
        const prevDone = i > 0 && stepCompleted(project, STEPS[i - 1].id)
        const locked = !enabled
        return (
          <li key={s.id} className="flex items-center">
            {i > 0 && <span aria-hidden className={`mx-1 h-px w-4 2xl:w-6 ${prevDone ? 'bg-mint-400/40' : 'bg-ink-700'}`} />}
            <button
              disabled={locked} onClick={() => onSelect(s.id)}
              aria-current={active ? 'step' : undefined}
              title={locked ? 'Finish the previous step first' : undefined}
              className={`flex h-8 items-center gap-2 rounded-md pl-1.5 pr-2.5 text-[13px] font-medium transition-colors ${
                active ? 'bg-ink-800 text-gray-50 shadow-[inset_0_0_0_1px_var(--color-ink-700)]'
                  : locked ? 'cursor-not-allowed text-gray-600'
                    : 'cursor-pointer text-gray-400 hover:bg-ink-850 hover:text-gray-100'}`}
            >
              <span className={`grid size-5 place-items-center rounded-full font-mono text-[10.5px] font-medium ${
                active ? 'bg-mint-400 text-ink-950'
                  : done ? 'bg-mint-400/12 text-mint-300 ring-1 ring-inset ring-mint-400/30'
                    : locked ? 'border border-dashed border-ink-600 text-gray-600'
                      : 'text-gray-300 ring-1 ring-inset ring-ink-600'}`}>
                {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className="whitespace-nowrap">{s.label}</span>
              {done && <span className="sr-only">(done)</span>}
              {locked && <span className="sr-only">(locked)</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Welcome screen (no project open) ---------- */
const Welcome = ({ mood, aiReady, onCreate, onSettings }: {
  mood: 'idle' | 'happy'; aiReady: boolean; onCreate: () => void; onSettings: () => void
}) => (
  <div className="relative h-full overflow-y-auto">
    <div aria-hidden className="bx-grid-bg pointer-events-none absolute inset-0" />
    <div className="relative mx-auto flex min-h-full w-full max-w-[820px] flex-col items-center justify-center px-8 py-14 text-center">
      <Mascot size={112} mood={mood} title="Brix, the Brixmint mascot" />
      <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-[11.5px] font-medium text-gray-400">
        <span className="size-1.5 rounded-full bg-mint-400" />
        AI studio for WordPress + Elementor
      </div>
      <h2 className="mt-4 font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] text-gray-50 2xl:text-[46px]">
        Brief in. Elementor site out.
      </h2>
      <p className="mt-3.5 max-w-[540px] text-[15px] leading-relaxed text-gray-400">
        Add a client's logo, photos and documents. Brixmint writes the content, designs two premium homepage directions and exports native Elementor templates.
      </p>
      <div className="mt-7 flex gap-2.5">
        <Button variant="primary" size="lg" icon={<Plus className="size-4" />} onClick={onCreate}>New client project</Button>
        <Button size="lg" icon={<Cog className="size-4" />} onClick={onSettings}>Settings</Button>
      </div>
      {!aiReady && (
        <button onClick={onSettings} className="mt-4 rounded-md px-2 py-1 text-[12.5px] text-amber-300/90 underline-offset-4 hover:text-amber-200 hover:underline cursor-pointer">
          Connect a free Gemini key in Settings to turn on the AI
        </button>
      )}

      <ol className="mt-12 grid w-full grid-cols-5 divide-x divide-ink-700 overflow-hidden rounded-xl border border-ink-700 bg-ink-900/80 text-left backdrop-blur-sm">
        {STEPS.map((s, i) => (
          <li key={s.id} className="p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-gray-500">{String(i + 1).padStart(2, '0')}</span>
              <s.icon className="size-3.5 text-gray-500" />
            </div>
            <div className="mt-4 text-[13px] font-medium text-gray-100">{s.label}</div>
            <div className="mt-0.5 text-[12px] leading-snug text-gray-500">{s.hint}</div>
          </li>
        ))}
      </ol>
    </div>
  </div>
)
