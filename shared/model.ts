// One content model per section type: the editable fields of a section.
// Used to build ACF field groups, the Elementor widget controls (PHP plugin) and the widget-mode export,
// so all three always agree on field names.
import type { DesignSpec, Section, Site } from './spec.ts'

export type FieldKind = 'text' | 'textarea' | 'image' | 'url' | 'icon'
export type FieldDef = { id: string; label: string; kind: FieldKind }
export type Scalar = FieldDef & { value: string }
export type List = { id: string; label: string; kind: 'list'; fields: FieldDef[]; items: Record<string, string>[] }
export type ModelItem = Scalar | List

const f = (id: string, label: string, kind: FieldKind = 'text'): FieldDef => ({ id, label, kind })
const s = (id: string, label: string, value: string | undefined, kind: FieldKind = 'text'): Scalar => ({ ...f(id, label, kind), value: value ?? '' })
const list = (id: string, label: string, fields: FieldDef[], items: Record<string, string | undefined>[]): List => ({
  id, label, kind: 'list', fields,
  items: items.map((it) => Object.fromEntries(fields.map((fd) => [fd.id, it[fd.id] ?? '']))),
})

export const SECTION_TITLES: Record<Section['type'], string> = {
  hero: 'Hero', marquee: 'Scrolling strip', about: 'About', services: 'Services', steps: 'How it works', checklist: 'Checklist',
  pricing: 'Prices', stats: 'Numbers', testimonials: 'Reviews', gallery: 'Gallery', faq: 'FAQ', cta: 'Call to action', contact: 'Contact',
  pagehero: 'Page header', richtext: 'Text page',
}

export const sectionModel = (x: Section): ModelItem[] => {
  const eyebrow = s('eyebrow', 'Small label above the title', x.eyebrow)
  switch (x.type) {
    case 'hero':
      return [eyebrow, s('title', 'Headline', x.title), s('highlight', 'Highlighted words (copied from the headline)', x.highlight),
        s('subtitle', 'Text under the headline', x.subtitle, 'textarea'),
        s('primary_label', 'Main button text', x.primary.label), s('primary_url', 'Main button link', x.primary.url, 'url'),
        s('secondary_label', 'Second button text', x.secondary?.label), s('secondary_url', 'Second button link', x.secondary?.url, 'url'),
        s('image', 'Hero image', x.image?.src, 'image'),
        list('badges', 'Trust points', [f('text', 'Text')], (x.badges ?? []).map((t) => ({ text: t })))]
    case 'marquee':
      return [list('items', 'Scrolling words', [f('text', 'Word')], x.items.map((t) => ({ text: t })))]
    case 'about':
      return [eyebrow, s('title', 'Title', x.title), s('text', 'Text', x.text, 'textarea'), s('image', 'Image', x.image?.src, 'image'),
        s('button_label', 'Button text', x.button?.label), s('button_url', 'Button link', x.button?.url, 'url'),
        list('bullets', 'Tick list', [f('text', 'Text')], (x.bullets ?? []).map((t) => ({ text: t })))]
    case 'services':
      return [eyebrow, s('title', 'Title', x.title), s('subtitle', 'Intro text', x.subtitle, 'textarea'),
        list('items', 'Services', [f('icon', 'Icon', 'icon'), f('title', 'Title'), f('text', 'Text', 'textarea'), f('image', 'Image (optional)', 'image')],
          x.items.map((it) => ({ icon: it.icon, title: it.title, text: it.text, image: it.image?.src })))]
    case 'steps':
      return [eyebrow, s('title', 'Title', x.title), s('subtitle', 'Intro text', x.subtitle, 'textarea'),
        list('items', 'Steps', [f('title', 'Title'), f('text', 'Text', 'textarea')], x.items.map((it) => ({ title: it.title, text: it.text })))]
    case 'checklist':
      return [eyebrow, s('title', 'Title', x.title), s('subtitle', 'Intro text', x.subtitle, 'textarea'), s('image', 'Image (optional)', x.image?.src, 'image'),
        list('items', 'Items', [f('icon', 'Icon', 'icon'), f('title', 'Title'), f('text', 'Text', 'textarea')],
          x.items.map((it) => ({ icon: it.icon, title: it.title, text: it.text })))]
    case 'pricing':
      return [eyebrow, s('title', 'Title', x.title), s('subtitle', 'Intro text', x.subtitle, 'textarea'),
        list('plans', 'Plans', [f('name', 'Plan name'), f('price', 'Price'), f('period', 'Period (e.g. / month)'), f('features', 'Features (one per line)', 'textarea'),
          f('highlighted', 'Highlight this plan (type yes)'), f('button_label', 'Button text'), f('button_url', 'Button link', 'url')],
        x.plans.map((p) => ({ name: p.name, price: p.price, period: p.period, features: p.features.join('\n'), highlighted: p.highlighted ? 'yes' : '', button_label: p.button.label, button_url: p.button.url })))]
    case 'stats':
      return [list('items', 'Numbers', [f('value', 'Number (e.g. 12+)'), f('label', 'Label')], x.items.map((it) => ({ value: it.value, label: it.label })))]
    case 'testimonials':
      return [eyebrow, s('title', 'Title', x.title),
        list('items', 'Reviews', [f('quote', 'Review', 'textarea'), f('name', 'Name'), f('role', 'Role / place'), f('rating', 'Stars (1-5)')],
          x.items.map((it) => ({ quote: it.quote, name: it.name, role: it.role, rating: String(it.rating || 5) })))]
    case 'gallery':
      return [eyebrow, s('title', 'Title', x.title), list('images', 'Images', [f('image', 'Image', 'image')], x.images.map((im) => ({ image: im.src })))]
    case 'faq':
      return [eyebrow, s('title', 'Title', x.title), list('items', 'Questions', [f('q', 'Question'), f('a', 'Answer', 'textarea')], x.items.map((it) => ({ q: it.q, a: it.a })))]
    case 'cta':
      return [s('title', 'Title', x.title), s('text', 'Text', x.text, 'textarea'), s('image', 'Background image (optional)', x.image?.src, 'image'),
        s('primary_label', 'Main button text', x.primary.label), s('primary_url', 'Main button link', x.primary.url, 'url'),
        s('secondary_label', 'Second button text', x.secondary?.label), s('secondary_url', 'Second button link', x.secondary?.url, 'url')]
    case 'contact':
      return [eyebrow, s('title', 'Title', x.title), s('text', 'Text', x.text, 'textarea'),
        s('phone', 'Phone', x.phone), s('email', 'Email', x.email), s('address', 'Address', x.address), s('hours', 'Opening hours', x.hours),
        s('button_label', 'Button text', x.button?.label), s('button_url', 'Button link', x.button?.url, 'url'),
        ...(x.form ? [s('form_shortcode', 'Form shortcode (Contact Form 7, WPForms, Fluent Forms…)', x.formShortcode)] : [])]
    case 'pagehero':
      return [eyebrow, s('title', 'Page title', x.title), s('subtitle', 'Intro text', x.subtitle, 'textarea'), s('image', 'Background photo (optional)', x.image?.src, 'image')]
    case 'richtext':
      return [s('title', 'Title (optional)', x.title), s('updated', 'Last updated line', x.updated),
        list('blocks', 'Text blocks', [f('heading', 'Heading'), f('text', 'Text (blank line = new paragraph, "- " = bullet)', 'textarea')],
          x.blocks.map((b) => ({ heading: b.heading, text: b.text })))]
  }
}

