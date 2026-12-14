// Brixmint Design Spec: the one format every export is compiled from.
// The AI only ever writes this format; our own code turns it into
// the live preview (HTML), Elementor JSON, and other outputs.

export type ElementorMode = 'pro' | 'free'

export type ImageRef = { src: string; alt: string }
export type Button = { label: string; url: string }
export type NavLink = { label: string; url: string }

export type Brand = {
  colors: {
    primary: string
    secondary: string
    accent: string
    dark: string
    light: string
    text: string
  }
  fonts: { heading: string; body: string }
  radius: number
  buttonShape: 'pill' | 'rounded' | 'square'
  shadow: 'none' | 'soft' | 'hard'
  headingCase: 'normal' | 'upper'
  /** 300 = light editorial serif, 700-800 = bold. */
  headingWeight?: number
  /** Small labels above headings: "caps" (tracked uppercase), "plain" (sentence case), "pill" (outlined pill), "none" (hidden). */
  labelStyle?: LabelStyle
  /** How the highlighted words in the hero headline look. */
  highlightStyle?: HighlightStyle
  /** "glass": cards and floating panels are frosted glass (translucent + blur). Missing = solid. */
  surface?: 'solid' | 'glass'
}
export const LABEL_STYLES = ['plain', 'pill', 'caps', 'none'] as const
export type LabelStyle = (typeof LABEL_STYLES)[number]
export const HIGHLIGHT_STYLES = ['none', 'italic', 'color', 'underline'] as const
export type HighlightStyle = (typeof HIGHLIGHT_STYLES)[number]

export type Tone = 'light' | 'alt' | 'dark' | 'primary'
export type Theme = 'light' | 'dark'

// Per-section look. Overrides the brand colours for THIS section only (e.g. "make the hero background red").
export type SectionStyle = {
  bg?: string // background colour
  text?: string // body text colour
  heading?: string // heading colour
  image?: ImageRef // background image
  overlay?: number // 0-90: darkness of the overlay on the background image
}

type Base = {
  id: string
  tone?: Tone
  eyebrow?: string
  style?: SectionStyle
  imageQuery?: string // English keywords used to find a matching stock photo
}

export const HERO_VARIANTS = ['centered', 'immersive', 'split', 'card', 'fullbleed'] as const
export type HeroVariant = (typeof HERO_VARIANTS)[number]

export type HeroSection = Base & {
  type: 'hero'
  variant: HeroVariant
  title: string
  highlight?: string
  subtitle: string
  primary: Button
  secondary?: Button
  image?: ImageRef
  badges?: string[]
  /** Software products without a real screenshot: draw a clean product-UI mockup instead of a stock photo. */
  mockup?: boolean
  /** Background video for immersive / fullbleed / card heroes: an https link to an .mp4/.webm file (e.g. from Pexels). */
  video?: string
  /** What stock video to look for when there is no video yet (filled from Pexels when a Pexels key is set). */
  videoQuery?: string
}
export type MarqueeSection = Base & { type: 'marquee'; items: string[] }
export type AboutSection = Base & {
  type: 'about'
  title: string
  text: string
  bullets?: string[]
  image?: ImageRef
  imageSide?: 'left' | 'right'
  button?: Button
}
export type CardItem = { icon: string; title: string; text: string; image?: ImageRef }
export const SERVICE_LAYOUTS = ['grid', 'bento'] as const
export type ServicesLayout = (typeof SERVICE_LAYOUTS)[number]
export type ServicesSection = Base & { type: 'services'; title: string; subtitle?: string; layout?: ServicesLayout; items: CardItem[] }
export type StepsSection = Base & { type: 'steps'; title: string; subtitle?: string; items: { title: string; text: string }[] }
export type ChecklistSection = Base & {
  type: 'checklist'
  title: string
  subtitle?: string
  items: { icon: string; title: string; text: string }[]
  image?: ImageRef
}
export type Plan = { name: string; price: string; period?: string; features: string[]; highlighted?: boolean; button: Button }
export type PricingSection = Base & { type: 'pricing'; title: string; subtitle?: string; plans: Plan[] }
export type StatsSection = Base & { type: 'stats'; items: { value: string; label: string }[] }
export type TestimonialsSection = Base & {
  type: 'testimonials'
  title: string
  items: { quote: string; name: string; role?: string; rating?: number }[]
}
export type GallerySection = Base & { type: 'gallery'; title?: string; images: ImageRef[] }
export type FaqSection = Base & { type: 'faq'; title: string; items: { q: string; a: string }[] }
export type CtaSection = Base & { type: 'cta'; title: string; text?: string; primary: Button; secondary?: Button; image?: ImageRef }
export type ContactSection = Base & {
  type: 'contact'
  title: string
  text?: string
  phone?: string
  email?: string
  address?: string
  hours?: string
  button?: Button
  form?: boolean // show an enquiry form (Elementor Pro: Form widget; site kit: a form plugin shortcode)
  formShortcode?: string
}
// Inner-page header: breadcrumb, big title, short intro, optional background photo.
export type PageHeroSection = Base & { type: 'pagehero'; title: string; subtitle?: string; image?: ImageRef }
// Long text (legal pages, policies). Each block: a heading + text; blank lines split paragraphs, "- " lines are bullets.
export type RichBlock = { heading: string; text: string }
export type RichTextSection = Base & { type: 'richtext'; title?: string; updated?: string; toc?: boolean; blocks: RichBlock[] }

