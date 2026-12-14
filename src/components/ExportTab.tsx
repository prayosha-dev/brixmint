import { useEffect, useMemo, useState } from 'react'
import { Blocks, Check, Copy, Database, Download, ExternalLink, FileArchive, FileCode2, MessageCircle, Search } from 'lucide-react'
import type { Ctx } from '../App.tsx'
import { api } from '../lib/api.ts'
import { Button, Card, Field, inputCls } from './ui.tsx'

const CopyBtn = ({ text }: { text: string }) => {
  const [done, setDone] = useState(false)
  return (
    <Button size="sm" variant="ghost" icon={done ? <Check className="size-4 text-mint-400" /> : <Copy className="size-4" />}
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); window.setTimeout(() => setDone(false), 1500) }}>
      {done ? 'Copied' : 'Copy'}
    </Button>
  )
}

export const ExportTab = ({ project, setProject, settings, toast }: Ctx) => {
  const spec = project.spec
  const [mode, setMode] = useState(project.client.mode)
  const [hf, setHf] = useState(true)
  const [acf, setAcfState] = useState<'none' | 'free' | 'pro'>(() => (localStorage.getItem('bx-acf') as 'none' | 'free' | 'pro') || 'none')
  const setAcf = (v: typeof acf) => { setAcfState(v); localStorage.setItem('bx-acf', v) }
  const now = new Date()
  const suggestedBase = project.client.website
    ? `${project.client.website.replace(/\/+$/, '').replace(/^(?!https?:\/\/)/, 'https://')}/wp-content/uploads/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`
    : ''
  const [base, setBase] = useState(settings?.imageBaseUrl || suggestedBase)
  const dir = project.directions?.[project.chosen ?? -1]

  const review = useMemo(() => (settings?.reviewTemplate ?? '')
    .replaceAll('{client}', project.client.business || project.name)
    .replaceAll('{project}', project.name)
    .replaceAll('{design}', dir?.name ?? 'Custom')
    .replaceAll('{fonts}', spec ? `${spec.brand.fonts.heading} + ${spec.brand.fonts.body}` : ''), [settings, project, dir, spec])
  const [reviewText, setReviewText] = useState(review)
  useEffect(() => { setReviewText(review) }, [review])

  if (!spec) return null
  const q = `mode=${mode}&hf=${hf ? 1 : 0}&acf=${acf}&base=${encodeURIComponent(base)}`
  const acfLabel = { none: 'No ACF', free: 'ACF (free)', pro: 'ACF Pro' } as const

  const saveMode = async (m: typeof mode) => {
    setMode(m)
    try { setProject(await api.update(project.id, { client: { ...project.client, mode: m } })) } catch (e) { toast((e as Error).message) }
  }
  const saveBase = async () => { try { await api.saveSettings({ imageBaseUrl: base }) } catch { /* not critical */ } }
  const imageCount = project.files.filter((f) => f.kind === 'image' || f.kind === 'logo').length
  const pages = spec?.pages ?? []

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Export to WordPress</h2>
        <p className="mt-1 text-gray-400">Native Elementor containers and widgets, fully editable by your client.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="space-y-5 p-6">
          <div className="flex items-center gap-2 font-semibold text-white"><FileCode2 className="size-5 text-mint-400" /> Elementor template</div>
          <Field label="Elementor on the client site">
            <div className="grid grid-cols-2 gap-2">
              {(['pro', 'free'] as const).map((m) => (
                <button key={m} onClick={() => saveMode(m)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm transition cursor-pointer ${mode === m ? 'border-mint-400/70 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:border-ink-600'}`}>
                  <div className="font-semibold">{m === 'pro' ? 'Elementor Pro' : 'Free Elementor'}</div>
                  <div className="text-xs opacity-80">{m === 'pro' ? 'Uses Price Table, Testimonial Carousel, Nav Menu' : 'Only free widgets (works everywhere)'}</div>
                </button>
              ))}
            </div>
          </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-700 bg-ink-850 p-3">
            <input type="checkbox" checked={hf} onChange={(e) => setHf(e.target.checked)} className="mt-1 size-4 accent-mint-400" />
            <span>
              <span className="block text-sm font-semibold text-gray-200">Include header &amp; footer</span>
              <span className="block text-xs text-gray-400">Uses the Elementor Canvas layout. Untick if the site already has a Theme Builder header/footer.</span>
            </span>
          </label>
          <Field label="Custom fields (ACF)" hint={acf === 'none' ? 'Plain content, edited in Elementor.' : mode === 'pro'
            ? 'Texts, links and images are connected to ACF fields with Elementor Pro Dynamic Tags. The ZIP includes the field groups to import.'
            : 'Free Elementor has no Dynamic Tags. Use the site kit plugin below: its widgets read the ACF fields.'}>
            <div className="grid grid-cols-3 gap-2">
              {(['none', 'free', 'pro'] as const).map((a) => (
                <button key={a} onClick={() => setAcf(a)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold transition cursor-pointer ${acf === a ? 'border-mint-400/70 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:border-ink-600'}`}>
                  {acfLabel[a]}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Image address on the WordPress site" hint={`Upload the ${imageCount} image(s) in WordPress > Media first. Then Elementor copies them automatically on import. Leave empty to get image placeholders.`}>
            <input className={inputCls} value={base} onChange={(e) => setBase(e.target.value)} onBlur={saveBase} placeholder="https://clientsite.com/wp-content/uploads/2026/12" />
          </Field>
          <div className="flex flex-wrap gap-3">
            <a href={`/api/projects/${project.id}/export/elementor-zip?${q}`} onClick={saveBase}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-mint-400 px-6 text-[15px] font-semibold text-ink-950 shadow-[0_8px_24px_-10px_rgba(52,211,153,.7)] hover:bg-mint-300">
              <FileArchive className="size-5" /> Download ZIP ({pages.length ? `${pages.length + 1} pages` : 'JSON'} + images + steps)
            </a>
            <a href={`/api/projects/${project.id}/export/elementor?${q}`} onClick={saveBase}
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-5 text-sm font-semibold text-gray-100 hover:bg-ink-700">
              <Download className="size-4" /> {pages.length ? 'Home JSON' : 'JSON only'}
            </a>
          </div>
          {pages.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-gray-400">
              <span>One page only:</span>
              {pages.map((pg) => (
                <a key={pg.id} href={`/api/projects/${project.id}/export/elementor?${q}&page=${pg.slug}`} onClick={saveBase} className="font-semibold text-mint-300 hover:text-mint-200 hover:underline">{pg.title}</a>
              ))}
            </div>
          )}
          <ol className="list-decimal space-y-1.5 rounded-xl bg-ink-850 p-4 pl-9 text-[13px] text-gray-300">
            <li>WordPress → <b>Media → Add New</b>: upload the images from the ZIP's <code>images</code> folder.</li>
            <li><b>Templates → Saved Templates → Import Templates</b>: choose the <code>.json</code> file.</li>
            <li>Create a page → <b>Edit with Elementor</b> → folder icon → <b>My Templates</b> → Insert.{pages.length > 0 && <> Do this for each page, using the slugs {pages.map((pg) => `/${pg.slug}/`).join(', ')}.</>}</li>
            <li>Paste the SEO title and description below into Yoast or Rank Math.</li>
          </ol>
        </Card>

        <Card className="space-y-4 p-6 lg:col-start-1">
          <div className="flex items-center gap-2 font-semibold text-white"><Blocks className="size-5 text-mint-400" /> Site kit: custom Elementor widgets</div>
          <p className="text-sm text-gray-400">
            A WordPress plugin made from this design: one Elementor widget for every section, plus Header and Footer.
            Each widget has all its texts, images, lists and colours as normal Elementor controls, the same design and GSAP motion, and the images built in.
            Works with free Elementor and Elementor Pro.
          </p>
          <ul className="grid gap-2 text-[13px] text-gray-300 sm:grid-cols-2">
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint-400" /> No image upload or image address needed</li>
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint-400" /> Template that places the widgets in order</li>
            <li className="flex gap-2"><Database className="mt-0.5 size-4 shrink-0 text-mint-400" /> {acf === 'none' ? 'Choose ACF above to add custom fields' : acf === 'pro' ? 'ACF Pro: repeaters + "Site settings" page' : 'ACF (free): numbered fields on the homepage'}</li>
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-mint-400" /> {hf ? 'Includes the Header and Footer widgets' : 'Without header and footer (ticked off above)'}</li>
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <a href={`/api/projects/${project.id}/export/kit?acf=${acf}&hf=${hf ? 1 : 0}`}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-mint-400/60 bg-mint-400/10 px-5 text-sm font-semibold text-mint-300 hover:bg-mint-400/20">
              <FileArchive className="size-4" /> Download site kit ({acfLabel[acf]})
            </a>
            <span className="text-xs text-gray-500">Plugins → Add New → Upload Plugin, then import the template.</span>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <div className="flex items-center gap-2 font-semibold text-white"><Search className="size-5 text-mint-400" /> SEO for this page</div>
            {([['SEO title', spec.page.seo.title, 60], ['Meta description', spec.page.seo.description, 155]] as const).map(([label, value, max]) => (
              <div key={label}>
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-gray-300">{label}</span>
                  <span className="flex items-center gap-1">
                    <span className={`text-xs ${value.length > max ? 'text-amber-400' : 'text-gray-500'}`}>{value.length}/{max}</span>
                    <CopyBtn text={value} />
                  </span>
                </div>
                <p className="mt-1 rounded-lg bg-ink-850 px-3 py-2 text-sm text-gray-200">{value || '—'}</p>
              </div>
            ))}
          </Card>

          <Card className="space-y-3 p-6">
            <div className="flex items-center gap-2 font-semibold text-white"><MessageCircle className="size-5 text-mint-400" /> Client review message</div>
            <textarea rows={9} value={reviewText} onChange={(e) => setReviewText(e.target.value)} className={`${inputCls} text-[13px]`} />
            <div className="flex flex-wrap gap-2">
              <CopyBtn text={reviewText} />
              <a href={`https://wa.me/?text=${encodeURIComponent(reviewText)}`} target="_blank" rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-gray-300 hover:bg-ink-800">
                <MessageCircle className="size-4" /> Open in WhatsApp
              </a>
            </div>
            <p className="text-xs text-gray-500">Change the standing format in Settings.</p>
          </Card>

          <Card className="flex flex-wrap items-center gap-3 p-5">
            <div className="flex-1 text-sm text-gray-300">Static HTML version (for a quick client preview link or hosting anywhere)</div>
            <a href={`/api/projects/${project.id}/export/html-zip`} className="inline-flex h-9 items-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-4 text-[13px] font-semibold text-gray-100 hover:bg-ink-700">
              <Download className="size-4" /> HTML ZIP
            </a>
            <a href={`/preview/${project.id}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold text-gray-300 hover:bg-ink-800">
              <ExternalLink className="size-4" /> Open
            </a>
          </Card>
        </div>
      </div>
    </div>
  )
}
