import { useState } from 'react'
import { AlertTriangle, Palette, RefreshCw } from 'lucide-react'
import type { Ctx } from '../App.tsx'
import { api } from '../lib/api.ts'
import { Button, Card, Thinking } from './ui.tsx'

const TYPE_LABEL: Record<string, string> = {
  hero: 'Hero', marquee: 'Scrolling strip', about: 'About', services: 'Services', steps: 'How it works', checklist: 'Checklist',
  pricing: 'Prices', stats: 'Numbers', testimonials: 'Reviews', gallery: 'Gallery', faq: 'FAQ', cta: 'Call to action', contact: 'Contact',
}

export const BriefTab = ({ project, setProject, settings, goTo, toast }: Ctx) => {
  const [busy, setBusy] = useState<'' | 'dir' | 'again'>('')
  const b = project.brief
  const c = project.content
  if (!b || !c) return null
  const hasAI = settings?.hasClaude || settings?.hasGemini || settings?.hasOpenRouter

  const directions = async () => {
    setBusy('dir')
    try {
      setProject(await api.directions(project.id))
      goTo('directions')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  const again = async () => {
    setBusy('again')
    try {
      setProject(await api.analyze(project.id))
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const List = ({ title, items }: { title: string; items: string[] }) => (
    <div>
      <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-gray-500">{title}</div>
      <div className="flex flex-wrap gap-2">
        {items.map((x) => <span key={x} className="rounded-lg border border-ink-700 bg-ink-850 px-2.5 py-1 text-[13px] text-gray-200">{x}</span>)}
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Project brief</h2>
          <p className="mt-1 text-gray-400">Check what the AI understood. If something is wrong, fix your notes in step 1 and analyse again.</p>
        </div>
        <div className="flex gap-3">
          <Button icon={<RefreshCw className="size-4" />} loading={busy === 'again'} disabled={!!busy || !hasAI} onClick={again}>Analyse again</Button>
          {project.directions ? (
            <>
              {hasAI && <Button icon={<Palette className="size-4" />} loading={busy === 'dir'} disabled={!!busy} onClick={directions}>New directions</Button>}
              <Button variant="primary" size="lg" icon={<Palette className="size-5" />} disabled={!!busy} onClick={() => goTo('directions')}>View 2 directions</Button>
            </>
          ) : (
            <Button variant="primary" size="lg" icon={<Palette className="size-5" />} loading={busy === 'dir'} disabled={!!busy || !hasAI} onClick={directions}>
              {hasAI ? 'Create 2 design directions' : 'Needs AI key'}
            </Button>
          )}
        </div>
      </div>
      {busy === 'dir' && <Thinking label="Designing two premium homepage directions… (about 1 AI request)" />}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="space-y-6 p-6">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-mint-400">{b.businessType}</div>
            <p className="mt-2 text-[17px] leading-relaxed text-gray-100">{b.summary}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><div className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">Audience</div><p className="mt-1 text-sm text-gray-300">{b.audience}</p></div>
            <div><div className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">Tone</div><p className="mt-1 text-sm text-gray-300">{b.tone}</p></div>
            {b.brandPersonality && <div className="sm:col-span-2"><div className="text-[12px] font-semibold uppercase tracking-wider text-gray-500">Brand personality</div><p className="mt-1 text-sm text-gray-300">{b.brandPersonality}</p></div>}
          </div>
          {b.goals && b.goals.length > 0 && (
            <div>
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Website goals</div>
              <ul className="space-y-1 text-sm text-gray-200">{b.goals.map((g) => <li key={g} className="flex gap-2"><span className="text-mint-400">→</span>{g}</li>)}</ul>
            </div>
          )}
          {b.services.length > 0 && <List title="Services" items={b.services} />}
          {b.uniquePoints.length > 0 && <List title="What makes them different" items={b.uniquePoints} />}
          {b.keywords && b.keywords.length > 0 && <List title="SEO keywords" items={b.keywords} />}
          {b.pages && b.pages.length > 0 && <List title="Suggested pages for the full site" items={b.pages} />}
          {b.facts.length > 0 && (
            <div>
              <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Real facts found</div>
              <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                {b.facts.map((f, i) => (
                  <div key={i} className="flex gap-2"><dt className="text-gray-500">{f.label}:</dt><dd className="text-gray-200">{f.value}</dd></div>
                ))}
              </dl>
            </div>
          )}
          {b.missing.length > 0 && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-amber-300"><AlertTriangle className="size-4" /> Ask the client for</div>
              <ul className="list-disc space-y-0.5 pl-5 text-[13px] text-amber-100/80">{b.missing.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-gray-500">Homepage plan · {c.page.sections.length} sections</div>
          <div className="mb-4 space-y-1.5 rounded-xl border border-ink-800 bg-ink-850 p-3 text-[13px]">
            <div className="text-gray-500">SEO title <span className="text-gray-600">({c.page.seo.title.length}/60)</span></div>
            <div className="text-gray-100">{c.page.seo.title}</div>
            <div className="pt-1 text-gray-500">Meta description <span className="text-gray-600">({c.page.seo.description.length}/155)</span></div>
            <div className="text-gray-300">{c.page.seo.description}</div>
          </div>
          <ol className="space-y-2">
            {c.page.sections.map((s, i) => (
              <li key={s.id} className="flex items-start gap-3 rounded-xl border border-ink-800 bg-ink-850 px-3 py-2.5">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-ink-800 text-[11px] font-bold text-mint-300">{i + 1}</span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{TYPE_LABEL[s.type] ?? s.type}{'image' in s && s.image?.src ? ' · photo' : ''}</div>
                  <div className="truncate text-sm text-gray-200">{'title' in s && s.title ? s.title : s.type === 'marquee' ? s.items.join(' · ') : s.type === 'stats' ? s.items.map((x) => x.value).join(' · ') : ''}</div>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  )
}
