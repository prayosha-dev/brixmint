import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUp, Blocks, Code2, ExternalLink, ImagePlus, Layers, Laptop, MessageSquare, Monitor, MousePointerClick, Paintbrush,
  FileText, Plus, RefreshCw, Send, Smartphone, Sparkles, Tablet, Trash2, Undo2, X,
} from 'lucide-react'
import type { Ctx } from '../App.tsx'
import { api } from '../lib/api.ts'
import { type Brand, type DesignSpec, type Section, type SectionStyle, FONTS, HERO_VARIANTS, pageSlug, pageView, sectionColors, withPage } from '../../shared/spec.ts'
import { elementorAiPrompt, sectionWidgetCode } from '../../shared/sectionTools.ts'
import { brandLook, renderHtml } from '../../shared/render.ts'
import { Button, Thinking, inputCls } from './ui.tsx'
import { DEVICE_WIDTH, type Device, PreviewFrame } from './PreviewFrame.tsx'

const LABEL: Record<string, string> = {
  hero: 'Hero', marquee: 'Scrolling strip', about: 'About', services: 'Services', steps: 'How it works', checklist: 'Checklist',
  pricing: 'Prices', stats: 'Numbers', testimonials: 'Reviews', gallery: 'Gallery', faq: 'FAQ', cta: 'Call to action', contact: 'Contact',
  pagehero: 'Page header', richtext: 'Text',
}
const PAGE_CHOICES = ['About', 'Services', 'Contact', 'Privacy Policy', 'Terms & Conditions']
const SUGGESTIONS = [
  'Make the hero background darker and more premium',
  'Make the whole design feel more premium',
  'Rewrite all headlines to be shorter and punchier',
  'Add a "How it works" section with 3 steps after services',
  'Use a softer, rounder style for cards and buttons',
]

// Set a value inside the spec by a dotted path like "page.sections.2.title".
const setAtPath = (spec: DesignSpec, path: string, value: string): DesignSpec => {
  const next = structuredClone(spec) as unknown as Record<string, unknown>
  const keys = path.split('.')
  let cur: Record<string, unknown> = next
  for (const k of keys.slice(0, -1)) {
    if (cur[k] === undefined || cur[k] === null) cur[k] = {}
    cur = cur[k] as Record<string, unknown>
  }
  cur[keys[keys.length - 1]] = value
  return next as unknown as DesignSpec
}

