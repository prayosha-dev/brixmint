// ACF field groups built from the design's content model, plus binding a native Elementor template
// to those fields with Elementor Pro's ACF dynamic tags.
//
// ACF (free): no repeaters/options pages, so lists become numbered fields ("services_items_1_title")
//             and site fields sit on the front page. Every field can be bound with dynamic tags.
// ACF Pro:    lists become repeaters, site fields go on a "Site settings" options page.
import { type DesignSpec, pageView } from './spec.ts'
import { type FieldDef, type ModelItem, SECTION_TITLES, sectionKeys, sectionModel, siteModel } from './model.ts'

export type AcfMode = 'none' | 'free' | 'pro'
type AcfField = Record<string, unknown>
export type AcfGroup = { key: string; title: string; fields: AcfField[]; location: { param: string; operator: string; value: string }[][]; [k: string]: unknown }

// Short stable id per project so several Brixmint kits can live on one site.
export const kitId = (projectId: string) => {
  let h = 2166136261
  for (const ch of projectId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0).toString(36).padStart(6, '0').slice(0, 6)
}

export const SLOT_EXTRA = 2 // empty numbered slots added after the existing items (ACF free)
export const MAX_SLOTS = 16
export const slotsFor = (count: number) => Math.min(MAX_SLOTS, Math.max(3, count + SLOT_EXTRA))

const fieldKey = (kid: string, name: string) => `field_bx${kid}_${name}`

const acfField = (kid: string, name: string, label: string, def: FieldDef, value: string, extra: AcfField = {}): AcfField => {
  const base = { key: fieldKey(kid, name), label, name, ...extra }
  switch (def.kind) {
    case 'textarea': return { ...base, type: 'textarea', rows: 3, new_lines: '', default_value: value }
    case 'image': return { ...base, type: 'image', return_format: 'array', preview_size: 'medium', library: 'all' }
    case 'url': return { ...base, type: 'text', default_value: value, instructions: 'A link, e.g. #contact, /about/ or https://…' }
    case 'icon': return { ...base, type: 'text', default_value: value, instructions: 'Font Awesome icon name without "fa-", e.g. tooth, star, heart' }
    default: return { ...base, type: 'text', default_value: value }
  }
}

// Fields of one section (or the site) under one tab.
const fieldsFor = (kid: string, prefix: string, tab: string, model: ModelItem[], mode: 'free' | 'pro'): AcfField[] => {
  const out: AcfField[] = [{ key: fieldKey(kid, `${prefix}__tab`), label: tab, name: '', type: 'tab', placement: 'top' }]
  for (const m of model) {
    const name = `${prefix}_${m.id}`
    if (m.kind !== 'list') {
      out.push(acfField(kid, name, m.label, m, m.value))
      continue
    }
    if (mode === 'pro') {
      out.push({
        key: fieldKey(kid, name), label: m.label, name, type: 'repeater', layout: m.fields.length > 2 ? 'block' : 'table',
        button_label: 'Add', min: 0, max: 0,
        sub_fields: m.fields.map((f) => acfField(kid, `${name}__${f.id}`, f.label, f, '', { name: f.id, parent_repeater: fieldKey(kid, name) })),
      })
      continue
    }
    const slots = slotsFor(m.items.length)
    out.push({ key: fieldKey(kid, `${name}__msg`), label: m.label, name: '', type: 'message', message: `Up to ${slots}. Leave a row empty to hide it.`, new_lines: '' })
    for (let n = 1; n <= slots; n++) {
      const item = m.items[n - 1] ?? {}
      const width = m.fields.length === 1 ? '' : String(Math.max(20, Math.floor(100 / Math.min(m.fields.length, 4))))
      for (const f of m.fields) {
        out.push(acfField(kid, `${name}_${n}_${f.id}`, `${n} · ${f.label}`, f, item[f.id] ?? '', { wrapper: { width, class: '', id: '' } }))
      }
    }
  }
  return out
}

export type AcfKit = { mode: 'free' | 'pro'; groups: AcfGroup[]; options_page?: { title: string; slug: string }; slots: number }