export type Section =
  | HeroSection
  | MarqueeSection
  | AboutSection
  | ServicesSection
  | StepsSection
  | ChecklistSection
  | PricingSection
  | StatsSection
  | TestimonialsSection
  | GallerySection
  | FaqSection
  | CtaSection
  | ContactSection
  | PageHeroSection
  | RichTextSection

export const SECTION_TYPES = [
  'hero', 'marquee', 'about', 'services', 'steps', 'checklist', 'pricing',
  'stats', 'testimonials', 'gallery', 'faq', 'cta', 'contact', 'pagehero', 'richtext',
] as const

export type Site = {
  name: string
  logo?: ImageRef
  nav: NavLink[]
  phone?: string
  email?: string
  address?: string
  cta?: Button
  footerText?: string
  social?: { icon: string; url: string }[]
}

export type PageContent = { title: string; seo: { title: string; description: string }; sections: Section[] }
// Inner pages (About, Services, Contact, Privacy Policy, ...). The homepage stays in `page`.
export type InnerPage = PageContent & { id: string; slug: string; kind: 'page' | 'legal' }

export type DesignSpec = {
  site: Site
  brand: Brand
  page: PageContent
  pages: InnerPage[]
  motion: 'none' | 'subtle' | 'bold'
  theme: Theme
}

export const HOME = '' // page id of the homepage

export const pageSlug = (v: string) => v.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'page'

// The spec as seen from one page: `page` is that page. Every renderer/exporter works on a view.
export const pageView = (spec: DesignSpec, pageId: string = HOME): DesignSpec => {
  const pg = pageId ? spec.pages.find((x) => x.id === pageId || x.slug === pageId) : undefined
  return pg ? { ...spec, page: { title: pg.title, seo: pg.seo, sections: pg.sections } } : spec
}

// Puts an edited view back into the full spec (site, brand and style changes apply to every page).
export const withPage = (full: DesignSpec, pageId: string, view: DesignSpec): DesignSpec => {
  if (!pageId || !full.pages.some((x) => x.id === pageId)) return { ...view, pages: full.pages }
  return {
    ...view,
    page: full.page,
    pages: full.pages.map((x) => (x.id === pageId ? { ...x, title: view.page.title, seo: view.page.seo, sections: view.page.sections } : x)),
  }
}

export const allSections = (spec: DesignSpec): Section[] => [...spec.page.sections, ...spec.pages.flatMap((x) => x.sections)]


// A design direction = the visual style applied to the shared content.
export type Direction = {
  name: string
  concept: string
  brand: Brand
  heroVariant: HeroVariant
  servicesLayout: ServicesLayout
  motion: DesignSpec['motion']
  theme: Theme
}

