import { useEffect, useState } from 'react'
import { ExternalLink, Image as ImageIcon, KeyRound, Sparkles, Trash2, X } from 'lucide-react'
import { api, type Settings } from '../lib/api.ts'
import { Button, Field, inputCls } from './ui.tsx'

type Props = { onClose: () => void; onSaved: (s: Settings) => void; toast: (m: string, k?: 'error' | 'ok') => void }

export const SettingsDialog = ({ onClose, onSaved, toast }: Props) => {
  const [s, setS] = useState<Settings | null>(null)
  const [geminiModels, setGeminiModels] = useState<{ id: string; name: string; ms: number }[]>([])
  const [orModels, setOrModels] = useState<{ id: string; name: string }[]>([])
  const [busy, setBusy] = useState<'' | 'save' | 'claude' | 'gemini' | 'or' | 'skill' | 'update'>('')
  const [skillUrl, setSkillUrl] = useState('')
  const [skillText, setSkillText] = useState('')
  const [skillName, setSkillName] = useState('')

  useEffect(() => { api.settings().then(setS).catch((e) => toast(e.message)) }, [toast])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!s) return null
  const set = (patch: Partial<Settings>) => setS({ ...s, ...patch })

  const save = async (quiet = false) => {
    setBusy('save')
    try {
      const next = await api.saveSettings(s)
      setS(next)
      onSaved(next)
      if (!quiet) toast('Settings saved.', 'ok')
      return next
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const testClaude = async () => {
    await save(true)
    setBusy('claude')
    try {
      const r = await api.testClaude()
      toast(`Claude key works (${r.model}, answered in ${(r.ms / 1000).toFixed(1)}s). Claude now writes and designs every site.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const testGemini = async () => {
    await save(true)
    setBusy('gemini')
    try {
      const { models, recommended } = await api.geminiModels()
      setGeminiModels(models)
      const model = s.geminiModel && models.some((m) => m.id === s.geminiModel) ? s.geminiModel : recommended
      const next = await api.saveSettings({ geminiModel: model })
      setS(next)
      onSaved(next)
      toast(`Gemini key works. ${models.length} models answered the test; using ${model}.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const updateSkills = async () => {
    setBusy('update')
    try {
      const r = await api.updateSkills()
      setS(r.settings)
      onSaved(r.settings)
      toast(r.updated.length ? `Updated ${r.updated.length} skill${r.updated.length > 1 ? 's' : ''}: ${r.updated.join(', ')}.${r.failed.length ? ` Could not read: ${r.failed.join(', ')}.` : ''}`
        : `All skills are up to date.${r.failed.length ? ` Could not read: ${r.failed.join(', ')}.` : ''}`, r.failed.length ? 'error' : 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const addSkill = async (v: { url?: string; text?: string; name?: string }) => {
    setBusy('skill')
    try {
      const next = await api.addSkill(v)
      setS({ ...s, skills: next.skills })
      onSaved(next)
      setSkillUrl(''); setSkillText(''); setSkillName('')
      toast(`Skill "${next.skills[next.skills.length - 1]?.name}" installed.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const loadOr = async () => {
    setBusy('or')
    try {
      const { models } = await api.openrouterModels()
      setOrModels(models)
      toast(`${models.length} free OpenRouter models found.`, 'ok')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Settings" className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-800 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Settings</h2>
            <p className="text-[13px] text-gray-400">Keys are saved only on this PC (in the app's data folder).</p>
          </div>
          <button onClick={onClose} aria-label="Close settings" className="rounded-lg p-2 text-gray-400 hover:bg-ink-800 hover:text-white cursor-pointer"><X className="size-5" /></button>
        </div>

        <div className="space-y-7 overflow-y-auto px-6 py-6">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-mint-400" />
              <h3 className="font-semibold text-white">Claude (Anthropic) – best design quality</h3>
            </div>
            <p className="text-[13px] text-gray-400">When a Claude key is saved, Claude writes the copy, picks the design directions, reads your reference images and handles chat edits. Gemini and OpenRouter stay as free backups. Claude is paid per use and billed separately from a claude.ai subscription. A rough guide on Opus: about US$1–3 for a full site (brief, two directions, inner pages) and 10–30 cents per chat edit; Sonnet costs about half. See your exact spend at platform.claude.com.</p>
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-gray-400">
              <li>Open <a className="text-mint-300 underline" href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer">platform.claude.com <ExternalLink className="inline size-3" /></a>, sign in, add credit under Billing.</li>
              <li>Create an API key, paste it below, then click <b>Save &amp; test</b>.</li>
            </ol>
            <Field label="Claude API key">
              <input type="password" autoComplete="off" value={s.claudeKey} onChange={(e) => set({ claudeKey: e.target.value })} placeholder="sk-ant-…" className={inputCls} />
            </Field>
            <div className="flex items-end gap-3">
              <Field label="Model">
                <select value={s.claudeModel || 'claude-opus-5-5'} onChange={(e) => set({ claudeModel: e.target.value })} className={inputCls}>
                  <option value="claude-opus-5-5">Claude Opus 5.5 – best quality (recommended)</option>
                  <option value="claude-sonnet-5-5">Claude Sonnet 5.5 – faster, about half the price</option>
                </select>
              </Field>
              <Button variant="primary" loading={busy === 'claude'} onClick={testClaude}>Save &amp; test</Button>
            </div>
            {s.hasClaude && <button className="text-xs text-gray-500 underline cursor-pointer" onClick={async () => { const next = await api.saveSettings({ claudeKey: '' }); setS(next); onSaved(next); toast('Claude key removed. Brixmint uses the free AI again.', 'ok') }}>Remove Claude key</button>}
          </section>

          <section className="space-y-3 border-t border-ink-800 pt-6">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-mint-400" />
              <h3 className="font-semibold text-white">Google Gemini (free) – main free AI</h3>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-[13px] text-gray-400">
              <li>Open <a className="text-mint-300 underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey <ExternalLink className="inline size-3" /></a> and sign in with Google.</li>
              <li>Click <b>Create API key</b>, copy it, paste it below, then click <b>Save &amp; test</b>.</li>
            </ol>
            <Field label="Gemini API key">
              <input type="password" autoComplete="off" value={s.geminiKey} onChange={(e) => set({ geminiKey: e.target.value })} placeholder="AIza…" className={inputCls} />
            </Field>
            <div className="flex items-end gap-3">
              <Field label="Model">
                {geminiModels.length ? (
                  <select value={s.geminiModel} onChange={(e) => set({ geminiModel: e.target.value })} className={inputCls}>
                    {geminiModels.map((m) => <option key={m.id} value={m.id}>{m.name} · answered in {(m.ms / 1000).toFixed(1)}s</option>)}
                  </select>
                ) : (
                  <input value={s.geminiModel || ''} readOnly placeholder="Chosen automatically by Save & test" title="Click Save & test to test the models and pick a fast one" className={`${inputCls} cursor-default text-gray-400`} />
                )}
              </Field>
              <Button variant="primary" loading={busy === 'gemini'} onClick={testGemini}>Save &amp; test</Button>
            </div>
            <p className="text-xs text-gray-500">Tip: a "Flash" model is fastest and has the biggest free daily quota. Free-tier prompts may be used by Google to improve its products, so don't paste passwords or private contracts.</p>
          </section>

          <section className="space-y-3 border-t border-ink-800 pt-6">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-gray-400" />
              <h3 className="font-semibold text-white">OpenRouter (free models) – backup AI</h3>
            </div>
            <p className="text-[13px] text-gray-400">Used automatically when Claude and Gemini are busy or its free limit is reached. Note: OpenRouter reads your text and documents, not your photos. Get a free key at <a className="text-mint-300 underline" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a>. Free models allow about 50 requests a day.</p>
            <Field label="OpenRouter API key">
              <input type="password" autoComplete="off" value={s.openrouterKey} onChange={(e) => set({ openrouterKey: e.target.value })} placeholder="sk-or-…" className={inputCls} />
            </Field>
            <div className="flex items-end gap-3">
              <Field label="Free model">
                <select value={orModels.some((m) => m.id === s.openrouterModel) ? s.openrouterModel : ''} onChange={(e) => set({ openrouterModel: e.target.value })} className={inputCls}>
                  <option value="">Automatic (recommended)</option>
                  {orModels.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
              <Button loading={busy === 'or'} onClick={loadOr}>Load free models</Button>
            </div>
          </section>

          <section className="space-y-3 border-t border-ink-800 pt-6">
            <div className="flex items-center gap-2">
              <ImageIcon className="size-4 text-mint-400" />
              <h3 className="font-semibold text-white">Images for sections (free)</h3>
            </div>
            <p className="text-[13px] text-gray-400">
              When a section has no uploaded photo, Brixmint finds one that matches the section's content and saves it with the project.
              Without any key it uses public-domain photos from Openverse (fewer good matches). A free Pexels key gives much better photos.
            </p>
            <div className="flex gap-1.5">
              {([['stock', 'Stock photos'], ['ai', 'AI images'], ['off', 'Off']] as const).map(([v, label]) => (
                <button key={v} onClick={() => set({ imageMode: v })}
                  className={`flex-1 rounded-lg border py-2 text-[13px] transition cursor-pointer ${s.imageMode === v ? 'border-mint-400/60 bg-mint-400/10 text-white' : 'border-ink-700 text-gray-400 hover:text-gray-200'}`}>{label}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Pexels key (recommended)" hint="Free key at pexels.com/api">
                <input type="password" autoComplete="off" value={s.pexelsKey} onChange={(e) => set({ pexelsKey: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Pixabay key" hint="Free key at pixabay.com/api/docs">
                <input type="password" autoComplete="off" value={s.pixabayKey} onChange={(e) => set({ pixabayKey: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <Field label="Pollinations key (for AI images)" hint="Free key at enter.pollinations.ai. Each AI image takes 10–60 seconds; if one fails, a stock photo is used.">
              <input type="password" autoComplete="off" value={s.pollinationsKey} onChange={(e) => set({ pollinationsKey: e.target.value })} className={inputCls} />
            </Field>
          </section>

          <section className="space-y-3 border-t border-ink-800 pt-6">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-mint-400" />
              <h3 className="font-semibold text-white">Skills</h3>
              <span className="ml-auto text-xs text-gray-500">{s.skillsCheckedAt ? `Checked ${new Date(s.skillsCheckedAt).toLocaleDateString()}` : 'Not checked yet'}</span>
              <Button size="sm" loading={busy === 'update'} onClick={updateSkills}>Update skills</Button>
            </div>
            <p className="text-[13px] text-gray-400">Brixmint re-reads every skill from its GitHub link about once a week by itself, so new versions arrive automatically. Click <b>Update skills</b> to check now.</p>
            <p className="text-[13px] text-gray-400">
              A skill is a set of written design rules (for example a GitHub <code className="text-gray-300">SKILL.md</code> or a style guide).
              Enabled skills are sent to the AI in the steps ticked below, so it follows your team's rules. It does not retrain the AI: it is extra guidance it reads every time.
              Code examples are left out (Brixmint's AI chooses content and styles, it writes no code), so more of each skill's rules fit.
            </p>
            <div className="space-y-2">
              {s.skills.map((k) => (
                <div key={k.id} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 px-3 py-2">
                  <input type="checkbox" checked={k.enabled} aria-label={`Use ${k.name}`} className="size-4 accent-mint-400 cursor-pointer"
                    onChange={async (e) => { try { const n = await api.toggleSkill(k.id, e.target.checked); setS({ ...s, skills: n.skills }); onSaved(n) } catch (err) { toast((err as Error).message) } }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-gray-200">{k.name}</div>
                    <div className="truncate text-[11px] text-gray-500">{k.source} · {Math.round(k.content.length / 100) / 10}k characters{k.sentChars !== undefined && k.sentChars < k.content.length ? `, up to ${Math.round(k.sentChars / 100) / 10}k sent` : ''}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {([['brief', 'Brief'], ['design', 'Directions'], ['pages', 'Pages'], ['chat', 'Chat']] as const).map(([st, label]) => {
                        const steps = k.steps ?? ['brief', 'design', 'pages', 'chat']
                        const on = steps.includes(st)
                        return (
                          <button key={st} aria-pressed={on} title={`Send this skill in the ${label} step`}
                            onClick={async () => {
                              const next = on ? steps.filter((x) => x !== st) : [...steps, st]
                              if (!next.length) return
                              try { const n = await api.setSkillSteps(k.id, next); setS({ ...s, skills: n.skills }); onSaved(n) } catch (err) { toast((err as Error).message) }
                            }}
                            className={`rounded-md border px-1.5 py-0.5 text-[10.5px] transition cursor-pointer ${on ? 'border-mint-400/50 bg-mint-400/10 text-mint-200' : 'border-ink-700 text-gray-500 hover:text-gray-300'}`}>{label}</button>
                        )
                      })}
                    </div>
                  </div>
                  <button aria-label={`Remove ${k.name}`} className="rounded-md p-1 text-gray-500 hover:bg-red-500/10 hover:text-red-300 cursor-pointer"
                    onClick={async () => { try { const n = await api.removeSkill(k.id); setS({ ...s, skills: n.skills }); onSaved(n) } catch (err) { toast((err as Error).message) } }}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              {!s.skills.length && <p className="text-xs text-gray-500">No skills yet.</p>}
            </div>
            <div className="flex items-end gap-3">
              <Field label="Add from a link" hint="GitHub file, GitHub folder with a SKILL.md, or any raw text/markdown link">
                <input value={skillUrl} onChange={(e) => setSkillUrl(e.target.value)} placeholder="https://github.com/…/SKILL.md" className={inputCls} />
              </Field>
              <Button loading={busy === 'skill'} disabled={!skillUrl.trim()} onClick={() => addSkill({ url: skillUrl.trim() })}>Install</Button>
            </div>
            <details className="text-[13px] text-gray-400">
              <summary className="cursor-pointer text-gray-300">Or paste the skill text</summary>
              <div className="mt-2 space-y-2">
                <input value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="Skill name" className={inputCls} />
                <textarea rows={5} value={skillText} onChange={(e) => setSkillText(e.target.value)} placeholder="Design rules, brand guide, copy rules…" className={`${inputCls} font-mono text-[12px]`} />
                <Button size="sm" loading={busy === 'skill'} disabled={!skillText.trim()} onClick={() => addSkill({ text: skillText, name: skillName })}>Add skill</Button>
              </div>
            </details>
          </section>

          <section className="space-y-3 border-t border-ink-800 pt-6">
            <h3 className="font-semibold text-white">Client review message</h3>
            <Field label="Your standing format" hint="Placeholders: {client} {design} {fonts} {project}. Keep it short and simple.">
              <textarea rows={8} value={s.reviewTemplate} onChange={(e) => set({ reviewTemplate: e.target.value })} className={`${inputCls} font-mono text-[13px]`} />
            </Field>
          </section>
        </div>

        <div className="flex justify-end gap-3 border-t border-ink-800 px-6 py-4">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="primary" loading={busy === 'save'} onClick={async () => { if (await save()) onClose() }}>Save settings</Button>
        </div>
      </div>
    </div>
  )
}