/**
 * `forPlugin`: inner-page groups use the location value "@slug:about"; the plugin swaps it for the page's ID at runtime.
 * For the importable JSON they show on all pages instead (the README says to set the location).
 */
export const acfGroups = (spec: DesignSpec, projectId: string, mode: 'free' | 'pro', forPlugin = false): AcfKit => {
  const kid = kitId(projectId)
  const keys = sectionKeys(spec)
  const front = [[{ param: 'page_type', operator: '==', value: 'front_page' }]]
  const pageFields = spec.page.sections.flatMap((s, i) =>
    fieldsFor(kid, keys[i]!, `${i + 1}. ${SECTION_TITLES[s.type]}`, sectionModel(s), mode))
  const innerGroups: AcfGroup[] = spec.pages.map((pg) => {
    const view = pageView(spec, pg.id)
    const k = sectionKeys(view, pg.slug)
    return {
      key: `group_bx${kid}_pg_${pg.slug.replace(/-/g, '_')}`.slice(0, 60),
      title: `${pg.title} – ${spec.site.name}${forPlugin ? '' : ' (set Location to this page)'}`,
      fields: view.page.sections.flatMap((s, i) => fieldsFor(kid, k[i]!, `${i + 1}. ${SECTION_TITLES[s.type]}`, sectionModel(s), mode)),
      location: forPlugin ? [[{ param: 'page', operator: '==', value: `@slug:${pg.slug}` }]] : [[{ param: 'post_type', operator: '==', value: 'page' }]],
      menu_order: 0, position: 'normal', style: 'default', label_placement: 'top', instruction_placement: 'label', active: true, show_in_rest: 0,
    }
  })
  const siteFields = fieldsFor(kid, 'site', 'Header & footer', siteModel(spec.site), mode)
  const common = { menu_order: 0, position: 'normal', style: 'default', label_placement: 'top', instruction_placement: 'label', active: true, show_in_rest: 0 }
  const groups: AcfGroup[] = []
  let options_page: AcfKit['options_page']
  if (mode === 'pro') {
    options_page = { title: `${spec.site.name} – Site settings`.slice(0, 60), slug: `bx-${kid}-site` }
    groups.push({ key: `group_bx${kid}_page`, title: `Homepage – ${spec.site.name}`, fields: pageFields, location: front, ...common })
    groups.push({ key: `group_bx${kid}_site`, title: `Site settings – ${spec.site.name}`, fields: siteFields, location: [[{ param: 'options_page', operator: '==', value: options_page.slug }]], ...common })
  } else {
    groups.push({ key: `group_bx${kid}_page`, title: `Homepage – ${spec.site.name}`, fields: [...pageFields, ...siteFields], location: front, ...common })
  }
  return { mode, groups: [...groups, ...innerGroups], options_page, slots: MAX_SLOTS }
}

// ---------- native template binding (Elementor Pro + ACF) ----------

type El = { elType: string; widgetType?: string; settings: Record<string, unknown>; elements: El[] }

const tagId = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')
// The fallback keeps the design's own text/link/image visible until the ACF field has a value.
const tag = (name: string, key: string, fallback: unknown) =>
  `[elementor-tag id="${tagId()}" name="${name}" settings="${encodeURIComponent(JSON.stringify({ key, fallback }))}"]`
const unescHtml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')

type Binding = { name: string; key: string; kind: FieldDef['kind'] }

// The bindable (non-repeater) fields of one section with their current values.
const bindings = (kid: string, prefix: string, model: ModelItem[], mode: 'free' | 'pro'): Map<string, Binding[]> => {
  const byValue = new Map<string, Binding[]>()
  const add = (value: string, name: string, kind: FieldDef['kind']) => {
    if (!value) return
    const b = { name, key: `${fieldKey(kid, name)}:${name}`, kind }
    byValue.set(value, [...(byValue.get(value) ?? []), b])
  }
  for (const m of model) {
    if (m.kind !== 'list') add(m.value, `${prefix}_${m.id}`, m.kind)
    else if (mode === 'free') m.items.forEach((it, n) => m.fields.forEach((f) => add(it[f.id] ?? '', `${prefix}_${m.id}_${n + 1}_${f.id}`, f.kind)))
  }
  return byValue
}