export const EditorTab = ({ project, setProject, goTo, toast, settings }: Ctx) => {
  // `full` is the whole site; `spec` is the page open in the editor (homepage or an inner page).
  const [full, setFull] = useState<DesignSpec | undefined>(project.spec)
  const [pageId, setPageId] = useState('')
  const [pagesOpen, setPagesOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  const [pagesBusy, setPagesBusy] = useState(false)
  const [device, setDevice] = useState<Device>('desktop')
  const [panel, setPanel] = useState<'chat' | 'sections' | 'style'>('chat')
  const [selected, setSelected] = useState<string>('')
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  const [imgBusy, setImgBusy] = useState('')
  const frameWin = useRef<Window | null>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const chatEnd = useRef<HTMLDivElement>(null)

  useEffect(() => { setFull(project.spec); setPageId('') }, [project.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const spec = useMemo(() => (full ? pageView(full, full.pages.some((x) => x.id === pageId) ? pageId : '') : undefined), [full, pageId])
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }) }, [project.chat.length, sending])

  const html = useMemo(() => (spec ? renderHtml(spec, { assetBase: `/files/${project.id}`, editable: true }) : ''), [spec, project.id])

  // Local edits show instantly; saving to disk is debounced. `view` is the open page; it is merged back into the site.
  const change = useCallback((view: DesignSpec) => {
    if (!full) return
    const next = withPage(full, pageId, view)
    setFull(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      api.saveSpec(project.id, next).then(setProject).catch((e) => toast(e.message))
    }, 600)
  }, [full, pageId, project.id, setProject, toast])

  const highlight = useCallback((id: string, scroll = false) => {
    frameWin.current?.postMessage({ type: 'bx-highlight', id }, '*')
    if (scroll && id) frameWin.current?.postMessage({ type: 'bx-scroll', id }, '*')
  }, [])
  useEffect(() => { highlight(selected) }, [selected, highlight])

  const onMessage = useCallback((d: { type: string; [k: string]: unknown }) => {
    if (d.type === 'bx-select') setSelected(String(d.id))
    if (d.type === 'bx-edit' && spec) {
      const path = String(d.path)
      const value = String(d.value)
      if (path) change(setAtPath(spec, path, value))
    }
  }, [spec, change])

  if (!spec || !full) return null
  const sections = spec.page.sections
  const openPage = (id: string) => { setPageId(id); setSelected('') }
  const suggested = [...new Set([...PAGE_CHOICES, ...(project.brief?.pages ?? []).map((x) => x.trim()).filter((x) => x && !/^home/i.test(x))])]
    .filter((t) => !full.pages.some((x) => x.slug === pageSlug(t))).slice(0, 10)
  const createPages = async () => {
    const titles = [...picked, ...custom.split(',').map((x) => x.trim()).filter(Boolean)]
    if (!titles.length) return
    window.clearTimeout(saveTimer.current)
    setPagesBusy(true)
    try {
      await api.saveSpec(project.id, full)
      const p = await api.addPages(project.id, titles)
      setProject(p)
      setFull(p.spec)
      setPagesOpen(false); setPicked([]); setCustom('')
      const first = p.spec?.pages.find((x) => x.slug === pageSlug(titles[0]!))
      if (first) openPage(first.id)
      toast(`${titles.length === 1 ? 'Page' : 'Pages'} created.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setPagesBusy(false)
    }
  }
  const deletePage = async () => {
    const pg = full.pages.find((x) => x.id === pageId)
    if (!pg || !window.confirm(`Delete the "${pg.title}" page? You can undo this.`)) return
    window.clearTimeout(saveTimer.current)
    try {
      await api.saveSpec(project.id, full)
      const p = await api.removePage(project.id, pg.id)
      setProject(p)
      setFull(p.spec)
      openPage('')
    } catch (e) {
      toast((e as Error).message)
    }
  }
  const selSection = sections.find((s) => s.id === selected)

  const send = async (text = msg) => {
    const m = text.trim()
    if (!m || sending) return
    window.clearTimeout(saveTimer.current)
    setSending(true)
    setMsg('')
    try {
      await api.saveSpec(project.id, full)
      const p = await api.chat(project.id, m, selected || undefined, pageId || undefined)
      setProject(p)
      setFull(p.spec)
    } catch (e) {
      toast((e as Error).message)
      setMsg(m)
    } finally {
      setSending(false)
    }
  }

  const undo = async () => {
    window.clearTimeout(saveTimer.current)
    try {
      const p = await api.undo(project.id)
      setProject(p)
      setFull(p.spec)
    } catch (e) {
      toast((e as Error).message)
    }
  }

  const move = (i: number, dir: -1 | 1) => {
    const list = [...sections]
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    change({ ...spec, page: { ...spec.page, sections: list } })
  }
  const removeSection = (i: number) => {
    if (!window.confirm(`Remove the "${LABEL[sections[i].type]}" section? You can undo this.`)) return
    change({ ...spec, page: { ...spec.page, sections: sections.filter((_, k) => k !== i) } })
  }
  // Section-only look (never touches the brand colours).
  const setStyle = (id: string, patch: Partial<SectionStyle> | null) => change({
    ...spec,
    page: {
      ...spec.page,
      sections: sections.map((s): Section => {
        if (s.id !== id) return s
        if (!patch) return { ...s, style: undefined }
        const st = Object.fromEntries(Object.entries({ ...s.style, ...patch }).filter(([, v]) => v !== undefined && v !== '')) as SectionStyle
        return { ...s, style: Object.keys(st).length ? st : undefined }
      }),
    },
  })
  const findPhotos = async (sectionId?: string, replace = false) => {
    window.clearTimeout(saveTimer.current)
    setImgBusy(sectionId ? (replace ? `r${sectionId}` : sectionId) : 'all')
    try {
      await api.saveSpec(project.id, full)
      const p = await api.images(project.id, sectionId, replace)
      setProject(p)
      setFull(p.spec)
      toast(sectionId ? 'New photos added to this section.' : 'Photos added to the empty sections.', 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setImgBusy('')
    }
  }
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(`${what} copied.`, 'ok')
    } catch {
      toast('Could not copy. Your browser blocked the clipboard.')
    }
  }
  const imageBase = (settings?.imageBaseUrl || '').replace(/\/+$/, '')

  const setBrand = (patch: Partial<Brand>) => change({ ...spec, brand: { ...spec.brand, ...patch } })
  const setColor = (k: keyof Brand['colors'], v: string) => setBrand({ colors: { ...spec.brand.colors, [k]: v } })

  const tabBtn = (id: typeof panel, icon: React.ReactNode, label: string) => (
    <button onClick={() => setPanel(id)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-semibold transition cursor-pointer ${panel === id ? 'bg-ink-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
      {icon}{label}
    </button>
  )

  return (
    <div className="flex h-full min-h-0">
      {/* Preview */}
      <div className="flex min-w-0 flex-1 flex-col bg-ink-950">
        <div className="flex items-center gap-2 border-b border-ink-800 px-4 py-2.5">
          <div className="flex rounded-xl border border-ink-700 bg-ink-900 p-1">
            {([['desktop', Monitor], ['tablet', Tablet], ['mobile', Smartphone]] as const).map(([d, Icon]) => (
              <button key={d} onClick={() => setDevice(d)} aria-label={`${d} view`} title={`${d} (${DEVICE_WIDTH[d]}px)`}
                className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${device === d ? 'bg-ink-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <span className="text-xs text-gray-500">{DEVICE_WIDTH[device]}px</span>
          <span className="ml-3 hidden items-center gap-1.5 text-xs text-gray-500 xl:flex"><MousePointerClick className="size-3.5" /> Click a section to select · double-click text to edit</span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="ghost" icon={<Undo2 className="size-4" />} onClick={undo} disabled={!project.history.length}>Undo</Button>
            <a href={`/preview/${project.id}${pageId ? `?page=${full.pages.find((x) => x.id === pageId)?.slug ?? ''}` : ''}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-gray-300 hover:bg-ink-800">
              <ExternalLink className="size-4" /> Full preview
            </a>
            <Button size="sm" variant="primary" icon={<Blocks className="size-4" />} onClick={() => goTo('export')}>Export</Button>
          </div>
        </div>
        {/* Pages */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-ink-800 px-4 py-2" role="tablist" aria-label="Pages">
          <FileText className="mr-1 size-4 shrink-0 text-gray-500" />
          {[{ id: '', title: 'Home', kind: 'page' }, ...full.pages].map((pg) => (
            <button key={pg.id || 'home'} role="tab" aria-selected={pageId === pg.id} onClick={() => openPage(pg.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition cursor-pointer ${pageId === pg.id ? 'bg-mint-400/15 text-mint-200' : pg.kind === 'legal' ? 'text-gray-500 hover:bg-ink-800 hover:text-gray-300' : 'text-gray-400 hover:bg-ink-800 hover:text-gray-200'}`}>
              {pg.title}
            </button>
          ))}
          <button onClick={() => { setPicked(suggested.filter((t) => PAGE_CHOICES.includes(t))); setPagesOpen(true) }}
            className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-lg border border-dashed border-ink-600 px-2.5 py-1.5 text-[13px] font-semibold text-gray-400 transition hover:border-mint-400/50 hover:text-mint-200 cursor-pointer">
            <Plus className="size-3.5" /> Add pages
          </button>
          {pageId && (
            <button onClick={deletePage} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] text-gray-500 hover:bg-ink-800 hover:text-red-300 cursor-pointer">
              <Trash2 className="size-3.5" /> Delete page
            </button>
          )}
        </div>
        {pageId && full.pages.find((x) => x.id === pageId)?.kind === 'legal' && (
          <div className="border-b border-ink-800 bg-amber-400/5 px-4 py-2 text-[12px] text-amber-200/80">
            Template text, not legal advice. Have it checked for this business before the site goes live.
          </div>
        )}
        {pagesOpen && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && !pagesBusy && setPagesOpen(false)}>
            <div className="w-full max-w-md rounded-2xl border border-ink-700 bg-ink-900 p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="add-pages-title">
              <div className="flex items-center justify-between">
                <h2 id="add-pages-title" className="text-lg font-semibold text-white">Add pages</h2>
                <button onClick={() => setPagesOpen(false)} disabled={pagesBusy} aria-label="Close" className="rounded-lg p-1 text-gray-400 hover:bg-ink-800 hover:text-white cursor-pointer"><X className="size-4" /></button>
              </div>
              <p className="mt-1 text-[13px] text-gray-400">Pages use the same design. The AI writes About, Services and Contact; Privacy and Terms come from a template with the client's details.</p>
              <div className="mt-4 grid gap-1.5">
                {suggested.length ? suggested.map((t) => (
                  <label key={t} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[14px] text-gray-200 hover:bg-ink-800 cursor-pointer">
                    <input type="checkbox" className="accent-mint-400" checked={picked.includes(t)} onChange={(e) => setPicked(e.target.checked ? [...picked, t] : picked.filter((x) => x !== t))} />
                    {t}
                  </label>
                )) : <p className="text-[13px] text-gray-500">All suggested pages are already added.</p>}
              </div>
              <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other pages, comma separated (e.g. Gallery, Team)" className={`${inputCls} mt-3`} />
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setPagesOpen(false)} disabled={pagesBusy}>Cancel</Button>
                <Button variant="primary" loading={pagesBusy} disabled={!picked.length && !custom.trim()} onClick={createPages} icon={<Plus className="size-4" />}>
                  {pagesBusy ? 'Writing pages…' : 'Create pages'}
                </Button>
              </div>
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1 p-4">
          <PreviewFrame
            title="Design preview" html={html} width={DEVICE_WIDTH[device]} onMessage={onMessage}
            onReady={(w) => { frameWin.current = w; highlight(selected) }}
            className={`h-full rounded-xl ${device === 'desktop' ? 'bg-white' : 'bg-ink-900'}`}
          />
        </div>
      </div>

      {/* Side panel */}
      <aside className="flex w-[390px] shrink-0 flex-col border-l border-ink-800 bg-ink-900">
        <div className="flex gap-1 border-b border-ink-800 p-2">
          {tabBtn('chat', <MessageSquare className="size-4" />, 'AI chat')}
          {tabBtn('sections', <Layers className="size-4" />, 'Sections')}
          {tabBtn('style', <Paintbrush className="size-4" />, 'Style')}
        </div>

        {panel === 'chat' && (
          <>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {project.chat.map((m, i) => (
                <div key={i} className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${m.role === 'user' ? 'ml-auto bg-mint-400/15 text-mint-50' : 'bg-ink-800 text-gray-200'}`}>
                  {m.text}
                </div>
              ))}
              {sending && <Thinking label="Updating the design…" />}
              <div ref={chatEnd} />
            </div>
            <div className="space-y-2 border-t border-ink-800 p-3">
              {!sending && project.chat.length < 3 && (
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.slice(0, 3).map((s) => (
                    <button key={s} onClick={() => send(s)} disabled={!(settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter)}
                      className="rounded-lg border border-ink-700 px-2.5 py-1 text-left text-[12px] text-gray-300 hover:border-mint-400/50 hover:text-white disabled:opacity-40 cursor-pointer">{s}</button>
                  ))}
                </div>
              )}
              {selSection && (
                <div className="flex items-center gap-2 rounded-lg bg-mint-400/10 px-2.5 py-1.5 text-[12px] text-mint-300">
                  Editing: <b>{LABEL[selSection.type]}</b>
                  <button onClick={() => setSelected('')} aria-label="Clear selection" className="ml-auto cursor-pointer"><X className="size-3.5" /></button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={msg} onChange={(e) => setMsg(e.target.value)} rows={2}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                  placeholder={settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter ? (selSection ? `Change the ${LABEL[selSection.type]} section…` : 'Ask for any change…') : 'Add an AI key in Settings to chat'}
                  disabled={!(settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter)}
                  className={`${inputCls} resize-none`}
                />
                <Button variant="primary" className="h-11 w-11 !px-0" aria-label="Send" onClick={() => send()} loading={sending} disabled={!msg.trim()} icon={<Send className="size-4" />} />
              </div>
            </div>
          </>
        )}

        {panel === 'sections' && (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
            {selSection && (() => {
              const idx = sections.findIndex((s) => s.id === selSection.id)
              const col = sectionColors(spec, selSection, idx)
              const st = selSection.style ?? {}
              return (
                <div className="mb-3 space-y-3 rounded-xl border border-mint-400/40 bg-mint-400/[0.06] p-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-mint-300">{LABEL[selSection.type]} section</div>
                    <button onClick={() => setSelected('')} aria-label="Clear selection" className="text-gray-400 hover:text-white cursor-pointer"><X className="size-4" /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([['bg', 'Background', col.bg], ['heading', 'Headings', col.heading], ['text', 'Text', col.text]] as const).map(([k, label, cur]) => (
                      <label key={k} className="flex flex-col items-center gap-1 rounded-lg border border-ink-700 bg-ink-850 p-1.5">
                        <input type="color" value={st[k] ?? cur} onChange={(e) => setStyle(selSection.id, { [k]: e.target.value })} className="h-7 w-full cursor-pointer rounded border-0 bg-transparent" />
                        <span className={`text-[11px] ${st[k] ? 'text-mint-300' : 'text-gray-400'}`}>{label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <select aria-label="Background image" value={st.image?.src ?? ''} className={`${inputCls} !h-8 !py-0 text-[12px] flex-1 min-w-0`}
                      onChange={(e) => setStyle(selSection.id, { image: e.target.value ? { src: e.target.value, alt: '' } : undefined })}>
                      <option value="">No background image</option>
                      {project.files.filter((f) => f.kind === 'image').map((f) => <option key={f.name} value={f.name}>{f.original}</option>)}
                    </select>
                    {(selSection.style) && <Button size="sm" variant="ghost" onClick={() => setStyle(selSection.id, null)}>Reset</Button>}
                  </div>
                  {st.image?.src && (
                    <label className="flex items-center gap-2 text-[12px] text-gray-400">Overlay
                      <input type="range" min={0} max={90} value={st.overlay ?? 55} onChange={(e) => setStyle(selSection.id, { overlay: Number(e.target.value) })} className="flex-1 accent-mint-400" />
                      {st.overlay ?? 55}%
                    </label>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button size="sm" icon={<ImagePlus className="size-3.5" />} loading={imgBusy === selSection.id} onClick={() => findPhotos(selSection.id, false)}>Find photos</Button>
                    <Button size="sm" icon={<RefreshCw className="size-3.5" />} loading={imgBusy === `r${selSection.id}`} onClick={() => findPhotos(selSection.id, true)}>New photos</Button>
                    <Button size="sm" icon={<Sparkles className="size-3.5" />} onClick={() => copy(elementorAiPrompt(spec, selSection.id), 'Elementor AI prompt')}>Elementor AI prompt</Button>
                    <Button size="sm" icon={<Code2 className="size-3.5" />} onClick={() => copy(sectionWidgetCode(spec, selSection.id, imageBase || `${location.origin}/files/${project.id}`), 'HTML widget code')}>HTML widget code</Button>
                  </div>
                  <p className="text-[11px] leading-snug text-gray-500">
                    Colours here change only this section. "Elementor AI prompt": paste into Elementor AI to rebuild this section. "HTML widget code": paste into an Elementor HTML widget (HTML, CSS and animation in one block).
                    {!imageBase && ' Set the WordPress image folder in Export first so images load on your site.'}
                  </p>
                </div>
              )
            })()}
            <p className="px-1 pb-2 text-xs text-gray-500">Click to jump to a section. Use the arrows to reorder.</p>
            {sections.map((s, i) => (
              <div key={s.id}
                className={`group flex items-center gap-2 rounded-xl border px-3 py-2 transition ${selected === s.id ? 'border-mint-400/60 bg-mint-400/10' : 'border-ink-800 bg-ink-850 hover:border-ink-700'}`}>
                <button className="min-w-0 flex-1 text-left cursor-pointer" onClick={() => { setSelected(s.id); highlight(s.id, true) }}>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{i + 1}. {LABEL[s.type]}</div>
                  <div className="truncate text-[13px] text-gray-200">{'title' in s && s.title ? s.title : s.type === 'marquee' ? s.items.join(' · ') : '—'}</div>
                </button>
                <button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-md p-1 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowUp className="size-3.5" /></button>
                <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === sections.length - 1} className="rounded-md p-1 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowDown className="size-3.5" /></button>
                <button aria-label="Remove section" onClick={() => removeSection(i)} className="rounded-md p-1 text-gray-500 hover:bg-red-500/10 hover:text-red-300 cursor-pointer"><Trash2 className="size-3.5" /></button>
              </div>
            ))}
          </div>
        )}

        {panel === 'style' && (
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
            <div>
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Colours</div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(spec.brand.colors) as (keyof Brand['colors'])[]).map((k) => (
                  <label key={k} className="flex items-center gap-2 rounded-xl border border-ink-700 bg-ink-850 px-2 py-1.5">
                    <input type="color" value={spec.brand.colors[k]} onChange={(e) => setColor(k, e.target.value)} className="size-7 cursor-pointer rounded border-0 bg-transparent" />
                    <span className="text-[12px] capitalize text-gray-300">{k}</span>
                    <span className="ml-auto font-mono text-[11px] text-gray-500">{spec.brand.colors[k]}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(['heading', 'body'] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">{k} font</span>
                  <select value={spec.brand.fonts[k]} onChange={(e) => setBrand({ fonts: { ...spec.brand.fonts, [k]: e.target.value } })} className={inputCls}>
                    {FONTS.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">Corner radius: {spec.brand.radius}px</span>
              <input type="range" min={0} max={36} value={spec.brand.radius} onChange={(e) => setBrand({ radius: Number(e.target.value) })} className="accent-mint-400" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">Heading weight: {brandLook(spec.brand).hw}{brandLook(spec.brand).hw <= 400 ? ' (light)' : ''}</span>
              <input type="range" min={300} max={800} step={100} value={brandLook(spec.brand).hw} onChange={(e) => setBrand({ headingWeight: Number(e.target.value) })} className="accent-mint-400" />
            </label>
            {([
              ['Labels above headings', 'labelStyle', ['plain', 'pill', 'caps', 'none'], brandLook(spec.brand).label],
              ['Highlighted words', 'highlightStyle', ['none', 'italic', 'color', 'underline'], brandLook(spec.brand).hl],
              ['Card surface', 'surface', ['solid', 'glass'], spec.brand.surface ?? 'solid'],
            ] as const).map(([label, key, options, current]) => (
              <div key={key}>
                <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">{label}</div>
                <div className="flex gap-1.5">
                  {options.map((o) => (
                    <button key={o} onClick={() => setBrand({ [key]: o } as Partial<Brand>)}
                      className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer ${current === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {([
              ['Buttons', 'buttonShape', ['pill', 'rounded', 'square']],
              ['Card style', 'shadow', ['soft', 'hard', 'none']],
              ['Headings', 'headingCase', ['normal', 'upper']],
            ] as const).map(([label, key, options]) => (
              <div key={key}>
                <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">{label}</div>
                <div className="flex gap-1.5">
                  {options.map((o) => (
                    <button key={o} onClick={() => setBrand({ [key]: o } as Partial<Brand>)}
                      className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer ${spec.brand[key] === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>
                      {o === 'hard' ? 'Outlined' : o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div>
              <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">GSAP motion</div>
              <div className="flex gap-1.5">
                {(['none', 'subtle', 'bold'] as const).map((o) => (
                  <button key={o} onClick={() => change({ ...spec, motion: o })}
                    className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer ${spec.motion === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>{o}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Hero layout</div>
              <div className="grid grid-cols-3 gap-1.5">
                {HERO_VARIANTS.map((o) => {
                  const hero = sections.find((s) => s.type === 'hero')
                  return (
                    <button key={o} disabled={!hero}
                      onClick={() => change({ ...spec, page: { ...spec.page, sections: sections.map((s) => (s.type === 'hero' ? { ...s, variant: o } : s)) } })}
                      className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer ${hero?.type === 'hero' && hero.variant === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>
                      {o === 'fullbleed' ? 'Full' : o === 'immersive' ? 'Cinema' : o === 'centered' ? 'Centred' : o}
                    </button>
                  )
                })}
              </div>
              {(() => {
                const hero = sections.find((s) => s.type === 'hero')
                if (hero?.type === 'hero' && hero.variant !== 'centered' && hero.variant !== 'split') {
                  return (
                    <label className="mt-2 flex flex-col gap-1 text-[13px] text-gray-300">
                      <span>Background video link (.mp4, optional)</span>
                      <input key={hero.video ?? ''} defaultValue={hero.video ?? ''} placeholder="https://videos.pexels.com/…mp4" className={inputCls}
                        onBlur={(e) => {
                          const v = e.target.value.trim()
                          if (v && !/^https:\/\/\S+$/i.test(v)) return
                          change({ ...spec, page: { ...spec.page, sections: sections.map((s) => (s.type === 'hero' ? { ...s, video: v || undefined } : s)) } })
                        }} />
                    </label>
                  )
                }
                if (hero?.type !== 'hero' || hero.variant !== 'centered') return null
                return (
                  <label className="mt-2 flex items-center gap-2 text-[13px] text-gray-300">
                    <input type="checkbox" className="accent-mint-400" checked={Boolean(hero.mockup)}
                      onChange={(e) => change({ ...spec, page: { ...spec.page, sections: sections.map((s) => (s.type === 'hero' ? { ...s, mockup: e.target.checked || undefined } : s)) } })} />
                    Draw an app-screen mockup instead of the hero image
                  </label>
                )
              })()}
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Services / features layout</div>
              <div className="flex gap-1.5">
                {(['grid', 'bento'] as const).map((o) => {
                  const svc = sections.find((s) => s.type === 'services')
                  const cur = svc?.type === 'services' ? svc.layout ?? 'grid' : ''
                  return (
                    <button key={o} disabled={!svc}
                      onClick={() => change({ ...spec, page: { ...spec.page, sections: sections.map((s) => (s.type === 'services' ? { ...s, layout: o === 'bento' ? 'bento' : undefined } : s)) } })}
                      className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer disabled:opacity-40 ${cur === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>
                      {o === 'bento' ? 'Bento (4+ items)' : 'Cards'}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Page theme</div>
              <div className="flex gap-1.5">
                {(['light', 'dark'] as const).map((o) => (
                  <button key={o} onClick={() => change({ ...spec, theme: o })}
                    className={`flex-1 rounded-lg border py-1.5 text-[13px] capitalize transition cursor-pointer ${spec.theme === o ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>{o}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Photos</div>
              <Button size="sm" className="w-full" icon={<ImagePlus className="size-4" />} loading={imgBusy === 'all'} onClick={() => findPhotos()}>Fill empty image spots</Button>
              <p className="mt-1.5 text-[11px] text-gray-500">Finds a matching free photo for every section without one ({settings?.imageMode === 'ai' ? 'AI images' : settings?.hasPexels ? 'Pexels' : 'Openverse; add a Pexels key in Settings for better photos'}).</p>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-gray-500"><Laptop className="size-3.5" /> Style changes are free: no AI request needed.</p>
          </div>
        )}
      </aside>
    </div>
  )
}