// Site-wide fields (header + footer). With ACF Pro they live on an Options page.
export const siteModel = (site: Site): ModelItem[] => [
  s('name', 'Business name', site.name), s('logo', 'Logo', site.logo?.src, 'image'),
  s('phone', 'Phone', site.phone), s('email', 'Email', site.email), s('address', 'Address', site.address),
  s('cta_label', 'Header button text', site.cta?.label), s('cta_url', 'Header button link', site.cta?.url, 'url'),
  s('footer_text', 'Footer text', site.footerText, 'textarea'),
  list('nav', 'Menu', [f('label', 'Label'), f('url', 'Link', 'url')], site.nav.map((n) => ({ label: n.label, url: n.url }))),
  list('social', 'Social links', [f('icon', 'Icon (e.g. facebook-f, instagram)'), f('url', 'Profile link', 'url')], (site.social ?? []).map((x) => ({ icon: x.icon, url: x.url }))),
]

// Short key for an inner page, used in front of its section keys: "about", "privacy_policy".
export const pageKey = (slug: string) => slug.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'p$1').slice(0, 16) || 'page'

// Unique, ACF-safe prefix per section: "hero", "services", "services_2", ... (inner pages: "about_pagehero", ...).
// `spec` is a page view; pass the page's slug for inner pages.
export const sectionKeys = (spec: DesignSpec, slug = ''): string[] => {
  const seen = new Map<string, number>()
  const prefix = slug ? `${pageKey(slug)}_` : ''
  return spec.page.sections.map((x) => {
    let own = (x.id || x.type).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    // "services-faq" on /services/ -> "services_faq", not "services_services_faq"
    const lead = slug ? `${pageKey(slug).split('_')[0]}_` : ''
    if (lead && own.startsWith(lead) && own.length > lead.length) own = own.slice(lead.length)
    const base = prefix + (own.replace(/^(\d)/, 's$1').slice(0, 24) || x.type)
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}_${n}`
  })
}