const TEXT_KEYS = new Set(['title', 'editor', 'text', 'title_text', 'description_text', 'testimonial_content', 'testimonial_name', 'testimonial_job',
  'tab_title', 'tab_content', 'content', 'name', 'heading', 'price', 'period', 'item_text', 'button_text', 'ending_number', 'suffix', 'prefix'])

// Walks a section's widgets and swaps static values for ACF tags where the text matches a field exactly.
const bindSettings = (settings: Record<string, unknown>, byValue: Map<string, Binding[]>, used: Set<string>, image: (url: string) => Binding | undefined) => {
  const dyn: Record<string, string> = { ...((settings.__dynamic__ as Record<string, string>) ?? {}) }
  const take = (value: string, kinds: FieldDef['kind'][]) => {
    const list = byValue.get(value) ?? []
    const b = list.find((x) => kinds.includes(x.kind) && !used.has(x.name)) ?? list.find((x) => kinds.includes(x.kind))
    if (b) used.add(b.name)
    return b
  }
  for (const [k, v] of Object.entries(settings)) {
    if (k === '__dynamic__') continue
    if (typeof v === 'string' && TEXT_KEYS.has(k)) {
      // Rich-text widgets hold "<p>escaped text</p>"; plain widgets hold the text itself.
      const raw = /^<p>[\s\S]*<\/p>$/.test(v) ? unescHtml(v.slice(3, -4)) : v
      const b = take(raw, ['text', 'textarea'])
      if (b) dyn[k] = tag('acf-text', b.key, raw)
    } else if (k === 'link' && v && typeof v === 'object' && typeof (v as { url?: unknown }).url === 'string') {
      const b = take((v as { url: string }).url, ['url'])
      if (b) dyn[k] = tag('acf-url', b.key, (v as { url: string }).url)
    } else if (k === 'image' && v && typeof v === 'object' && typeof (v as { url?: unknown }).url === 'string') {
      const b = image((v as { url: string }).url)
      if (b) dyn[k] = tag('acf-image', b.key, { url: (v as { url: string }).url, id: '' })
    } else if (Array.isArray(v)) {
      for (const item of v) if (item && typeof item === 'object') bindSettings(item as Record<string, unknown>, byValue, used, image)
    }
  }
  if (Object.keys(dyn).length) settings.__dynamic__ = dyn
}

/**
 * Adds ACF dynamic tags to a native Elementor template (from toElementor). Sections are matched by their
 * element id (= section id). Only fields that exist as plain fields are bound: in ACF Pro mode the
 * repeaters are left static (Elementor's ACF tags cannot read repeater rows); the Brixmint widgets can.
 */
export const bindAcf = (tpl: { content: El[] }, spec: DesignSpec, projectId: string, mode: 'free' | 'pro', slug = ''): number => {
  const kid = kitId(projectId)
  const keys = sectionKeys(spec, slug)
  let count = 0
  const walk = (el: El, byValue: Map<string, Binding[]>, used: Set<string>, image: (url: string) => Binding | undefined) => {
    if (el.elType === 'widget') {
      bindSettings(el.settings, byValue, used, image)
      count += Object.keys((el.settings.__dynamic__ as object) ?? {}).length
    }
    el.elements.forEach((c) => walk(c, byValue, used, image))
  }
  const imageFinder = (byValue: Map<string, Binding[]>) => (url: string) => {
    for (const [value, list] of byValue) {
      const b = list.find((x) => x.kind === 'image')
      if (b && value && (url === value || url.endsWith(`/${encodeURIComponent(value)}`))) return b
    }
    return undefined
  }
  for (const el of tpl.content) {
    const id = el.settings._element_id
    const i = spec.page.sections.findIndex((s) => s.id === id)
    if (i < 0) continue
    const byValue = bindings(kid, keys[i]!, sectionModel(spec.page.sections[i]!), mode)
    walk(el, byValue, new Set(), imageFinder(byValue))
  }
  return count
}