// Icons valid in both Font Awesome 5 (Elementor) and Font Awesome 6 (preview, via aliases).
export const ICONS = [
  'paw', 'dog', 'cat', 'bone', 'heart', 'home', 'star', 'check', 'check-circle', 'shield-alt', 'clock',
  'calendar-alt', 'phone', 'envelope', 'map-marker-alt', 'user', 'users', 'smile', 'leaf', 'sun', 'moon',
  'bed', 'utensils', 'car', 'truck', 'shower', 'cut', 'medkit', 'first-aid', 'stethoscope',
  'hand-holding-heart', 'award', 'thumbs-up', 'bolt', 'rocket', 'cog', 'tools', 'wrench', 'laptop',
  'mobile-alt', 'code', 'chart-line', 'dollar-sign', 'credit-card', 'shopping-cart', 'gift', 'camera',
  'image', 'music', 'coffee', 'graduation-cap', 'book', 'briefcase', 'building', 'globe', 'lock', 'key',
  'comments', 'headset', 'seedling', 'tree', 'water', 'fire', 'snowflake', 'dumbbell', 'heartbeat', 'baby',
  'spa', 'palette', 'pencil-alt', 'lightbulb', 'handshake', 'map', 'plane', 'wifi', 'video', 'syringe',
  'pills', 'tooth', 'hammer', 'paint-roller', 'broom', 'recycle', 'store', 'tag', 'percent', 'trophy',
  'layer-group', 'cubes', 'project-diagram', 'sitemap', 'database', 'server', 'cloud', 'shield-virus', 'fingerprint',
  'robot', 'microchip', 'magic', 'chart-pie', 'chart-bar', 'bullseye', 'compass', 'route', 'sync', 'stream',
  'puzzle-piece', 'gem', 'crown', 'feather', 'hard-hat', 'drafting-compass', 'ruler-combined', 'warehouse',
  'industry', 'solar-panel', 'charging-station', 'wine-glass', 'concierge-bell', 'hotel', 'swimmer', 'running',
  'bicycle', 'paint-brush', 'pen-nib', 'scroll', 'balance-scale', 'gavel', 'file-contract', 'user-tie', 'user-md',
  'clinic-medical', 'hospital', 'eye', 'brain', 'hands-helping', 'people-carry', 'box-open', 'shipping-fast',
  'store-alt', 'money-bill-wave', 'piggy-bank', 'calculator', 'receipt', 'search', 'bell', 'inbox', 'paper-plane',
] as const

// Social networks (Font Awesome 5 brand icons, valid in Elementor's Social Icons widget).
export const SOCIAL_ICONS = ['facebook-f', 'instagram', 'linkedin-in', 'x-twitter', 'twitter', 'youtube', 'tiktok', 'pinterest-p', 'whatsapp', 'github', 'dribbble', 'behance'] as const

// Free Google Fonts the AI may choose from (all load in the preview and in Elementor).
export const FONTS = [
  'Fredoka', 'DM Sans', 'Inter', 'Plus Jakarta Sans', 'Manrope', 'Outfit', 'Sora', 'Urbanist', 'Poppins',
  'Montserrat', 'Raleway', 'Nunito', 'Quicksand', 'Lexend', 'Space Grotesk', 'Syne', 'Bricolage Grotesque',
  'Playfair Display', 'Fraunces', 'DM Serif Display', 'Cormorant Garamond', 'Libre Baskerville', 'Lora',
  'Merriweather', 'Archivo', 'Barlow', 'Work Sans', 'Rubik', 'Figtree', 'Onest', 'Unbounded', 'Lato',
  'Open Sans', 'Josefin Sans', 'Baloo 2', 'Righteous', 'Abril Fatface', 'Bebas Neue', 'Oswald', 'Anton',
  // Premium editorial / modern SaaS fonts (all on Google Fonts, so Elementor loads them without extra setup)
  'Newsreader', 'Instrument Serif', 'Instrument Sans', 'Geist', 'Inter Tight', 'Hanken Grotesk', 'Schibsted Grotesk',
  'Familjen Grotesk', 'Host Grotesk', 'Funnel Display', 'Funnel Sans', 'Red Hat Display', 'Gloock', 'Young Serif',
  'Bodoni Moda', 'EB Garamond', 'Crimson Pro', 'Spectral', 'Mona Sans', 'Hubot Sans', 'Albert Sans',
] as const

