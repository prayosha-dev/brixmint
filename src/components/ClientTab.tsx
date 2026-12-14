import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, FileText, ImagePlus, Sparkles, Trash2, Upload, Wand2 } from 'lucide-react'
import type { Ctx } from '../App.tsx'
import { api, type ClientInfo, type FileItem, type Project } from '../lib/api.ts'
import { cleanLogo } from '../lib/logo.ts'
import { Button, Card, Field, Thinking, inputCls } from './ui.tsx'

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export const ClientTab = ({ project, setProject, settings, goTo, toast, openSettings }: Ctx) => {
  const [client, setClient] = useState<ClientInfo>(project.client)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState<'' | 'analyze' | 'demo'>('')
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const saveTimer = useRef<number | undefined>(undefined)

  useEffect(() => { setClient(project.client) }, [project.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch: Partial<ClientInfo>) => {
    const next = { ...client, ...patch }
    setClient(next)
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => api.update(project.id, { client: next }).then(setProject).catch((e) => toast(e.message)), 500)
  }

  // A JPG/PNG logo usually has a white box around it: remove it once, automatically.
  const fixLogo = async (p: Project) => {
    setProject(p)
    const logo = p.files.find((f) => f.kind === 'logo')
    if (!logo || !/^image\/(jpeg|png|webp)$/.test(logo.mime) || logo.name.endsWith('-clean.png')) return
    try {
      const png = await cleanLogo(`/files/${p.id}/${encodeURIComponent(logo.name)}`)
      if (!png) return
      setProject(await api.replaceFile(p.id, logo.name, png))
      toast('Logo background removed and trimmed.', 'ok')
    } catch { /* keep the original logo */ }
  }

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return
    setUploading(true)
    try {
      await fixLogo(await api.upload(project.id, files))
      toast(`${files.length} file${files.length > 1 ? 's' : ''} added.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const run = async (kind: 'analyze' | 'demo') => {
    window.clearTimeout(saveTimer.current)
    setBusy(kind)
    try {
      await api.update(project.id, { client })
      const p = kind === 'analyze' ? await api.analyze(project.id) : await api.demo(project.id)
      setProject(p)
      goTo('brief')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const hasAI = settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter
  const images = project.files.filter((f) => f.kind === 'image' || f.kind === 'logo' || f.kind === 'reference')
  const docs = project.files.filter((f) => f.kind === 'doc' || f.kind === 'other')

  const FileCard = ({ f }: { f: FileItem }) => (
    <div className="group relative overflow-hidden rounded-xl border border-ink-700 bg-ink-850">
      {f.mime.startsWith('image/') ? (
        <div className={`aspect-[4/3] ${f.kind === 'logo' ? 'bg-[repeating-conic-gradient(#2a2f3a_0_25%,#222630_0_50%)] bg-[length:16px_16px] p-3' : ''}`}>
          <img src={`/files/${project.id}/${encodeURIComponent(f.name)}`} alt={f.original} className={`size-full ${f.kind === 'logo' ? 'object-contain' : 'object-cover'}`} loading="lazy" />
        </div>
      ) : (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 p-3 text-center">
          <FileText className="size-8 text-mint-400" />
          <span className="text-[11px] text-gray-400">{f.text ? (f.text.startsWith('[Could not') ? 'Could not read text' : `${f.text.length.toLocaleString()} characters read`) : 'No text'}</span>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-ink-700 px-2.5 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium text-gray-200" title={f.original}>{f.original}</div>
          <div className="text-[11px] text-gray-500">{kb(f.size)}</div>
        </div>
        {f.mime.startsWith('image/') && (
          <select
            aria-label="File type" value={f.kind}
            onChange={async (e) => { try { await fixLogo(await api.setKind(project.id, f.name, e.target.value as FileItem['kind'])) } catch (err) { toast((err as Error).message) } }}
            className="rounded-md border border-ink-700 bg-ink-900 px-1.5 py-1 text-[11px] text-gray-300 cursor-pointer"
          >
            <option value="logo">Logo</option>
            <option value="image">Photo</option>
            <option value="reference">Design ref</option>
          </select>
        )}
        <button aria-label={`Remove ${f.original}`} onClick={async () => setProject(await api.removeFile(project.id, f.name))} className="rounded-md p-1 text-gray-500 hover:bg-red-500/10 hover:text-red-300 cursor-pointer">
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {f.kind === 'logo' && <span className="absolute left-2 top-2 rounded-md bg-mint-400 px-1.5 py-0.5 text-[10px] font-bold text-ink-950">LOGO</span>}
      {f.kind === 'reference' && <span className="absolute left-2 top-2 rounded-md bg-violet-300 px-1.5 py-0.5 text-[10px] font-bold text-ink-950" title="Used for style only, never placed on the site">DESIGN REF</span>}
    </div>
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Client details & files</h2>
        <p className="mt-1 text-gray-400">Give Brixmint everything you have. The more real info, the better the design and copy.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        <Card className="space-y-4 p-6">
          <Field label="Business name"><input className={inputCls} value={client.business} onChange={(e) => update({ business: e.target.value })} placeholder="e.g. Pawfect Stay" /></Field>
          <Field label="Current website (optional)" hint="Brixmint reads the text from this site to reuse real facts.">
            <input className={inputCls} value={client.website} onChange={(e) => update({ website: e.target.value })} placeholder="https://…" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Location"><input className={inputCls} value={client.location} onChange={(e) => update({ location: e.target.value })} placeholder="City, State" /></Field>
            <Field label="Phone"><input className={inputCls} value={client.phone} onChange={(e) => update({ phone: e.target.value })} /></Field>
          </div>
          <Field label="Email"><input className={inputCls} value={client.email} onChange={(e) => update({ email: e.target.value })} /></Field>
          <Field label="Reference sites you like (optional)" hint="Style inspiration only. Brixmint never copies their text or images.">
            <input className={inputCls} value={client.references} onChange={(e) => update({ references: e.target.value })} placeholder="https://… , https://…" />
          </Field>
          <Field label="Your brief / notes" hint="Brand colours, fonts, must-have sections, special features, tone…">
            <textarea rows={6} className={inputCls} value={client.notes} onChange={(e) => update({ notes: e.target.value })}
              placeholder="e.g. Premium, modern redesign. Brand colours: Pink Porky #E8838F, Wood Bark #2B211C… Keep the logo. Sections: services, prices, stay requirements, gallery, FAQ." />
          </Field>
          <Field label="Elementor version on the client site">
            <div className="grid grid-cols-2 gap-2">
              {(['pro', 'free'] as const).map((m) => (
                <button key={m} onClick={() => update({ mode: m })}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm transition cursor-pointer ${client.mode === m ? 'border-mint-400/70 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:border-ink-600'}`}>
                  <div className="font-semibold">{m === 'pro' ? 'Elementor Pro' : 'Free Elementor'}</div>
                  <div className="text-xs opacity-80">{m === 'pro' ? 'Price tables, carousel, nav menu' : 'Free widgets only'}</div>
                </button>
              ))}
            </div>
          </Field>
        </Card>

        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); uploadFiles([...e.dataTransfer.files]) }}
            onClick={() => input.current?.click()}
            role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${drag ? 'border-mint-400 bg-mint-400/10' : 'border-ink-700 bg-ink-900 hover:border-ink-600'}`}
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-ink-800 text-mint-400">{uploading ? <Upload className="size-6 animate-bounce" /> : <ImagePlus className="size-6" />}</div>
            <div>
              <div className="font-semibold text-white">{uploading ? 'Uploading…' : 'Drop files here or click to choose'}</div>
              <div className="mt-1 text-[13px] text-gray-400">Logo (SVG/PNG), as many photos as you like, PDF, Word (.docx), TXT. No limit on number of files.</div>
            </div>
            <input ref={input} type="file" multiple hidden accept="image/*,.pdf,.docx,.txt,.md,.csv" onChange={(e) => { uploadFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
          </div>

          {images.length > 0 && (
            <div>
              <div className="mb-2 text-[13px] font-semibold text-gray-300">Logo & photos ({images.length})</div>
              <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">{images.map((f) => <FileCard key={f.name} f={f} />)}</div>
              {!images.some((f) => f.kind === 'logo') && <p className="mt-2 text-xs text-amber-300">Tip: set one image to "Logo" so Brixmint uses it in the header and matches its colours.</p>}
              <p className="mt-2 text-xs text-gray-500"><b className="text-gray-400">Photo</b> = can be used on the site. <b className="text-gray-400">Design ref</b> = screenshots or designs you like; used for style only, never placed on the site. The AI also moves screenshots to Design ref by itself.</p>
            </div>
          )}
          {docs.length > 0 && (
            <div>
              <div className="mb-2 text-[13px] font-semibold text-gray-300">Documents ({docs.length})</div>
              <div className="grid grid-cols-3 gap-3 xl:grid-cols-4">{docs.map((f) => <FileCard key={f.name} f={f} />)}</div>
            </div>
          )}
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          {busy === 'analyze' ? (
            <Thinking label="Reading your files and writing the brief + homepage copy… (free AI can take 20–90 seconds)" />
          ) : (
            <>
              <div className="flex items-center gap-2 font-semibold text-white"><Sparkles className="size-4 text-mint-400" /> Next: let the AI analyse everything</div>
              <p className="text-[13px] text-gray-400">
                {hasAI ? 'Uses about 1 AI request.' : <>No AI key yet. <button onClick={openSettings} className="text-mint-300 underline cursor-pointer">Add your free Gemini key</button> or try the demo.</>}
              </p>
            </>
          )}
        </div>
        <Button icon={<Wand2 className="size-4" />} loading={busy === 'demo'} disabled={!!busy} onClick={() => run('demo')}>Use demo content</Button>
        <Button variant="primary" size="lg" icon={<CheckCircle2 className="size-5" />} loading={busy === 'analyze'} disabled={!!busy || !hasAI} onClick={() => run('analyze')}>
          Analyse with AI
        </Button>
      </Card>
    </div>
  )
}
