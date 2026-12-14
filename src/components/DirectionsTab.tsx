import { useMemo, useState } from 'react'
import { Check, ExternalLink, RefreshCw } from 'lucide-react'
import type { Ctx } from '../App.tsx'
import { api } from '../lib/api.ts'
import { applyDirection } from '../../shared/spec.ts'
import { renderHtml } from '../../shared/render.ts'
import { Button, Thinking } from './ui.tsx'
import { PreviewFrame } from './PreviewFrame.tsx'

export const DirectionsTab = ({ project, setProject, settings, goTo, toast }: Ctx) => {
  const [busy, setBusy] = useState<number | 'again' | null>(null)
  const dirs = (project.directions ?? []).slice(0, 2)
  const htmls = useMemo(
    () => (project.content ? dirs.map((d) => renderHtml(applyDirection(project.content!, d), { assetBase: `/files/${project.id}` })) : []),
    [project.content, dirs, project.id],
  )
  const hasAI = settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter

  const choose = async (i: number) => {
    if (project.spec && project.chosen !== i && !window.confirm('Switch to this direction? Your current design edits stay in Undo history.')) return
    setBusy(i)
    try {
      setProject(await api.choose(project.id, i))
      goTo('editor')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(null)
    }
  }
  const again = async () => {
    setBusy('again')
    try {
      setProject(await api.directions(project.id))
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6 px-6 py-8">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Pick a homepage direction</h2>
          <p className="mt-1 text-gray-400">Same content, two different premium looks. Scroll inside each preview, or open it full screen to test desktop, tablet and phone.</p>
        </div>
        <Button icon={<RefreshCw className="size-4" />} loading={busy === 'again'} disabled={busy !== null || !hasAI} onClick={again}>New directions</Button>
      </div>
      {busy === 'again' && <div className="mx-auto max-w-[1600px]"><Thinking label="Creating two new directions…" /></div>}

      <div className="mx-auto grid max-w-[1600px] gap-6 lg:grid-cols-2">
        {dirs.map((d, i) => {
          const c = d.brand.colors
          return (
            <article key={i} className={`flex flex-col overflow-hidden rounded-2xl border bg-ink-900 transition ${project.chosen === i ? 'border-mint-400/70 ring-4 ring-mint-400/10' : 'border-ink-700/70'}`}>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-mint-400">Direction {i + 1}</div>
                    <h3 className="font-display text-xl font-bold text-white">{d.name}</h3>
                  </div>
                  {project.chosen === i && <span className="flex items-center gap-1 rounded-full bg-mint-400/15 px-2.5 py-1 text-xs font-semibold text-mint-300"><Check className="size-3" /> In use</span>}
                </div>
                <p className="text-sm leading-relaxed text-gray-400">{d.concept}</p>
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-1.5">
                    {[c.primary, c.secondary, c.accent, c.dark, c.light, c.text].map((col, k) => (
                      <span key={k} title={col} className="size-6 rounded-full border-2 border-ink-900" style={{ background: col }} />
                    ))}
                  </div>
                  <span className="text-xs text-gray-400">{d.brand.fonts.heading} / {d.brand.fonts.body}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] text-gray-400">
                  {[`${d.theme ?? 'light'} theme`, `${d.heroVariant === 'immersive' ? 'cinema' : d.heroVariant} hero`, `${d.brand.buttonShape} buttons`, `${d.brand.shadow} shadow`, `radius ${d.brand.radius}`, `${d.motion} motion`].map((t) => (
                    <span key={t} className="rounded-md bg-ink-800 px-2 py-0.5">{t}</span>
                  ))}
                </div>
              </div>
              <PreviewFrame title={`${d.name} preview`} html={htmls[i] ?? ''} width={1440} className="h-[560px] border-y border-ink-800 bg-white" />
              <div className="flex gap-2 p-4">
                <Button variant="primary" className="flex-1" loading={busy === i} disabled={busy !== null} onClick={() => choose(i)}>
                  {project.chosen === i ? 'Continue editing' : 'Use this design'}
                </Button>
                <a href={`/preview/${project.id}?dir=${i}`} target="_blank" rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink-700 bg-ink-800 px-4 text-sm font-semibold text-gray-100 hover:bg-ink-700">
                  <ExternalLink className="size-4" /> Full preview
                </a>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