// Popular paid or non-Google fonts -> the closest Google font, so a brief that names them still gets the right feel.
const FONT_ALIASES: Record<string, string> = {
  satoshi: 'Onest', 'general sans': 'Albert Sans', 'clash display': 'Funnel Display', 'clash grotesk': 'Familjen Grotesk',
  'cabinet grotesk': 'Bricolage Grotesque', gambarino: 'Young Serif', gambetta: 'Fraunces', 'neue montreal': 'Inter Tight',
  'pp neue montreal': 'Inter Tight', 'helvetica neue': 'Inter Tight', helvetica: 'Inter Tight', 'sf pro': 'Inter',
  'sf pro display': 'Inter Tight', graphik: 'Inter Tight', 'söhne': 'Inter Tight', sohne: 'Inter Tight', aeonik: 'Host Grotesk',
  'gt america': 'Hanken Grotesk', 'gt walsheim': 'Outfit', 'circular': 'Figtree', 'avenir': 'Figtree', 'proxima nova': 'Figtree',
  'editorial new': 'Instrument Serif', 'pp editorial new': 'Instrument Serif', canela: 'Instrument Serif', tiempos: 'Newsreader',
  'tiempos headline': 'Newsreader', 'gt super': 'Fraunces', recoleta: 'Fraunces', 'times new roman': 'Newsreader', garamond: 'EB Garamond',
  'geist sans': 'Geist', futura: 'Outfit',
}

// ---------- Normalizing (AI output is never trusted as-is) ----------

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : fallback
const optStr = (v: unknown): string | undefined => {
  const s = str(v)
  return s ? s : undefined
}
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const hex = (v: unknown, fallback: string): string => {
  const s = str(v)
  return HEX.test(s) ? s : fallback
}
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback

export const icon = (v: unknown): string => {
  const s = str(v).replace(/^fa[srb]?\s+/, '').replace(/^fa-(solid|regular)\s+/, '').replace(/^fa-/, '')
  return (ICONS as readonly string[]).includes(s) ? s : 'check'
}

const font = (v: unknown, fallback: string): string => {
  const s = str(v).replace(/["']/g, '').split(',')[0]!.trim().toLowerCase()
  const match = (FONTS as readonly string[]).find((f) => f.toLowerCase() === s)
  if (match) return match
  if (FONT_ALIASES[s]) return FONT_ALIASES[s]!
  // Unknown font: keep its personality instead of a random default.
  if (/serif|garamond|caslon|baskerville|bodoni|didot|times|reader|tiempos|playfair|display serif/.test(s) && !/sans/.test(s)) return 'Newsreader'
  if (/mono|code/.test(s)) return 'Space Grotesk'
  return fallback
}

let idCounter = 0
export const newId = (prefix = 's'): string =>
  `${prefix}${Date.now().toString(36).slice(-4)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`

const image = (v: unknown): ImageRef | undefined => {
  if (!v) return undefined
  if (typeof v === 'string') return v ? { src: v, alt: '' } : undefined
  const o = v as Record<string, unknown>
  const src = str(o.src ?? o.url ?? o.file)
  return src ? { src, alt: str(o.alt) } : undefined
}
const button = (v: unknown, fallbackLabel = 'Learn more'): Button => {
  const o = (v ?? {}) as Record<string, unknown>
  if (typeof v === 'string') return { label: v, url: '#' }
  return { label: str(o.label ?? o.text, fallbackLabel), url: str(o.url ?? o.link, '#') || '#' }
}
const optButton = (v: unknown): Button | undefined => {
  if (!v) return undefined
  const b = button(v, '')
  return b.label ? b : undefined
}

export const DEFAULT_BRAND: Brand = {
  colors: {
    primary: '#10b981',
    secondary: '#0f172a',
    accent: '#facc15',
    dark: '#0b1220',
    light: '#f8fafc',
    text: '#1e293b',
  },
  fonts: { heading: 'Plus Jakarta Sans', body: 'Inter' },
  radius: 16,
  buttonShape: 'pill',
  shadow: 'soft',
  headingCase: 'normal',
  headingWeight: 600,
  labelStyle: 'plain',
  highlightStyle: 'none',
}

// Fonts that only come in one weight (asking for 300 or 700 would fake it).
export const SINGLE_WEIGHT_FONTS = ['Instrument Serif', 'DM Serif Display', 'Abril Fatface', 'Bebas Neue', 'Anton', 'Righteous', 'Gloock', 'Young Serif']

export const normalizeBrand = (v: unknown): Brand => {
  const o = (v ?? {}) as Record<string, any>
  const c = (o.colors ?? {}) as Record<string, unknown>
  const d = DEFAULT_BRAND
  const radius = Number(o.radius)
  const light = hex(c.light, d.colors.light)
  const dark = hex(c.dark, d.colors.dark)
  let text = hex(c.text, d.colors.text)
  // Body text sits on the light background: never let the AI pick an unreadable pair (e.g. white text on a dark-theme palette).
  if (contrastRatio(text, light) < 4.5) text = contrastRatio(dark, light) >= 4.5 ? dark : readableOn(light)
  return {
    colors: {
      primary: hex(c.primary, d.colors.primary),
      secondary: hex(c.secondary, d.colors.secondary),
      accent: hex(c.accent, d.colors.accent),
      dark,
      light,
      text,
    },
    fonts: {
      heading: font(o.fonts?.heading, d.fonts.heading),
      body: font(o.fonts?.body, d.fonts.body),
    },
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(40, Math.round(radius))) : d.radius,
    buttonShape: oneOf(o.buttonShape, ['pill', 'rounded', 'square'] as const, d.buttonShape),
    shadow: oneOf(o.shadow, ['none', 'soft', 'hard'] as const, d.shadow),
    headingCase: oneOf(o.headingCase, ['normal', 'upper'] as const, d.headingCase),
    // Left unset when missing, so projects made before these options keep their look (see brandLook).
    headingWeight: (() => {
      if (o.headingWeight === undefined || o.headingWeight === null) return undefined
      if (SINGLE_WEIGHT_FONTS.includes(font(o.fonts?.heading, d.fonts.heading))) return 400
      const w = Math.round(Number(o.headingWeight) / 100) * 100
      return Number.isFinite(w) && w >= 300 && w <= 800 ? w : undefined
    })(),
    labelStyle: o.labelStyle === undefined ? undefined : oneOf(o.labelStyle, LABEL_STYLES, 'plain'),
    highlightStyle: o.highlightStyle === undefined ? undefined : oneOf(o.highlightStyle, HIGHLIGHT_STYLES, 'none'),
    surface: o.surface === 'glass' ? 'glass' : undefined,
  }
}

const optHex = (v: unknown): string | undefined => (HEX.test(str(v)) ? str(v) : undefined)

export const normalizeStyle = (v: unknown): SectionStyle | undefined => {
  const o = (v ?? {}) as Record<string, unknown>
  const overlay = Number(o.overlay)
  const st: SectionStyle = {
    bg: optHex(o.bg ?? o.background ?? o.backgroundColor),
    text: optHex(o.text ?? o.color ?? o.textColor),
    heading: optHex(o.heading ?? o.headingColor),
    image: image(o.image ?? o.backgroundImage),
    overlay: Number.isFinite(overlay) ? Math.max(0, Math.min(90, Math.round(overlay))) : undefined,
  }
  const clean = Object.fromEntries(Object.entries(st).filter(([, x]) => x !== undefined)) as SectionStyle
  return Object.keys(clean).length ? clean : undefined
}

export const normalizeSection = (v: unknown): Section | null => {
  const o = (v ?? {}) as Record<string, any>
  const type = str(o.type) as Section['type']
  if (!(SECTION_TYPES as readonly string[]).includes(type)) return null
  const base = {
    id: str(o.id) || newId(),
    tone: oneOf(o.tone, ['light', 'alt', 'dark', 'primary'] as const, undefined as unknown as Tone) || undefined,
    eyebrow: optStr(o.eyebrow),
    style: normalizeStyle(o.style),
    imageQuery: optStr(o.imageQuery)?.slice(0, 80),
  }
  switch (type) {
    case 'hero':
      return {
        ...base, type,
        variant: oneOf(o.variant, HERO_VARIANTS, 'immersive'),
        title: str(o.title, 'Your headline here'),
        highlight: optStr(o.highlight),
        subtitle: str(o.subtitle),
        primary: button(o.primary, 'Get started'),
        secondary: optButton(o.secondary),
        image: image(o.image),
        badges: arr<unknown>(o.badges).map((b) => str(b)).filter(Boolean).slice(0, 4),
        mockup: o.mockup === true ? true : undefined,
        video: typeof o.video === 'string' && /^https:\/\/\S+$/i.test(o.video.trim()) ? o.video.trim() : undefined,
        videoQuery: optStr(o.videoQuery),
      }
    case 'marquee':
      return { ...base, type, items: arr<unknown>(o.items).map((i) => str(i)).filter(Boolean).slice(0, 10) }
    case 'about':
      return {
        ...base, type,
        title: str(o.title, 'About us'),
        text: str(o.text),
        bullets: arr<unknown>(o.bullets).map((b) => str(b)).filter(Boolean).slice(0, 6),
        image: image(o.image),
        imageSide: oneOf(o.imageSide, ['left', 'right'] as const, 'left'),
        button: optButton(o.button),
      }
    case 'services':
      return {
        ...base, type,
        title: str(o.title, 'Our services'),
        subtitle: optStr(o.subtitle),
        layout: o.layout === 'bento' ? 'bento' : undefined,
        items: arr<any>(o.items).slice(0, 9).map((i) => ({
          icon: icon(i?.icon), title: str(i?.title), text: str(i?.text), image: image(i?.image),
        })),
      }
    case 'steps':
      return {
        ...base, type,
        title: str(o.title, 'How it works'),
        subtitle: optStr(o.subtitle),
        items: arr<any>(o.items).slice(0, 6).map((i) => ({ title: str(i?.title), text: str(i?.text) })),
      }
    case 'checklist':
      return {
        ...base, type,
        title: str(o.title),
        subtitle: optStr(o.subtitle),
        items: arr<any>(o.items).slice(0, 10).map((i) => ({ icon: icon(i?.icon), title: str(i?.title), text: str(i?.text) })),
        image: image(o.image),
      }
    case 'pricing':
      return {
        ...base, type,
        title: str(o.title, 'Prices'),
        subtitle: optStr(o.subtitle),
        plans: arr<any>(o.plans).slice(0, 4).map((p) => ({
          name: str(p?.name), price: str(p?.price), period: optStr(p?.period),
          features: arr<unknown>(p?.features).map((f) => str(f)).filter(Boolean).slice(0, 8),
          highlighted: Boolean(p?.highlighted),
          button: button(p?.button, 'Book now'),
        })),
      }
    case 'stats':
      return {
        ...base, type,
        items: arr<any>(o.items).slice(0, 4).map((i) => ({ value: str(i?.value), label: str(i?.label) })),
      }
    case 'testimonials':
      return {
        ...base, type,
        title: str(o.title, 'What our clients say'),
        items: arr<any>(o.items).slice(0, 6).map((i) => ({
          quote: str(i?.quote), name: str(i?.name), role: optStr(i?.role),
          rating: Math.max(0, Math.min(5, Number(i?.rating) || 5)),
        })),
      }
    case 'gallery':
      return {
        ...base, type,
        title: optStr(o.title),
        images: arr<unknown>(o.images).map(image).filter((i): i is ImageRef => Boolean(i)).slice(0, 12),
      }
    case 'faq':
      return {
        ...base, type,
        title: str(o.title, 'Frequently asked questions'),
        items: arr<any>(o.items).slice(0, 10).map((i) => ({ q: str(i?.q ?? i?.question), a: str(i?.a ?? i?.answer) })),
      }
    case 'cta':
      return {
        ...base, type,
        title: str(o.title, 'Ready to get started?'),
        text: optStr(o.text),
        primary: button(o.primary, 'Contact us'),
        secondary: optButton(o.secondary),
        image: image(o.image),
      }
    case 'contact':
      return {
        ...base, type,
        title: str(o.title, 'Get in touch'),
        text: optStr(o.text),
        phone: optStr(o.phone), email: optStr(o.email), address: optStr(o.address), hours: optStr(o.hours),
        button: optButton(o.button),
        form: Boolean(o.form) || undefined,
        formShortcode: optStr(o.formShortcode)?.slice(0, 200),
      }
    case 'pagehero':
      return { ...base, type, title: str(o.title, 'Page title'), subtitle: optStr(o.subtitle), image: image(o.image) }
    case 'richtext':
      return {
        ...base, type,
        title: optStr(o.title),
        updated: optStr(o.updated),
        toc: o.toc === undefined ? undefined : Boolean(o.toc),
        blocks: arr<any>(o.blocks).slice(0, 24).map((b) => ({ heading: str(b?.heading), text: str(b?.text).slice(0, 6000) })).filter((b) => b.heading || b.text),
      }
  }
  return null
}

export const normalizeSite = (v: unknown): Site => {
  const o = (v ?? {}) as Record<string, any>
  return {
    name: str(o.name, 'Website'),
    logo: image(o.logo),
    nav: arr<any>(o.nav).slice(0, 7).map((n) => ({ label: str(n?.label ?? n), url: str(n?.url, '#') || '#' })).filter((n) => n.label),
    phone: optStr(o.phone),
    email: optStr(o.email),
    address: optStr(o.address),
    cta: optButton(o.cta),
    footerText: optStr(o.footerText),
    social: arr<any>(o.social).map((x) => ({ icon: oneOf(str(x?.icon).replace(/^fab?\s+fa-/, ''), SOCIAL_ICONS, 'facebook-f'), url: str(x?.url) }))
      .filter((x) => /^https?:\/\//.test(x.url)).slice(0, 6),
  }
}

const normalizePageContent = (v: unknown, siteName: string, fallbackTitle: string): PageContent => {
  const page = (v ?? {}) as Record<string, any>
  const title = str(page.title, fallbackTitle)
  return {
    title,
    seo: {
      title: str(page.seo?.title, `${title === 'Home' ? siteName : title} | ${title === 'Home' ? 'Home' : siteName}`).slice(0, 70),
      description: str(page.seo?.description).slice(0, 170),
    },
    sections: arr<unknown>(page.sections).map(normalizeSection).filter((s): s is Section => Boolean(s)),
  }
}

export const normalizePage = (v: unknown, siteName: string): InnerPage | null => {
  const o = (v ?? {}) as Record<string, any>
  const content = normalizePageContent(o, siteName, 'Page')
  if (!content.sections.length) return null
  return { ...content, id: str(o.id) || newId('p'), slug: pageSlug(str(o.slug) || content.title), kind: oneOf(o.kind, ['page', 'legal'] as const, 'page') }
}

export const normalizeSpec = (v: unknown): DesignSpec => {
  const o = (v ?? {}) as Record<string, any>
  const site = normalizeSite(o.site)
  const seen = new Set<string>(['home'])
  const pages = arr<unknown>(o.pages).map((x) => normalizePage(x, site.name)).filter((x): x is InnerPage => Boolean(x))
    .filter((x) => !seen.has(x.slug) && Boolean(seen.add(x.slug))).slice(0, 10)
  return {
    site,
    brand: normalizeBrand(o.brand),
    page: normalizePageContent(o.page, site.name, 'Home'),
    pages,
    motion: oneOf(o.motion, ['none', 'subtle', 'bold'] as const, 'subtle'),
    theme: oneOf(o.theme, ['light', 'dark'] as const, 'light'),
  }
}

export const normalizeDirection = (v: unknown): Direction => {
  const o = (v ?? {}) as Record<string, any>
  return {
    name: str(o.name, 'Direction'),
    concept: str(o.concept),
    brand: normalizeBrand(o.brand),
    heroVariant: oneOf(o.heroVariant, HERO_VARIANTS, 'immersive'),
    servicesLayout: oneOf(o.servicesLayout, SERVICE_LAYOUTS, 'grid'),
    motion: oneOf(o.motion, ['none', 'subtle', 'bold'] as const, 'bold'),
    theme: oneOf(o.theme, ['light', 'dark'] as const, 'light'),
  }
}

// Content (shared copy) + a direction (visual style) = a full design spec.
export const applyDirection = (content: DesignSpec, direction: Direction): DesignSpec => ({
  ...content,
  brand: direction.brand,
  motion: direction.motion,
  theme: direction.theme,
  page: {
    ...content.page,
    // Centred hero: draw the product mockup unless the owner uploaded a real screenshot (stock photos are not the product).
    sections: content.page.sections.map((s) => (s.type === 'hero' ? { ...s, variant: direction.heroVariant,
      ...(direction.heroVariant === 'centered' && s.mockup === undefined && (!s.image?.src || isExternal(s.image.src)) ? { mockup: true } : {}) }
      : s.type === 'services' ? { ...s, layout: direction.servicesLayout ?? s.layout } : s)),
  },
})

// ---------- Colour helpers ----------

const toRgb = (h: string): [number, number, number] => {
  let x = h.replace('#', '')
  if (x.length === 3) x = x.split('').map((c) => c + c).join('')
  const n = parseInt(x, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const luminance = (h: string): number => {
  const [r, g, b] = toRgb(h).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrastRatio = (a: string, b: string): number => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}
// Pick whichever of dark/white reads better on a background.
export const readableOn = (bg: string, dark = '#111111', light = '#ffffff'): string =>
  contrastRatio(bg, dark) >= contrastRatio(bg, light) ? dark : light

export const withAlpha = (h: string, alpha: number): string => {
  const [r, g, b] = toRgb(h)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export const mix = (a: string, b: string, t: number): string => {
  const ca = toRgb(a)
  const cb = toRgb(b)
  const m = ca.map((v, i) => Math.round(v + (cb[i] - v) * t))
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('')
}

// Background + text colours for a section tone. In a dark theme, "light"/"alt" sections become deep dark surfaces.
export const toneColors = (brand: Brand, tone: Tone, theme: Theme = 'light') => {
  const c = brand.colors
  if (theme === 'dark' && (tone === 'light' || tone === 'alt')) {
    const bg = tone === 'light' ? c.dark : mix(c.dark, '#ffffff', 0.04)
    return { bg, text: mix('#ffffff', bg, 0.28), heading: '#ffffff', card: mix(bg, '#ffffff', 0.06) }
  }
  switch (tone) {
    case 'dark':
      return { bg: c.dark, text: readableOn(c.dark, c.text, '#ffffff'), heading: readableOn(c.dark, c.dark, '#ffffff'), card: mix(c.dark, '#ffffff', 0.08) }
    case 'primary':
      return { bg: c.primary, text: readableOn(c.primary, c.dark, '#ffffff'), heading: readableOn(c.primary, c.dark, '#ffffff'), card: mix(c.primary, '#ffffff', 0.85) }
    case 'alt':
      return { bg: mix(c.light, c.primary, 0.08), text: c.text, heading: c.dark, card: '#ffffff' }
    default:
      return { bg: c.light, text: c.text, heading: c.dark, card: '#ffffff' }
  }
}

// Final colours of one section: tone colours, then the section's own style overrides on top.
export const sectionColors = (spec: Pick<DesignSpec, 'brand' | 'theme'>, s: Section, index: number) => {
  const base = toneColors(spec.brand, resolveTone(s, index), spec.theme)
  const st = s.style
  if (!st) return base
  const bg = st.bg ?? base.bg
  const changedBg = Boolean(st.bg) || Boolean(st.image?.src)
  const onImage = Boolean(st.image?.src)
  const text = st.text ?? (changedBg ? (onImage ? '#ffffff' : readableOn(bg, mix(spec.brand.colors.text, '#000000', 0.1), mix('#ffffff', bg, 0.15))) : base.text)
  const heading = st.heading ?? st.text ?? (changedBg ? (onImage ? '#ffffff' : readableOn(bg, spec.brand.colors.dark, '#ffffff')) : base.heading)
  const card = changedBg ? (readableOn(bg) === '#ffffff' ? mix(bg, '#ffffff', 0.08) : mix(bg, '#ffffff', 0.7)) : base.card
  return { bg, text, heading, card }
}

// Tone used when the AI did not set one: alternate light/alt, dark for social proof and CTA.
export const resolveTone = (s: Section, index: number): Tone => {
  if (s.tone) return s.tone
  if (s.type === 'marquee') return 'dark'
  if (s.type === 'testimonials') return 'dark'
  if (s.type === 'cta') return 'primary'
  if (s.type === 'pagehero') return 'dark'
  if (s.type === 'richtext') return 'light'
  if (s.type === 'stats') return 'alt'
  return index % 2 === 0 ? 'light' : 'alt'
}

/**
 * A label above every heading is a tell of AI-made pages. Drop labels that only repeat their heading,
 * then keep at most `max` (the hero's counts; the earliest others win).
 */
export const limitLabels = <S extends { eyebrow?: string; type: string } & Record<string, unknown>>(sections: S[], max = 3): S[] => {
  let kept = 0
  return sections.map((s) => {
    if (!s.eyebrow) return s
    const title = typeof s.title === 'string' ? s.title.toLowerCase() : ''
    const redundant = s.type !== 'hero' && title.includes(s.eyebrow.toLowerCase().trim())
    if (redundant || kept >= max) { const { eyebrow: _drop, ...rest } = s; return rest as S }
    kept++
    return s
  })
}

export const isExternal = (src: string) => /^(https?:)?\/\//.test(src) || src.startsWith('data:')
