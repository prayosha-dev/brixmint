// Renders a DesignSpec to a complete HTML page (live preview + HTML export).
// The Elementor compiler (elementor.ts) mirrors this layout with native containers/widgets
// and reuses the same class names, so the shared "premium" CSS below styles both.
import {
  type Brand, type Button, type DesignSpec, type ImageRef, type Section, SINGLE_WEIGHT_FONTS,
  isExternal, mix, readableOn, resolveTone, sectionColors, withAlpha,
} from './spec.ts'

export type RenderOptions = {
  assetBase: string // where uploaded files are served from, e.g. /files/<projectId>
  editable?: boolean // adds click-to-select and double-click-to-edit
  selectedId?: string
}

const esc = (s: string = ''): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const fontUrl = (b: Brand) => {
  // Google accepts a weight list even when a family lacks some of them; the heading font also gets real italics.
  const fams = [...new Set([b.fonts.heading, b.fonts.body])]
    .map((f) => `family=${f.replace(/ /g, '+')}:${f === b.fonts.heading
      ? 'ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300;1,400;1,600'
      : 'wght@300;400;500;600;700;800'}`)
    .join('&')
  return `https://fonts.googleapis.com/css2?${fams}&display=swap`
}

export const resolveSrc = (src: string, assetBase: string) =>
  isExternal(src) ? src : `${assetBase}/${encodeURIComponent(src)}`

// Long text: blank lines split paragraphs, lines starting with "- " or "• " become a bullet list.
export const richHtml = (text: string): string => text.split(/\n\s*\n/).map((para) => {
  const lines = para.split('\n').map((l) => l.trim()).filter(Boolean)
  let out = ''
  let list: string[] = []
  let words: string[] = []
  const flush = () => {
    if (words.length) out += `<p>${esc(words.join(' '))}</p>`
    if (list.length) out += `<ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    words = []; list = []
  }
  for (const l of lines) {
    const m = l.match(/^[-•*]\s+(.*)$/)
    if (m) { if (words.length) { out += `<p>${esc(words.join(' '))}</p>`; words = [] } list.push(m[1]!) } else { if (list.length) flush(); words.push(l) }
  }
  flush()
  return out
}).join('')

// Resolved look settings (projects saved before these options existed keep their old look).
export const brandLook = (b: Brand) => ({
  hw: SINGLE_WEIGHT_FONTS.includes(b.fonts.heading) ? 400 : b.headingWeight ?? 700,
  label: b.labelStyle ?? 'caps',
  hl: b.highlightStyle ?? 'color',
})

export type BentoSpan = 'lg' | 's' | 'third' | 'half' | 'full'
// Bento grid: one large tile, two beside it, then rows of three (a last row of one or two fills the width).
export const bentoSpans = (n: number): BentoSpan[] => {
  if (n < 4) return Array.from({ length: n }, (): BentoSpan => 'third')
  const out: BentoSpan[] = ['lg', 's', 's']
  const rest = n - 3
  const lastRow = rest % 3
  for (let k = 0; k < rest; k++) {
    const inLast = k >= rest - lastRow
    out.push(!inLast ? 'third' : lastRow === 1 ? 'full' : 'half')
  }
  return out
}

/**
 * A clean, product-style app screen drawn in HTML for software companies that have no real screenshot yet.
 * Self-contained (its colours and fonts are set on the wrapper) so it also works inside an Elementor HTML widget.
 * Numbers come only from the site's own stats; without them it shows neutral placeholder bars.
 */
export const uiMockup = (spec: DesignSpec): string => {
  const b = spec.brand
  const c = b.colors
  const secs = spec.page.sections
  const find = <K extends Section['type']>(type: K) => secs.find((x) => x.type === type) as Extract<Section, { type: K }> | undefined
  const svc = find('services')
  const stats = find('stats')
  const steps = find('steps')
  const hero = find('hero')
  const short = (v: string, n: number) => (v.length > n ? `${v.slice(0, n - 1).trim()}…` : v)
  const nav = ['Overview', ...(svc?.items ?? []).slice(0, 4).map((x) => x.title)]
  const fromBadges = (hero?.badges ?? []).map((x) => x.match(/^([\d.,]+\s?[%xX+]?|[$€£₹][\d.,]+\s?[kKmMbB]?)\s+(.{3,})$/))
    .filter((m): m is RegExpMatchArray => Boolean(m)).map((m) => ({ value: m[1], label: m[2] }))
  const kpis = (stats?.items?.length ? stats.items : fromBadges).slice(0, 3)
  const rows = (steps?.items ?? svc?.items ?? []).slice(0, 4).map((x) => x.title)
  const status = ['Live', 'Running', 'Review', 'Draft']
  const kpiHtml = [...kpis, undefined, undefined, undefined].slice(0, 3).map((k) => `<div class="bx-ui-kpi">${k
    ? `<span>${esc(short(k.label, 26))}</span><strong>${esc(k.value)}</strong>`
    : '<span class="bx-ui-sk" style="width:55%"></span><span class="bx-ui-sk bx-ui-sk-lg"></span>'}<i class="bx-ui-spark"></i></div>`).join('')
  const host = spec.site.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app'
  return `<div class="bx-ui" aria-hidden="true" style="--ui-p:${c.primary};--ui-pfg:${readableOn(c.primary, c.dark, '#ffffff')};--ui-a:${c.accent};--ui-fh:'${b.fonts.heading}',sans-serif;--ui-fb:'${b.fonts.body}',sans-serif">
<div class="bx-ui-bar"><i></i><i></i><i></i><span>app.${esc(host)}.com</span></div>
<div class="bx-ui-body"><div class="bx-ui-side"><div class="bx-ui-brand"><b></b>${esc(short(spec.site.name, 18))}</div>
<ul>${nav.map((n, k) => `<li${k === 0 ? ' class="on"' : ''}><i></i>${esc(short(n, 22))}</li>`).join('')}</ul></div>
<div class="bx-ui-main"><div class="bx-ui-top"><span>Workspace / <b>Overview</b></span><em>${esc(short(hero?.primary.label || 'New', 18))}</em></div>
<div class="bx-ui-kpis">${kpiHtml}</div>
<div class="bx-ui-grid"><div class="bx-ui-chart"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><path d="M0 98 C40 92 60 70 95 74 S150 50 185 46 S240 30 300 12 L300 120 L0 120Z" fill="${withAlpha(c.primary, 0.14)}"/><path class="bx-ui-line" d="M0 98 C40 92 60 70 95 74 S150 50 185 46 S240 30 300 12" fill="none" stroke="${c.primary}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>
<ul class="bx-ui-list">${(rows.length ? rows : ['', '', '', '']).map((r, k) => `<li><i style="background:${k === 0 ? c.accent : k === 1 ? c.primary : '#c9ced8'}"></i>${r ? esc(short(r, 28)) : '<span class="bx-ui-sk" style="width:70%"></span>'}<em>${status[k]}</em></li>`).join('')}</ul></div></div></div></div>`
}

// CSS for uiMockup (used in the page CSS and inside the Elementor HTML widget).
export const MOCKUP_CSS = `.bx-ui{--ui-line:#e6e8ee;font-family:var(--ui-fb);background:#fff;color:#1d2230;border-radius:14px;overflow:hidden;font-size:12px;line-height:1.4;text-align:left;box-shadow:0 40px 90px -30px rgba(5,10,40,.45),0 0 0 1px rgba(0,0,0,.04)}
.bx-ui *{box-sizing:border-box;margin:0;padding:0}
.bx-ui-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;background:#f5f6f9;border-bottom:1px solid var(--ui-line,#e6e8ee)}
.bx-ui-bar i{width:9px;height:9px;border-radius:50%;background:#d9dce4}
.bx-ui-bar span{margin:0 auto;padding:3px 14px;border-radius:6px;background:#fff;border:1px solid #e6e8ee;color:#8a90a0;font-size:11px}
.bx-ui-body{display:grid;grid-template-columns:190px 1fr;min-height:400px}
.bx-ui-side{background:#fafbfc;border-right:1px solid #e6e8ee;padding:16px 12px}
.bx-ui-brand{display:flex;align-items:center;gap:8px;font-family:var(--ui-fh);font-weight:600;font-size:13px;margin-bottom:18px;color:#141824}
.bx-ui-brand b{width:20px;height:20px;border-radius:6px;background:var(--ui-p)}
.bx-ui-side ul{list-style:none;display:grid;gap:3px}
.bx-ui-side li{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:7px;color:#5c6372;white-space:nowrap;overflow:hidden}
.bx-ui-side li i{width:12px;height:12px;border-radius:4px;border:1.5px solid #b8bdc9;flex:none}
.bx-ui-side li.on{background:#eceef3;color:#1d2230;font-weight:600}
.bx-ui-side li.on i{border-color:var(--ui-p);background:var(--ui-p)}
.bx-ui-main{padding:16px 18px;background:#f3f4f7;display:grid;gap:14px;align-content:start}
.bx-ui-top{display:flex;justify-content:space-between;align-items:center;color:#8a90a0}
.bx-ui-top b{color:#1d2230}
.bx-ui-top em{font-style:normal;background:var(--ui-p);color:var(--ui-pfg);padding:6px 12px;border-radius:999px;font-weight:600;font-size:11px}
.bx-ui-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.bx-ui-kpi{position:relative;background:#fff;border:1px solid #e6e8ee;border-radius:10px;padding:12px 14px;display:grid;gap:6px;overflow:hidden}
.bx-ui-kpi span{color:#8a90a0;font-size:11px}
.bx-ui-kpi strong{font-family:var(--ui-fh);font-size:22px;font-weight:600;letter-spacing:-.02em;color:#141824}
.bx-ui-spark{position:absolute;right:12px;bottom:14px;width:46px;height:16px;border-bottom:2px solid var(--ui-a);border-radius:0 0 40% 0;opacity:.9}
.bx-ui-grid{display:grid;grid-template-columns:1.35fr 1fr;gap:10px}
.bx-ui-chart{background:#fff;border:1px solid #e6e8ee;border-radius:10px;padding:14px 10px 0;height:170px}
.bx-ui-chart svg{width:100%;height:100%;display:block}
.bx-ui-list{list-style:none;background:#fff;border:1px solid #e6e8ee;border-radius:10px;padding:6px 12px}
.bx-ui-list li{display:flex;align-items:center;gap:9px;padding:9px 0;border-bottom:1px solid #f0f1f4;white-space:nowrap;overflow:hidden;color:#1d2230}
.bx-ui-list li:last-child{border:0}
.bx-ui-list li i{width:8px;height:8px;border-radius:50%;flex:none}
.bx-ui-list li em{margin-left:auto;font-style:normal;font-size:10.5px;color:#8a90a0;background:#f3f4f7;padding:2px 8px;border-radius:999px}
.bx-ui-sk{display:inline-block;height:9px;border-radius:5px;background:#e8eaf0}
.bx-ui-sk-lg{height:16px;width:40%}
@media (max-width:767px){.bx-ui-body{grid-template-columns:1fr;min-height:0}.bx-ui-side{display:none}.bx-ui-kpis{grid-template-columns:1fr 1fr}.bx-ui-kpi:nth-child(3){display:none}.bx-ui-grid{grid-template-columns:1fr}.bx-ui-list{display:none}}
`

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '★'

// Titles of the services, used in the footer's "Services" column.
export const footerServices = (spec: DesignSpec) =>
  (spec.page.sections.find((s) => s.type === 'services') as Extract<Section, { type: 'services' }> | undefined)?.items.map((i) => i.title).filter(Boolean).slice(0, 5) ?? []

// Transparent logos (PNG/SVG/WebP) turn white on the dark footer; others get a small light plate.
export const footLogoClass = (src?: string) => (src && /\.(png|svg|webp)$/i.test(src) ? 'bx-logo-foot' : 'bx-logo-plate')

export const LEGAL_LINKS = [
  { label: 'Privacy Policy', url: '/privacy-policy/' },
  { label: 'Terms & Conditions', url: '/terms-and-conditions/' },
]

export const renderHtml = (spec: DesignSpec, opts: RenderOptions): string => {
  const { editable = false } = opts
  const b = spec.brand
  const c = b.colors

  // Editable text: in editor mode each text gets a data-edit path the app can write back to.
  const t = (path: string, value: string | undefined, tag = 'span', cls = '') => {
    if (!value && !editable) return ''
    const attrs = `${cls ? ` class="${cls}"` : ''}${editable ? ` data-edit="${path}"` : ''}`
    return `<${tag}${attrs}>${esc(value ?? '')}</${tag}>`
  }
  const titleWithHighlight = (path: string, title: string, highlight: string | undefined, tag: string, cls: string) => {
    let inner = esc(title)
    if (highlight && title.includes(highlight)) inner = esc(title).replace(esc(highlight), `<mark>${esc(highlight)}</mark>`)
    return `<${tag} class="${cls}"${editable ? ` data-edit="${path}"` : ''}>${inner}</${tag}>`
  }
  const src = (ref: ImageRef) => esc(resolveSrc(ref.src, opts.assetBase))
  const img = (ref: ImageRef | undefined, cls = '', label = 'Image') =>
    ref?.src
      ? `<img class="${cls}" src="${src(ref)}" alt="${esc(ref.alt)}" loading="lazy" />`
      : `<div class="bx-ph ${cls}" role="img" aria-label="${esc(label)}"><i class="fas fa-image"></i><span>${esc(label)}</span></div>`
  const btn = (bt: Button | undefined, kind: 'primary' | 'secondary' | 'light', path: string) =>
    bt?.label
      ? `<a class="bx-btn bx-btn-${kind}" href="${esc(bt.url || '#')}">${t(path + '.label', bt.label)}${kind !== 'secondary' ? ' <i class="fas fa-arrow-right"></i>' : ''}</a>`
      : ''
  const head = (s: Section, i: number, title: string, subtitle?: string, mode: 'center' | 'left' | 'split' = 'center') => {
    const eb = s.eyebrow || editable ? t(`page.sections.${i}.eyebrow`, s.eyebrow, 'span', 'bx-eyebrow') : ''
    const h = t(`page.sections.${i}.title`, title, 'h2', 'bx-h2 bx-split')
    const sub = subtitle !== undefined ? t(`page.sections.${i}.subtitle`, subtitle, 'p', 'bx-sub') : ''
    if (mode === 'split' && sub) {
      return `<div class="bx-head bx-head-split bx-reveal"><div class="bx-head-l">${eb}${h}</div><div class="bx-head-r">${sub}</div></div>`
    }
    return `<div class="bx-head${mode === 'center' ? ' bx-center' : ''} bx-reveal">${eb}${h}${sub}</div>`
  }

  const sectionHtml = (s: Section, i: number): string => {
    const col = sectionColors(spec, s, i)
    const p = `page.sections.${i}`
    const bgImg = s.style?.image?.src
    const vars = `--bg:${col.bg};--fg:${col.text};--hd:${col.heading};--card:${col.card};--card-fg:${readableOn(col.card, c.text, '#ffffff')};--card-hd:${readableOn(col.card, c.dark, '#ffffff')};--line:${withAlpha(readableOn(col.bg), 0.1)}`
      + (bgImg ? `;--sec-img:url('${src(s.style!.image!)}');--ov:${(s.style?.overlay ?? 55) / 100}` : '')
    const open = (extra = '') =>
      `<section id="${esc(s.id)}" data-sec="${esc(s.id)}" class="bx-sec bx-s-${s.type}${bgImg ? ' has-bg-img' : ''}${readableOn(col.bg) === '#ffffff' ? ' is-dark' : ''}${extra}${opts.selectedId === s.id ? ' bx-selected' : ''}" style="${vars}">`
    switch (s.type) {
      case 'hero': {
        // A solid section colour chosen by the user wins over the photo ("make the hero background red").
        const solid = Boolean(s.style?.bg && !s.style?.image?.src)
        const heroImg = solid ? undefined : s.image?.src ? s.image : s.style?.image
        const badges = s.badges?.length
          ? `<ul class="bx-badges">${s.badges.map((x, k) => `<li><i class="fas fa-check-circle"></i>${t(`${p}.badges.${k}`, x)}</li>`).join('')}</ul>`
          : ''
        const copy = (light: boolean) => `
          <div class="bx-hero-copy">
            ${s.eyebrow || editable ? t(`${p}.eyebrow`, s.eyebrow, 'span', 'bx-eyebrow bx-reveal') : ''}
            ${titleWithHighlight(`${p}.title`, s.title, s.highlight, 'h1', 'bx-h1 bx-split')}
            ${t(`${p}.subtitle`, s.subtitle, 'p', 'bx-lead bx-reveal')}
            <div class="bx-actions bx-reveal">${btn(s.primary, light ? 'light' : 'primary', `${p}.primary`)}${btn(s.secondary, 'secondary', `${p}.secondary`)}</div>
          </div>`
        const video = s.video ? `<video class="bx-hero-video" src="${esc(s.video)}" autoplay muted loop playsinline preload="metadata" aria-hidden="true"${heroImg?.src ? ` poster="${src(heroImg)}"` : ''}></video>` : ''
        const bg = video
          ? `<div class="bx-hero-bg">${heroImg?.src ? `<img src="${src(heroImg)}" alt="${esc(heroImg.alt)}" />` : ''}${video}</div>`
          : heroImg?.src
          ? `<div class="bx-hero-bg"><img src="${src(heroImg)}" alt="${esc(heroImg.alt)}" /></div>`
          : solid ? `<div class="bx-hero-bg" style="background:${esc(s.style!.bg!)}"></div>` : '<div class="bx-hero-bg bx-mesh"></div>'
        const shade = solid && !video ? '' : '<div class="bx-hero-shade"></div>'
        const darkCls = solid && !video ? '' : ' is-dark'
        const light = !solid || readableOn(col.bg) === '#ffffff'
        if (s.variant === 'centered') {
          // Editorial SaaS hero: centred headline on the brand colour, the product rising underneath.
          const hcBg = s.style?.bg ?? c.primary
          const hcLight = readableOn(hcBg) === '#ffffff'
          const photo = s.style?.image?.src ? s.style.image : undefined
          const media = s.mockup || !s.image?.src ? uiMockup(spec) : `<div class="bx-hc-shot"><div class="bx-ui-bar"><i></i><i></i><i></i></div>${img(s.image, 'bx-cover', 'Product screenshot')}</div>`
          return `${open(` bx-hero-centered${hcLight ? ' is-dark' : ''}`)}${photo ? `<div class="bx-hero-bg"><img src="${src(photo)}" alt="${esc(photo.alt)}" /></div><div class="bx-hero-shade"></div>` : s.style?.bg ? `<div class="bx-hero-bg" style="background:${esc(s.style.bg)}"></div>` : ''}
                        <div class="bx-wrap bx-hero-in bx-hc-in">${copy(hcLight)}${badges ? `<div class="bx-reveal">${badges}</div>` : ''}</div>
            <div class="bx-wrap bx-hc-stage"><div class="bx-hc-frame">${media}</div></div></section>`
        }
        if (s.variant === 'split') {
          return `${open(' bx-hero-split')}<div class="bx-wrap bx-split-grid">
            <div>${copy(false)}${badges ? `<div class="bx-reveal">${badges}</div>` : ''}</div>
            <div class="bx-hero-media-wrap"><div class="bx-hero-media bx-img-reveal">${img(s.image, 'bx-cover', 'Hero image')}</div>
              ${s.badges?.length ? `<div class="bx-float bx-float-a bx-reveal"><span class="bx-float-ic"><i class="fas fa-star"></i></span><strong>${esc(s.badges[0])}</strong></div>` : ''}
              ${s.badges && s.badges.length > 1 ? `<div class="bx-float bx-float-b bx-reveal"><span class="bx-float-ic"><i class="fas fa-check"></i></span><strong>${esc(s.badges[1])}</strong></div>` : ''}
            </div></div></section>`
        }
        if (s.variant === 'immersive') {
          return `${open(` bx-hero-immersive${darkCls}`)}${bg}${shade}
            <div class="bx-wrap bx-hero-in">${copy(light)}
              ${badges ? `<aside class="bx-glass bx-reveal">${badges}</aside>` : ''}
            </div><div class="bx-scroll-cue" aria-hidden="true"><span></span></div></section>`
        }
        // card (inset rounded) or fullbleed (edge to edge), both centred
        return `${open(` bx-hero-${s.variant}${darkCls}`)}<div class="bx-hero-frame">${bg}${shade}
          <div class="bx-wrap bx-hero-in bx-center">${copy(light)}${badges ? `<div class="bx-reveal">${badges}</div>` : ''}</div></div></section>`
      }
      case 'marquee': {
        const items = s.items.map((x, k) => `<span class="bx-mq-item">${t(`${p}.items.${k}`, x)}</span><span class="bx-dot"></span>`).join('')
        return `${open()}<div class="bx-mq"><div class="bx-mq-track">${items}${items.replace(/data-edit="[^"]*"/g, '').replace(/class="(bx-mq-item|bx-dot)"/g, 'class="$1 bx-mq-dup" aria-hidden="true"')}</div></div></section>`
      }
      case 'about':
        return `${open()}<div class="bx-wrap bx-two ${s.imageSide === 'right' ? 'bx-rev' : ''}">
          <div class="bx-media bx-img-reveal">${img(s.image, 'bx-cover', 'About image')}</div>
          <div class="bx-copy">
            ${head(s, i, s.title, undefined, 'left')}
            ${t(`${p}.text`, s.text, 'p', 'bx-text bx-reveal')}
            ${s.bullets?.length ? `<ul class="bx-ticks bx-reveal">${s.bullets.map((x, k) => `<li><i class="fas fa-check"></i>${t(`${p}.bullets.${k}`, x)}</li>`).join('')}</ul>` : ''}
            <div class="bx-reveal">${btn(s.button, 'primary', `${p}.button`)}</div>
          </div></div></section>`
      case 'services': {
        if (s.layout === 'bento' && s.items.length >= 4) {
          const spans = bentoSpans(s.items.length)
          return `${open()}<div class="bx-wrap">${head(s, i, s.title, s.subtitle, 'split')}
          <div class="bx-bento bx-stagger">${s.items.map((it, k) => `
            <article class="bx-card bx-bt bx-bt-${spans[k]}${it.image?.src ? ' has-img' : ''}">
              <span class="bx-icon"><i class="fas fa-${it.icon}"></i></span>
              <div class="bx-bt-copy">${t(`${p}.items.${k}.title`, it.title, 'h3', 'bx-h3')}
              ${t(`${p}.items.${k}.text`, it.text, 'p', 'bx-text')}</div>
              ${it.image?.src && spans[k] === 'lg' ? `<div class="bx-bt-media">${img(it.image, 'bx-cover')}</div>` : ''}
            </article>`).join('')}
          </div></div></section>`
        }
        return `${open()}<div class="bx-wrap">${head(s, i, s.title, s.subtitle, 'split')}
          <div class="bx-grid bx-stagger">${s.items.map((it, k) => `
            <article class="bx-card bx-svc${it.image?.src ? ' has-img' : ''}">
              ${it.image?.src ? `<div class="bx-card-media">${img(it.image, 'bx-cover')}</div>` : `<span class="bx-icon"><i class="fas fa-${it.icon}"></i></span>`}
              ${t(`${p}.items.${k}.title`, it.title, 'h3', 'bx-h3')}
              ${t(`${p}.items.${k}.text`, it.text, 'p', 'bx-text')}
            </article>`).join('')}
          </div></div></section>`
      }
      case 'steps':
        return `${open()}<div class="bx-wrap">${head(s, i, s.title, s.subtitle, 'split')}
          <ol class="bx-grid bx-steps bx-stagger">${s.items.map((it, k) => `
            <li class="bx-card bx-step"><span class="bx-num">${String(k + 1).padStart(2, '0')}</span>
              ${t(`${p}.items.${k}.title`, it.title, 'h3', 'bx-h3')}
              ${t(`${p}.items.${k}.text`, it.text, 'p', 'bx-text')}</li>`).join('')}
          </ol></div></section>`
      case 'checklist':
        return `${open()}<div class="bx-wrap ${s.image?.src ? 'bx-two' : ''}">
          ${s.image?.src ? `<div class="bx-media bx-img-reveal">${img(s.image, 'bx-cover')}</div>` : ''}
          <div>${head(s, i, s.title, s.subtitle, s.image?.src ? 'left' : 'center')}
          <ul class="bx-checks bx-stagger ${s.image?.src ? '' : 'bx-checks-2'}">${s.items.map((it, k) => `
            <li><span class="bx-icon bx-icon-sm"><i class="fas fa-${it.icon}"></i></span><div>
              ${t(`${p}.items.${k}.title`, it.title, 'h3', 'bx-h4')}
              ${t(`${p}.items.${k}.text`, it.text, 'p', 'bx-text')}</div></li>`).join('')}
          </ul></div></div></section>`
      case 'pricing':
        return `${open()}<div class="bx-wrap">${head(s, i, s.title, s.subtitle)}
          <div class="bx-grid bx-prices bx-stagger">${s.plans.map((pl, k) => `
            <article class="bx-card bx-plan${pl.highlighted ? ' is-hl' : ''}">
              ${pl.highlighted ? '<span class="bx-ribbon">Most popular</span>' : ''}
              ${t(`${p}.plans.${k}.name`, pl.name, 'h3', 'bx-h3')}
              <div class="bx-price">${t(`${p}.plans.${k}.price`, pl.price, 'span', 'bx-amount')}${pl.period || editable ? t(`${p}.plans.${k}.period`, pl.period, 'span', 'bx-period') : ''}</div>
              <ul class="bx-ticks">${pl.features.map((f, j) => `<li><i class="fas fa-check"></i>${t(`${p}.plans.${k}.features.${j}`, f)}</li>`).join('')}</ul>
              ${btn(pl.button, pl.highlighted ? 'primary' : 'secondary', `${p}.plans.${k}.button`)}
            </article>`).join('')}
          </div></div></section>`
      case 'stats':
        return `${open()}<div class="bx-wrap"><div class="bx-stats-grid bx-stagger">${s.items.map((it, k) => {
          const m = it.value.match(/^([^\d]*)([\d][\d,]*)(.*)$/)
          const val = m && !editable
            ? `<strong class="bx-stat-v">${esc(m[1])}<span class="bx-count" data-to="${m[2].replace(/,/g, '')}">${esc(m[2])}</span>${esc(m[3])}</strong>`
            : t(`${p}.items.${k}.value`, it.value, 'strong', 'bx-stat-v')
          return `<div class="bx-stat">${val}${t(`${p}.items.${k}.label`, it.label, 'span', 'bx-stat-l')}</div>`
        }).join('')}
          </div></div></section>`
      case 'testimonials':
        return `${open()}<div class="bx-wrap">${head(s, i, s.title)}
          <div class="bx-grid bx-stagger">${s.items.map((it, k) => `
            <figure class="bx-card bx-quote">
              <i class="fas fa-quote-left bx-qmark" aria-hidden="true"></i>
              <div class="bx-stars" aria-label="${it.rating || 5} out of 5">${'<i class="fas fa-star"></i>'.repeat(it.rating || 5)}</div>
              ${t(`${p}.items.${k}.quote`, it.quote, 'blockquote', 'bx-text')}
              <figcaption><span class="bx-avatar">${esc(initials(it.name))}</span><span>${t(`${p}.items.${k}.name`, it.name, 'strong')}${it.role || editable ? t(`${p}.items.${k}.role`, it.role, 'small') : ''}</span></figcaption>
            </figure>`).join('')}
          </div></div></section>`
      case 'gallery':
        return `${open()}<div class="bx-wrap">${s.title || editable ? head(s, i, s.title ?? '') : ''}
          <div class="bx-gallery bx-stagger">${(s.images.length ? s.images : [undefined, undefined, undefined, undefined, undefined]).map((im) => `<div class="bx-g-item">${img(im, 'bx-cover', 'Gallery image')}</div>`).join('')}</div>
          </div></section>`
      case 'faq':
        return `${open()}<div class="bx-wrap bx-faq-wrap">${head(s, i, s.title, undefined, 'left')}
          <div class="bx-faq bx-stagger">${s.items.map((it, k) => `
            <details${k === 0 ? ' open' : ''}><summary>${t(`${p}.items.${k}.q`, it.q)}<i class="fas fa-plus"></i></summary>
            ${t(`${p}.items.${k}.a`, it.a, 'p', 'bx-text')}</details>`).join('')}
          </div></div></section>`
      case 'cta': {
        const ctaImg = s.image?.src ? s.image : undefined
        return `${open()}<div class="bx-wrap"><div class="bx-cta-box${ctaImg ? ' has-img' : ''} bx-reveal">
          ${ctaImg ? `<img class="bx-cta-img" src="${src(ctaImg)}" alt="" />` : ''}
          <div class="bx-cta-copy">${t(`${p}.title`, s.title, 'h2', 'bx-h2')}
          ${s.text || editable ? t(`${p}.text`, s.text, 'p', 'bx-sub') : ''}</div>
          <div class="bx-actions">${btn(s.primary, 'light', `${p}.primary`)}${btn(s.secondary, 'secondary', `${p}.secondary`)}</div>
          </div></div></section>`
      }
      case 'contact': {
        const rows: [string, string, string | undefined][] = [
          ['phone', 'phone', s.phone], ['envelope', 'email', s.email], ['map-marker-alt', 'address', s.address], ['clock', 'hours', s.hours],
        ]
        const list = (cls: string) => `<ul class="${cls} bx-contact-list bx-reveal">${rows.filter(([, , v]) => v || editable).map(([ic, key, v]) => `
            <li><span class="bx-icon bx-icon-sm"><i class="fas fa-${ic}"></i></span>${t(`${p}.${key}`, v)}</li>`).join('')}</ul>`
        if (s.form) {
          return `${open(' bx-has-form')}<div class="bx-wrap bx-two bx-contact-form">
            <div>${head(s, i, s.title, s.text, 'left')}${list('bx-contact-plain')}</div>
            <form class="bx-card bx-form bx-reveal" onsubmit="return false" aria-label="Enquiry form">
              <div class="bx-form-row"><label>Name<input type="text" name="name" autocomplete="name" /></label><label>Email<input type="email" name="email" autocomplete="email" /></label></div>
              <label>Phone<input type="tel" name="phone" autocomplete="tel" /></label>
              <label>Message<textarea name="message" rows="5"></textarea></label>
              <button type="submit" class="bx-btn bx-btn-primary">${esc(s.button?.label || 'Send message')} <i class="fas fa-arrow-right"></i></button>
            </form></div></section>`
        }
        return `${open()}<div class="bx-wrap bx-two">
          <div>${head(s, i, s.title, s.text, 'left')}<div class="bx-reveal">${btn(s.button, 'primary', `${p}.button`)}</div></div>
          ${list('bx-card')}
          </div></section>`
      }
      case 'pagehero': {
        const photo = s.image?.src ? s.image : undefined
        const mesh = !photo && !s.style?.bg && !s.style?.image?.src && resolveTone(s, i) === 'dark'
        return `${open(photo ? ' has-photo is-dark' : '')}${photo ? `<div class="bx-hero-bg"><img src="${src(photo)}" alt="${esc(photo.alt)}" /></div><div class="bx-hero-shade"></div>` : mesh ? '<div class="bx-hero-bg bx-mesh"></div>' : ''}
          <div class="bx-wrap bx-ph-in">
            <nav class="bx-crumbs bx-reveal" aria-label="Breadcrumb"><a href="/">Home</a><i class="fas fa-chevron-right" aria-hidden="true"></i><span>${esc(s.title)}</span></nav>
            ${s.eyebrow || editable ? t(`${p}.eyebrow`, s.eyebrow, 'span', 'bx-eyebrow bx-reveal') : ''}
            ${t(`${p}.title`, s.title, 'h1', 'bx-h1 bx-ph-title bx-split')}
            ${s.subtitle || editable ? t(`${p}.subtitle`, s.subtitle, 'p', 'bx-lead bx-reveal') : ''}
          </div></section>`
      }
      case 'richtext': {
        const toc = s.toc !== false && s.blocks.filter((b) => b.heading).length > 3
        const blocks = s.blocks.map((b, k) => `<div class="bx-rt-block" id="${esc(s.id)}-${k + 1}">
            ${b.heading || editable ? t(`${p}.blocks.${k}.heading`, b.heading, 'h2', 'bx-h3 bx-rt-h') : ''}
            ${editable ? t(`${p}.blocks.${k}.text`, b.text, 'div', 'bx-rt-text bx-rt-plain') : `<div class="bx-rt-text">${richHtml(b.text)}</div>`}</div>`).join('')
        return `${open()}<div class="bx-wrap bx-rt${toc ? ' has-toc' : ''}">
          ${toc ? `<aside class="bx-toc" aria-label="On this page"><strong>On this page</strong><ol>${s.blocks.map((b, k) => (b.heading ? `<li><a href="#${esc(s.id)}-${k + 1}">${esc(b.heading)}</a></li>` : '')).join('')}</ol></aside>` : ''}
          <div class="bx-rt-body">
            ${s.title || editable ? t(`${p}.title`, s.title, 'h2', 'bx-h2 bx-rt-title') : ''}
            ${s.updated || editable ? t(`${p}.updated`, s.updated, 'p', 'bx-rt-updated') : ''}
            ${blocks}
          </div></div></section>`
      }
    }
  }

  const site = spec.site
  const logo = (cls: string) => site.logo?.src
    ? `<img class="bx-logo ${cls}" src="${src(site.logo)}" alt="${esc(site.logo.alt || site.name)}" />`
    : `<span class="bx-logo-text ${cls}">${esc(site.name)}</span>`
  const header = `<header class="bx-header"><div class="bx-wrap bx-header-in">
      <a href="#" class="bx-brand" aria-label="${esc(site.name)} home">${logo(spec.theme === 'dark' && site.logo?.src ? `${footLogoClass(site.logo.src)} bx-logo-head` : '')}</a>
      <nav class="bx-nav" aria-label="Main">${site.nav.map((n, k) => `<a href="${esc(n.url)}">${t(`site.nav.${k}.label`, n.label)}</a>`).join('')}</nav>
      <div class="bx-header-cta">${site.phone ? `<a class="bx-phone" href="tel:${esc(site.phone.replace(/\s/g, ''))}"><i class="fas fa-phone"></i>${t('site.phone', site.phone)}</a>` : ''}${btn(site.cta, 'primary', 'site.cta')}</div>
    </div></header>`
  const services = footerServices(spec)
  const footer = `<footer class="bx-footer"><div class="bx-wrap">
      <div class="bx-foot-grid">
        <div class="bx-foot-brand"><a href="#" class="bx-brand">${logo(site.logo?.src ? footLogoClass(site.logo.src) : '')}</a>${t('site.footerText', site.footerText, 'p', 'bx-foot-text')}
          ${site.social?.length ? `<div class="bx-social">${site.social.map((x) => `<a href="${esc(x.url)}" aria-label="${esc(x.icon)}"><i class="fab fa-${esc(x.icon)}"></i></a>`).join('')}</div>` : ''}</div>
        <div><h4 class="bx-foot-h">Menu</h4><nav class="bx-foot-links" aria-label="Footer">${site.nav.map((n) => `<a href="${esc(n.url)}">${esc(n.label)}</a>`).join('')}</nav></div>
        ${services.length ? `<div><h4 class="bx-foot-h">Services</h4><div class="bx-foot-links">${services.map((x) => `<a href="#">${esc(x)}</a>`).join('')}</div></div>` : ''}
        <div><h4 class="bx-foot-h">Contact</h4><div class="bx-foot-links">${site.phone ? `<a href="tel:${esc(site.phone.replace(/\s/g, ''))}"><i class="fas fa-phone"></i> ${esc(site.phone)}</a>` : ''}${site.email ? `<a href="mailto:${esc(site.email)}"><i class="fas fa-envelope"></i> ${esc(site.email)}</a>` : ''}${site.address ? `<span><i class="fas fa-map-marker-alt"></i> ${esc(site.address)}</span>` : ''}</div></div>
      </div>
      <div class="bx-foot-bar"><span>© ${new Date().getFullYear()} ${esc(site.name)}. All rights reserved.</span><span class="bx-foot-legal">${LEGAL_LINKS.map((l) => `<a href="${l.url}">${l.label}</a>`).join('')}</span></div>
    </div><div class="bx-wordmark" aria-hidden="true">${esc(site.name)}</div></footer>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(spec.page.seo.title)}</title>
<meta name="description" content="${esc(spec.page.seo.description)}" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="${fontUrl(b)}" />
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
<style>${siteCss(spec)}${editable ? EDIT_CSS : ''}</style></head>
<body class="bx-theme-${spec.theme}">${header}<main>${spec.page.sections.map(sectionHtml).join('\n')}</main>${footer}
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
${spec.motion === 'bold' && !editable ? '<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>' : ''}
<script>${motionScript(spec.motion, false)}${editable ? EDIT_SCRIPT : ''}</script>
</body></html>`
}

// The design system. Used by the preview AND injected into the Elementor template (scoped by the same classes).
export const siteCss = (spec: DesignSpec): string => {
  const b = spec.brand
  const c = b.colors
  const dark = spec.theme === 'dark'
  const pageBg = dark ? c.dark : c.light
  const pageFg = dark ? mix('#ffffff', c.dark, 0.25) : c.text
  const pageHd = dark ? '#ffffff' : c.dark
  const btnRadius = b.buttonShape === 'pill' ? '999px' : b.buttonShape === 'rounded' ? `${Math.max(8, b.radius / 2)}px` : '4px'
  const line = withAlpha(dark ? '#ffffff' : c.dark, 0.1)
  const cardShadow =
    b.shadow === 'hard' ? `border:2px solid ${c.dark};box-shadow:6px 6px 0 ${c.dark};`
      : b.shadow === 'soft' ? `border:1px solid transparent;box-shadow:0 1px 2px ${withAlpha('#000000', dark ? 0.5 : 0.06)},0 8px 20px -12px ${withAlpha('#000000', dark ? 0.6 : 0.22)};`
        : `border:1px solid var(--line,${line});`
  const btnShadow = b.shadow === 'hard' ? `border:2px solid ${c.dark};box-shadow:4px 4px 0 ${c.dark};` : ''
  const pFg = readableOn(c.primary, c.dark, '#ffffff')
  const upper = b.headingCase === 'upper' ? 'text-transform:uppercase;' : ''
  const lk = brandLook(b)
  const light = lk.hw <= 400
  // Frosted-glass surfaces: translucent cards with blur, over a soft wash of the brand colours so the blur has depth.
  const glassCss = b.surface !== 'glass' ? '' : `
.bx-sec{background-image:radial-gradient(55% 45% at 88% 0%,${withAlpha(c.primary, dark ? 0.22 : 0.12)},transparent 70%),radial-gradient(45% 40% at 0% 100%,${withAlpha(c.accent, dark ? 0.16 : 0.1)},transparent 70%)}
.bx-card,.bx-plan,.bx-glass,.bx-float{background:color-mix(in srgb,var(--card) ${dark ? 46 : 62}%,transparent);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid ${withAlpha('#ffffff', dark ? 0.14 : 0.7)};box-shadow:inset 0 1px 0 ${withAlpha('#ffffff', dark ? 0.12 : 0.8)},0 18px 40px -24px ${withAlpha('#000000', dark ? 0.7 : 0.25)}}
.bx-plan.is-hl{background:color-mix(in srgb,${c.dark} 78%,transparent)}
.bx-header{background:${withAlpha(pageBg, 0.55)};backdrop-filter:saturate(1.8) blur(22px);-webkit-backdrop-filter:saturate(1.8) blur(22px)}`
  const labelCss = lk.label === 'none' ? '.bx-eyebrow{display:none}'
    : lk.label === 'plain' ? '.bx-eyebrow{display:inline-flex;align-items:center;gap:.55em;font-size:.98rem;font-weight:500;letter-spacing:-.005em;color:var(--hd);opacity:.72;margin-bottom:1rem}'
      : lk.label === 'pill' ? `.bx-eyebrow{display:inline-flex;align-items:center;gap:.6em;font-size:.8rem;font-weight:500;letter-spacing:.01em;color:var(--hd);padding:.5em 1.05em .5em .8em;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);margin-bottom:1.3rem}
.bx-eyebrow::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--a);box-shadow:0 0 0 3px color-mix(in srgb,var(--a) 30%,transparent)}`
        : `.bx-eyebrow{display:inline-flex;align-items:center;gap:.7em;font-size:.76rem;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:var(--hd);margin-bottom:1.2rem;${b.shadow === 'hard' ? `background:var(--a);color:var(--a-fg);padding:.5em 1em;border-radius:999px;border:2px solid ${c.dark};` : ''}}
${b.shadow === 'hard' ? '' : '.bx-eyebrow::before{content:"";width:28px;height:1.5px;background:var(--a)}'}`
  const markCss = lk.hl === 'none' ? '.bx-h1 mark{background:none;color:inherit;padding:0}'
    : lk.hl === 'italic' ? '.bx-h1 mark{background:none;color:inherit;font-style:italic;padding:0 .02em}'
      : lk.hl === 'underline' ? `.bx-h1 mark{background:linear-gradient(transparent 64%,${withAlpha(c.accent, 0.55)} 64%,${withAlpha(c.accent, 0.55)} 92%,transparent 92%);color:inherit;padding:0 .04em}`
        : `.bx-h1 mark{background:none;color:var(--a);font-style:${/Fraunces|Playfair|Serif|Cormorant|Baskerville|Lora|Newsreader|Garamond|Spectral|Crimson|Bodoni/.test(b.fonts.heading) ? 'italic' : 'normal'};padding:0}`
  return `
:root{--p:${c.primary};--s:${c.secondary};--a:${c.accent};--d:${c.dark};--l:${c.light};--t:${c.text};
--p-fg:${pFg};--a-fg:${readableOn(c.accent, c.dark, '#ffffff')};--page:${pageBg};--page-fg:${pageFg};--page-hd:${pageHd};
--r:${b.radius}px;--br:${btnRadius};--fh:'${b.fonts.heading}',system-ui,sans-serif;--fb:'${b.fonts.body}',system-ui,sans-serif;
--ease:cubic-bezier(.22,1,.36,1);--hdr:84px;--hw:${lk.hw};--hw3:${Math.max(lk.hw, light ? 400 : 500)}}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
html:not(.lenis){scroll-behavior:smooth}
body{font-family:var(--fb);color:var(--page-fg);background:var(--page);line-height:1.65;font-size:17px;overflow-x:hidden;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
img{max-width:100%;display:block}
a{color:inherit}
::selection{background:var(--p);color:var(--p-fg)}
.bx-wrap{width:min(1240px,100% - 48px);margin-inline:auto}
.bx-sec{background:var(--bg);color:var(--fg);padding:clamp(80px,10vw,144px) 0;position:relative;isolation:isolate}
.bx-sec.has-bg-img{background:linear-gradient(rgba(0,0,0,var(--ov)),rgba(0,0,0,var(--ov))),var(--sec-img) center/cover no-repeat}
.bx-h1,.bx-h2,.bx-h3,.bx-h4{font-family:var(--fh);color:var(--hd);line-height:1.04;letter-spacing:${light ? '-.04em' : '-.035em'};font-weight:var(--hw);text-wrap:balance;${upper}}
.bx-h1{font-size:clamp(2.9rem,${light ? '7.8vw,7rem' : '7.2vw,6.4rem'});letter-spacing:${light ? '-.05em' : '-.045em'};line-height:${light ? '.96' : '.98'}}
.bx-h2{font-size:clamp(2.2rem,${light ? '5.2vw,4.4rem' : '4.8vw,4rem'})}
.bx-h3{font-size:1.32rem;line-height:1.22;letter-spacing:-.015em;margin-bottom:.5rem;font-weight:var(--hw3)}
.bx-h4{font-size:1.08rem;line-height:1.3;letter-spacing:-.01em;margin-bottom:.25rem;font-weight:var(--hw3)}
${markCss}
.bx-lead{font-size:clamp(1.08rem,1.5vw,1.3rem);opacity:.86;max-width:46ch;line-height:1.6}
.bx-sub{font-size:1.12rem;opacity:.78;max-width:58ch}
.bx-text{opacity:.8}
${labelCss}
.bx-head{margin-bottom:clamp(40px,5vw,72px);display:flex;flex-direction:column;gap:1rem;align-items:flex-start}
.bx-head .bx-eyebrow{margin-bottom:0}
.bx-center{align-items:center;text-align:center}
.bx-center .bx-sub,.bx-center .bx-lead{margin-inline:auto}
.bx-head-split{display:grid;grid-template-columns:1.3fr 1fr;align-items:end;gap:clamp(24px,5vw,80px)}
.bx-head-l{display:flex;flex-direction:column;gap:1rem;align-items:flex-start}
.bx-head-r .bx-sub{max-width:44ch}
/* Buttons */
.bx-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:2.2rem}
.bx-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:.65em;font-family:var(--fb);font-weight:600;font-size:1rem;letter-spacing:.005em;text-decoration:none;padding:1em 1.8em;border-radius:var(--br);transition:transform .35s var(--ease),box-shadow .35s var(--ease),background-color .25s,color .25s,border-color .25s;cursor:pointer;min-height:52px;border:1.5px solid transparent;overflow:hidden}
.bx-btn i{font-size:.85em;transition:transform .35s var(--ease)}
.bx-btn:hover{transform:translateY(-2px)}
.bx-btn:active{transform:scale(.97);transition-duration:.12s}
.bx-btn:hover i{transform:translateX(4px)}
.bx-btn:active{transform:translateY(0) scale(.98)}
.bx-btn:focus-visible{outline:3px solid var(--a);outline-offset:3px}
.bx-btn[aria-disabled="true"]{opacity:.5;pointer-events:none}
.bx-btn-primary{background:var(--p);color:var(--p-fg);${btnShadow}}
.bx-btn-primary:hover{background:${mix(c.primary, c.dark, 0.14)};${b.shadow === 'hard' ? `box-shadow:6px 6px 0 ${c.dark};` : `box-shadow:0 18px 40px -16px ${withAlpha(c.primary, 0.75)};`}}
.bx-btn-light{background:#fff;color:${c.dark};${btnShadow}}
.bx-btn-light:hover{background:var(--a);color:var(--a-fg)}
.bx-btn-secondary{background:transparent;color:var(--hd);border-color:${withAlpha(dark ? '#ffffff' : c.dark, 0.22)}}
.is-dark .bx-btn-secondary{border-color:rgba(255,255,255,.35);color:#fff}
.bx-btn-secondary:hover{border-color:currentColor;background:${withAlpha(dark ? '#ffffff' : c.dark, 0.06)}}
/* Header */
.bx-header{position:sticky;top:0;z-index:50;background:${withAlpha(pageBg, 0.78)};backdrop-filter:saturate(1.6) blur(16px);-webkit-backdrop-filter:saturate(1.6) blur(16px);border-bottom:1px solid ${line};transition:background .3s}
.bx-header-in{display:flex;align-items:center;gap:28px;min-height:var(--hdr);transition:min-height .35s var(--ease)}
.bx-header.is-scrolled .bx-header-in{min-height:68px}
.bx-brand{display:inline-flex;align-items:center;text-decoration:none;flex-shrink:0}
.bx-logo{height:44px;width:auto;max-width:190px;object-fit:contain}
.bx-logo-text{font-family:var(--fh);font-weight:700;font-size:1.45rem;letter-spacing:-.03em;color:var(--page-hd)}
.bx-nav{display:flex;gap:4px;margin-inline:auto}
.bx-nav a{position:relative;text-decoration:none;font-weight:500;font-size:.97rem;color:var(--page-hd);padding:.55em 1em;border-radius:999px;transition:background .2s,color .2s}
.bx-nav a:hover{background:${withAlpha(dark ? '#ffffff' : c.dark, 0.06)}}
.bx-nav a:focus-visible,.bx-phone:focus-visible{outline:3px solid var(--a);outline-offset:2px}
.bx-header-cta{display:flex;align-items:center;gap:20px;margin-left:auto;flex-shrink:0}
.bx-header .bx-btn,.bx-logo-text{white-space:nowrap}
.bx-phone{display:inline-flex;gap:.55em;align-items:center;font-weight:600;color:var(--page-hd);text-decoration:none;white-space:nowrap;font-size:.95rem}
.bx-header .bx-btn{padding:.7em 1.35em;min-height:44px;font-size:.92rem}
/* Hero */
.bx-s-hero{padding:0;overflow:hidden}
.bx-hero-bg{position:absolute;inset:0;z-index:-2;overflow:hidden;background:${c.dark}}
.bx-hero-bg img{width:100%;height:100%;object-fit:cover;transform:scale(1.06)}
.bx-mesh{background:linear-gradient(165deg,${mix(c.dark, c.primary, 0.32)} 0%,${c.dark} 70%)}
.bx-hero-shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,${withAlpha('#000000', 0.25)} 0%,${withAlpha('#000000', 0.15)} 35%,${withAlpha(c.dark, 0.88)} 100%),linear-gradient(90deg,${withAlpha(c.dark, 0.55)},transparent 65%)}
.bx-s-hero.is-dark .bx-h1,.bx-s-hero.is-dark .bx-lead,.bx-s-hero.is-dark .bx-eyebrow,.bx-s-hero.is-dark .bx-badges{color:#fff}
.bx-hero-immersive{position:relative;min-height:calc(100svh - var(--hdr));display:flex;align-items:flex-end;padding:clamp(120px,14vw,200px) 0 clamp(56px,7vw,96px)}
.bx-hero-in{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:48px}
.bx-hero-immersive .bx-hero-copy{max-width:920px}
.bx-hero-immersive .bx-h1{max-width:13ch}
.bx-glass{flex:none;width:min(320px,100%);padding:22px 24px;border-radius:calc(var(--r) + 4px);background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#fff}
.bx-glass .bx-badges{flex-direction:column;gap:12px;margin:0}
.bx-scroll-cue{position:absolute;left:50%;bottom:22px;width:24px;height:38px;border:1.5px solid rgba(255,255,255,.5);border-radius:14px;transform:translateX(-50%)}
.bx-scroll-cue span{position:absolute;left:50%;top:8px;width:3px;height:8px;border-radius:2px;background:#fff;transform:translateX(-50%);animation:bx-cue 1.8s var(--ease) infinite}
@keyframes bx-cue{0%{opacity:0;transform:translate(-50%,0)}40%{opacity:1}100%{opacity:0;transform:translate(-50%,12px)}}
.bx-hero-card{padding:14px 14px 0;background:var(--page)}
.bx-hero-frame{position:relative;isolation:isolate;overflow:hidden;min-height:min(88svh,860px);display:flex;align-items:center;padding:clamp(100px,12vw,160px) 0}
.bx-hero-card .bx-hero-frame{border-radius:max(var(--r),28px);${b.shadow === 'hard' ? `border:3px solid ${c.dark};` : ''}}
.bx-hero-frame .bx-hero-in{justify-content:center;flex-direction:column;align-items:center;text-align:center}
.bx-hero-frame .bx-hero-copy{display:flex;flex-direction:column;align-items:center;max-width:1000px}
.bx-hero-frame .bx-actions{justify-content:center}
.bx-hero-frame .bx-lead{margin-inline:auto;max-width:58ch}
.bx-hero-frame .bx-hero-shade{background:linear-gradient(180deg,${withAlpha('#000000', 0.35)},${withAlpha(c.dark, 0.75)})}
.bx-badges{list-style:none;display:flex;flex-wrap:wrap;gap:10px 26px;margin-top:2rem;font-weight:500;font-size:.95rem;justify-content:center}
.bx-badges li{display:flex;align-items:center;gap:.6em}
.bx-badges i{color:var(--a)}
.bx-hero-split{background:var(--bg);padding:clamp(56px,8vw,112px) 0 clamp(72px,9vw,128px)}
.bx-split-grid{display:grid;grid-template-columns:1.08fr 1fr;gap:clamp(40px,6vw,96px);align-items:center}
.bx-hero-split .bx-h1{color:var(--hd)}
.bx-hero-split .bx-lead{color:var(--fg)}
.bx-hero-split .bx-badges{justify-content:flex-start;color:var(--fg)}
.bx-hero-split .bx-badges i{color:var(--p)}
.bx-hero-media-wrap{position:relative}
.bx-hero-media{aspect-ratio:4/4.6;border-radius:max(var(--r),28px);overflow:hidden;${cardShadow}}
.bx-float{position:absolute;display:flex;align-items:center;gap:12px;padding:14px 18px 14px 14px;border-radius:calc(var(--r) * .8 + 4px);background:${dark ? mix(c.dark, '#ffffff', 0.1) : '#ffffff'};color:var(--page-hd);box-shadow:0 24px 50px -20px ${withAlpha('#000000', 0.45)};font-size:.92rem;max-width:260px}
.bx-float strong{font-weight:600;line-height:1.3}
.bx-float-a{left:-28px;bottom:14%}
.bx-float-b{right:-20px;top:10%}
.bx-float-ic{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--a);color:var(--a-fg);flex:none}
/* Centred editorial hero */
.bx-hero-copy .bx-lead{margin-top:1.5rem}
.bx-hero-centered{background:var(--p);padding:clamp(56px,6vw,88px) 0 0;overflow:hidden}
.bx-hero-centered .bx-hc-in{flex-direction:column;align-items:center;text-align:center;justify-content:center}
.bx-hero-centered .bx-hero-copy{display:flex;flex-direction:column;align-items:center;max-width:1040px}
.bx-hero-centered .bx-h1{max-width:16ch;font-size:clamp(2.7rem,6.4vw,5.9rem)}
.bx-hero-centered .bx-lead{margin-inline:auto;max-width:54ch}
.bx-hero-centered .bx-actions{justify-content:center}
.bx-hero-centered:not(.is-dark) .bx-h1,.bx-hero-centered:not(.is-dark) .bx-lead,.bx-hero-centered:not(.is-dark) .bx-eyebrow{color:var(--d)}
.bx-hc-stage{margin-top:clamp(40px,4.5vw,64px);perspective:1600px;width:min(1180px,100% - 40px)}
.bx-hc-frame{transform-origin:50% 0;-webkit-mask-image:linear-gradient(180deg,#000 62%,transparent 98%);mask-image:linear-gradient(180deg,#000 62%,transparent 98%);max-height:clamp(320px,44vw,560px);overflow:hidden;border-radius:14px 14px 0 0}
.bx-hc-shot{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 40px 90px -30px rgba(5,10,40,.45)}
.bx-hc-shot img{width:100%;height:auto;max-height:620px;object-fit:cover;object-position:top}
${MOCKUP_CSS}
/* Bento features */
.bx-bento{display:grid;grid-template-columns:repeat(6,1fr);grid-auto-rows:minmax(220px,auto);gap:16px}
.bx-bt{display:flex;flex-direction:column;justify-content:space-between;gap:28px;overflow:hidden}
.bx-bento .bx-bt-lg{grid-column:span 4;grid-row:span 2;background:var(--d);color:rgba(255,255,255,.78);border-color:transparent}
.bx-bento .bx-bt-lg .bx-h3{color:#fff;font-size:clamp(1.6rem,2.6vw,2.3rem);line-height:1.1;max-width:18ch;font-weight:var(--hw)}
.bx-bento .bx-bt-lg .bx-text{font-size:1.08rem;max-width:44ch}
.bx-bento .bx-bt-lg .bx-icon{background:var(--a);color:var(--a-fg)}
.bx-bento .bx-bt-lg > *{position:relative;z-index:1}
.bx-bt-s{grid-column:span 2}.bx-bt-third{grid-column:span 2}.bx-bt-half{grid-column:span 3}.bx-bt-full{grid-column:span 6}
.bx-bt-media{margin:0 calc(-1 * clamp(26px,3vw,38px)) calc(-1 * clamp(26px,3vw,38px));aspect-ratio:16/7;overflow:hidden;position:relative;z-index:1}
.bx-bento > .bx-card:hover{border-color:${withAlpha(c.primary, 0.45)}}
/* Media + layout */
.bx-cover{width:100%;height:100%;object-fit:cover}
.bx-media{aspect-ratio:5/5.4;border-radius:max(var(--r),24px);overflow:hidden;${cardShadow}}
.bx-media img,.bx-hero-media img{transition:transform 1.2s var(--ease)}
.bx-media:hover img,.bx-hero-media:hover img{transform:scale(1.04)}
.bx-two{display:grid;grid-template-columns:1fr 1fr;gap:clamp(40px,7vw,112px);align-items:center}
.bx-two.bx-rev .bx-media{order:2}
.bx-copy .bx-head{margin-bottom:1.4rem}
.bx-copy .bx-text{margin-bottom:1.6rem;font-size:1.08rem}
.bx-ph{display:flex;flex-direction:column;gap:8px;align-items:center;justify-content:center;width:100%;height:100%;min-height:200px;background:linear-gradient(135deg,${mix(c.light, c.primary, 0.16)},${mix(c.light, c.accent, 0.22)});color:${mix(c.primary, c.dark, 0.45)};font-weight:600;font-size:.85rem}
.bx-ph i{font-size:1.8rem;opacity:.7}
.bx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:20px;list-style:none}
.bx-card{position:relative;background:var(--card);color:var(--card-fg);border-radius:var(--r);padding:clamp(26px,3vw,38px);${cardShadow};transition:transform .5s var(--ease),box-shadow .5s var(--ease),border-color .3s}
.bx-card .bx-h3,.bx-card .bx-h4,.bx-card strong{color:var(--card-hd)}
.bx-grid > .bx-card:hover{transform:translateY(-6px);border-color:${withAlpha(c.primary, 0.45)}}
.bx-svc.has-img{padding:0;overflow:hidden}
.bx-svc.has-img .bx-h3,.bx-svc.has-img .bx-text{padding:0 28px}
.bx-svc.has-img .bx-text{padding-bottom:28px}
.bx-card-media{aspect-ratio:16/11;overflow:hidden;margin-bottom:1.4rem}
.bx-card-media img{transition:transform .9s var(--ease)}
.bx-svc:hover .bx-card-media img{transform:scale(1.06)}
.bx-icon{display:inline-grid;place-items:center;width:56px;height:56px;border-radius:calc(var(--r) * .7);background:${b.shadow === 'hard' ? 'var(--a)' : `linear-gradient(135deg,${c.primary},${mix(c.primary, c.accent, 0.55)})`};color:${b.shadow === 'hard' ? 'var(--a-fg)' : pFg};font-size:1.3rem;margin-bottom:1.6rem;${b.shadow === 'hard' ? `border:2px solid ${c.dark};` : `box-shadow:0 12px 28px -12px ${withAlpha(c.primary, 0.7)};`}}
.bx-icon-sm{width:46px;height:46px;font-size:1.02rem;margin:0;flex:none}
${b.shadow === 'hard' ? '' : `.bx-icon{width:auto;height:auto;background:none;box-shadow:none;color:var(--p);font-size:1.35rem;margin-bottom:1.25rem}
.is-dark .bx-icon,.bx-bento .bx-bt-lg .bx-icon{color:var(--a);background:none}
.bx-icon-sm{width:auto;height:auto;font-size:1.05rem;padding-top:.2em}`}
.bx-ticks{list-style:none;display:grid;gap:.7rem;margin:1rem 0 1.8rem}
.bx-ticks li{display:flex;gap:.75em;align-items:flex-start}
.bx-ticks i{color:var(--p);margin-top:.38em;font-size:.82em}
.is-dark .bx-ticks i{color:var(--a)}
.bx-num{display:block;font-family:var(--fh);font-weight:var(--hw);font-size:3.4rem;line-height:1;letter-spacing:-.04em;margin-bottom:1.4rem;color:var(--p)}
.bx-checks{list-style:none;display:grid;gap:24px}
.bx-checks-2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:28px 48px}
.bx-checks li{display:flex;gap:18px;align-items:flex-start}
/* Pricing */
.bx-prices{align-items:stretch}
.bx-plan{display:flex;flex-direction:column}
.bx-plan .bx-btn{margin-top:auto}
.bx-plan.is-hl{background:${c.dark};color:#fff;border-color:transparent;box-shadow:0 2px 4px ${withAlpha("#000000", 0.12)},0 16px 32px -16px ${withAlpha("#000000", 0.4)}}
.bx-plan.is-hl .bx-h3,.bx-plan.is-hl .bx-amount{color:#fff}
.bx-plan.is-hl .bx-ticks i{color:var(--a)}
.bx-plan.is-hl .bx-btn-secondary{color:#fff}
.bx-ribbon{position:absolute;top:-13px;left:28px;background:var(--a);color:var(--a-fg);font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;padding:.45em 1em;border-radius:999px}
.bx-price{display:flex;align-items:baseline;gap:.4em;margin:.6rem 0 .4rem}
.bx-amount{font-family:var(--fh);font-size:3.2rem;font-weight:var(--hw);letter-spacing:-.04em;color:var(--card-hd);line-height:1.05}
.bx-period{opacity:.65;font-weight:500}
/* Stats */
.bx-s-stats{padding:clamp(56px,7vw,96px) 0}
.bx-stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0}
.bx-stat{padding:12px 28px;border-left:1px solid var(--line)}
.bx-stat:first-child{border-left:0;padding-left:0}
.bx-stat-v{display:block;font-family:var(--fh);font-weight:var(--hw);font-size:clamp(2.8rem,5.5vw,4.6rem);letter-spacing:-.045em;color:var(--hd);line-height:1}
.bx-stat-l{display:block;margin-top:.6rem;font-weight:500;opacity:.7}
/* Testimonials */
.bx-quote{display:flex;flex-direction:column}
.bx-qmark{font-size:2.2rem;color:var(--a);opacity:.9;margin-bottom:1rem}
.bx-quote blockquote{font-size:1.1rem;line-height:1.6;margin:1rem 0 1.8rem;flex:1}
.bx-quote figcaption{display:flex;align-items:center;gap:14px}
.bx-quote figcaption>span:last-child{display:flex;flex-direction:column;line-height:1.3}
.bx-quote small{opacity:.65;font-size:.9rem}
.bx-avatar{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--p);color:var(--p-fg);font-weight:700;font-size:.9rem;flex:none}
.bx-stars{color:#f5b301;display:flex;gap:3px;font-size:.9rem}
/* Gallery */
.bx-gallery{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:240px;gap:14px}
.bx-g-item{border-radius:var(--r);overflow:hidden}
.bx-g-item:nth-child(6n+1){grid-column:span 2;grid-row:span 2}
.bx-g-item img{transition:transform .9s var(--ease)}
.bx-g-item:hover img{transform:scale(1.06)}
/* FAQ */
.bx-faq-wrap{display:grid;grid-template-columns:.9fr 1.3fr;gap:clamp(32px,6vw,96px);align-items:start}
.bx-faq{display:grid;gap:0;border-top:1px solid var(--line)}
.bx-faq details{border-bottom:1px solid var(--line)}
.bx-faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;padding:26px 4px;font-family:var(--fh);font-weight:600;font-size:1.15rem;letter-spacing:-.01em;color:var(--hd)}
.bx-faq summary::-webkit-details-marker{display:none}
.bx-faq summary:focus-visible{outline:3px solid var(--a);outline-offset:2px;border-radius:6px}
.bx-faq summary i{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:1px solid var(--line);transition:transform .4s var(--ease),background .3s;font-size:.8rem;flex:none}
.bx-faq details[open] summary i{transform:rotate(45deg);background:var(--p);color:var(--p-fg);border-color:transparent}
.bx-faq details p{padding:0 4px 26px;max-width:62ch}
/* CTA */
.bx-cta-box{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:40px;flex-wrap:wrap;padding:clamp(40px,6vw,88px);border-radius:max(var(--r),28px);background:radial-gradient(70% 120% at 100% 0%,${withAlpha(c.accent, 0.35)},transparent 60%),linear-gradient(135deg,${c.primary},${mix(c.primary, c.dark, 0.55)});color:#fff}
.bx-cta-box.has-img{background:${c.dark}}
.bx-cta-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;opacity:.55}
.bx-cta-box.has-img::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,${withAlpha(c.dark, 0.92)},${withAlpha(c.dark, 0.45)})}
.bx-cta-box .bx-h2{color:#fff;max-width:16ch}
.bx-cta-box .bx-sub{color:rgba(255,255,255,.85);margin-top:1rem}
.bx-cta-box .bx-actions{margin-top:0}
.bx-cta-box .bx-btn-secondary{color:#fff;border-color:rgba(255,255,255,.4)}
.bx-s-cta{padding-top:clamp(48px,6vw,96px);padding-bottom:clamp(48px,6vw,96px)}
/* Contact */
.bx-contact-list{list-style:none;display:grid;gap:20px}
.bx-contact-list li{display:flex;align-items:center;gap:16px;font-weight:500}
/* Marquee */
.bx-s-marquee{padding:26px 0;overflow:hidden;border-block:1px solid var(--line)}
.bx-mq{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.bx-mq-track{display:flex;align-items:center;gap:40px;width:max-content;animation:bx-mq 36s linear infinite}
.bx-mq:hover .bx-mq-track{animation-play-state:paused}
.bx-mq-item{font-family:var(--fh);font-weight:600;font-size:clamp(1.15rem,2.2vw,1.7rem);letter-spacing:-.02em;white-space:nowrap;color:var(--hd)}
.bx-dot{width:8px;height:8px;border-radius:50%;background:var(--a);flex:none}
@keyframes bx-mq{to{transform:translateX(-50%)}}
${spec.motion === 'bold' ? '' : '.bx-mq{-webkit-mask-image:none;mask-image:none}.bx-mq-track{width:auto;flex-wrap:wrap;justify-content:center;gap:14px 48px;animation:none}.bx-mq-dup,.bx-s-marquee .bx-dot{display:none}.bx-mq-item{opacity:.78}'}
/* Footer */
.bx-footer{position:relative;overflow:hidden;background:${dark ? mix(c.dark, '#000000', 0.35) : c.dark};color:rgba(255,255,255,.72);padding:clamp(72px,8vw,112px) 0 0}
.bx-foot-grid{display:grid;grid-template-columns:1.6fr 1fr 1fr 1.2fr;gap:48px}
.bx-logo-foot{height:48px;filter:brightness(0) invert(1)}
.bx-logo-plate{height:60px;background:#fff;padding:8px 14px;border-radius:12px}
.bx-logo.bx-logo-head{height:44px}
.bx-logo-plate.bx-logo-head{height:52px;padding:6px 12px}
.bx-footer .bx-logo-text{color:#fff}
.bx-foot-text{margin-top:1.2rem;max-width:34ch;font-size:.98rem}
.bx-foot-h{font-family:var(--fb);font-size:.78rem;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#fff;margin-bottom:1.2rem}
.bx-foot-links{display:grid;gap:12px;font-size:.98rem}
.bx-foot-links a,.bx-foot-links span{text-decoration:none;transition:color .2s}
.bx-foot-links i{color:var(--a);width:18px}
.bx-footer a:hover{color:#fff}
.bx-social{display:flex;gap:10px;margin-top:1.6rem}
.bx-social a{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.18);text-decoration:none;transition:background .25s,border-color .25s}
.bx-social a:hover{background:var(--p);border-color:var(--p);color:var(--p-fg)}
.bx-foot-bar{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:64px;padding:26px 0;border-top:1px solid rgba(255,255,255,.1);font-size:.88rem}
.bx-foot-legal{display:flex;gap:24px}
.bx-foot-legal a{text-decoration:none}
.bx-wordmark{font-family:var(--fh);font-weight:var(--hw);font-size:clamp(4rem,15vw,15rem);line-height:.8;letter-spacing:-.06em;white-space:nowrap;text-align:center;color:transparent;-webkit-text-stroke:1px rgba(255,255,255,.12);margin-bottom:-.12em;user-select:none}
/* Inner page header */
.bx-s-pagehero{padding:clamp(88px,11vw,160px) 0 clamp(64px,8vw,112px);overflow:hidden}
.bx-s-pagehero.has-photo{--fg:rgba(255,255,255,.86)!important;--hd:#ffffff!important;min-height:clamp(380px,52vh,560px);display:flex;align-items:flex-end}
.bx-ph-in{position:relative;max-width:1240px}
.bx-ph-title{font-size:clamp(2.6rem,6.4vw,5.6rem);margin:.15em 0 .3em;max-width:16ch}
.bx-crumbs{display:flex;align-items:center;gap:10px;font-size:.86rem;font-weight:500;color:var(--fg);opacity:.8;margin-bottom:1.6rem}
.bx-crumbs a{text-decoration:none}.bx-crumbs a:hover{color:var(--a)}
.bx-crumbs i{font-size:.6em;opacity:.6}
/* Long text (legal pages) */
.bx-rt{display:grid;gap:clamp(32px,5vw,80px);align-items:start}
.bx-rt.has-toc{grid-template-columns:250px minmax(0,1fr)}
.bx-rt-body{max-width:780px;min-width:0}
.bx-rt-title{font-size:clamp(1.8rem,3vw,2.6rem);margin-bottom:.4rem}
.bx-rt-updated{font-size:.9rem;opacity:.65;margin-bottom:clamp(24px,3vw,40px)}
.bx-toc{position:sticky;top:calc(var(--hdr) + 28px);font-size:.92rem;border-left:1px solid var(--line);padding-left:22px}
.bx-toc strong{display:block;font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--hd);margin-bottom:14px}
.bx-toc ol{list-style:none;display:grid;gap:10px}
.bx-toc a{text-decoration:none;opacity:.72;transition:opacity .2s,color .2s}.bx-toc a:hover{opacity:1;color:var(--p)}
.bx-rt-block{padding:28px 0;border-top:1px solid var(--line);scroll-margin-top:calc(var(--hdr) + 24px)}
.bx-rt-block:first-of-type{border-top:0;padding-top:4px}
.bx-rt-h{font-size:1.35rem;margin-bottom:.8rem}
.bx-rt-text{line-height:1.75}
.bx-rt-text p{margin-bottom:.9rem}.bx-rt-text p:last-child{margin-bottom:0}
.bx-rt-text ul{margin:0 0 .9rem 1.2em;display:grid;gap:.45rem}
.bx-rt-text li::marker{color:var(--p)}
.bx-rt-plain{white-space:pre-wrap}
/* Contact form */
.bx-contact-form{align-items:start}
.bx-contact-plain{margin-top:2rem}
.bx-form{display:grid;gap:18px}
.bx-form-row{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.bx-form label{display:grid;gap:8px;font-size:.86rem;font-weight:600;color:var(--card-hd)}
.bx-form input,.bx-form textarea{font:inherit;font-size:1rem;font-weight:400;color:var(--card-fg);background:transparent;border:1px solid ${withAlpha(c.dark, 0.16)};border-radius:calc(var(--r) * .55);padding:13px 15px;width:100%;transition:border-color .2s,box-shadow .2s}
.bx-theme-dark .bx-form input,.bx-theme-dark .bx-form textarea,.is-dark .bx-form input,.is-dark .bx-form textarea{border-color:rgba(255,255,255,.16)}
.bx-form input:focus,.bx-form textarea:focus{outline:none;border-color:var(--p);box-shadow:0 0 0 3px ${withAlpha(c.primary, 0.2)}}
.bx-form textarea{resize:vertical;min-height:130px}
.bx-form .bx-btn{justify-self:start;border:0;cursor:pointer;font:inherit;font-weight:600}
/* Responsive: tablet */
@media (max-width:1024px){
  .bx-nav{display:none}
  .bx-split-grid,.bx-two,.bx-head-split,.bx-faq-wrap{grid-template-columns:1fr}
  .bx-two.bx-rev .bx-media{order:0}
  .bx-rt.has-toc{grid-template-columns:1fr}
  .bx-bento{grid-template-columns:1fr 1fr}
  .bx-bento .bx-bt-lg,.bx-bt-full{grid-column:span 2}.bx-bento .bx-bt-lg{grid-row:auto}.bx-bt-s,.bx-bt-third,.bx-bt-half{grid-column:span 1}
  .bx-toc{position:static;border:1px solid var(--line);border-radius:var(--r);padding:18px 22px}
  .bx-hero-media,.bx-media{aspect-ratio:16/11}
  .bx-hero-in{flex-direction:column;align-items:flex-start}
  .bx-gallery{grid-template-columns:repeat(3,1fr)}
  .bx-foot-grid{grid-template-columns:1fr 1fr}
  .bx-float-a{left:12px}.bx-float-b{right:12px}
}
/* Responsive: mobile */
@media (max-width:767px){
  body{font-size:16px}
  :root{--hdr:68px}
  .bx-wrap{width:min(1240px,100% - 32px)}
  .bx-logo{height:36px;max-width:150px}
  .bx-logo-text{font-size:1.15rem;overflow:hidden;text-overflow:ellipsis;min-width:0}
  .bx-brand{min-width:0}
  .bx-header .bx-btn{padding:.6em 1em;min-height:40px;font-size:.85rem}
  .bx-header .bx-btn i{display:none}
  .bx-phone{display:none}
  .bx-hero-card{padding:8px 8px 0}
  .bx-hero-frame{min-height:auto}
  .bx-hero-immersive{min-height:calc(92svh - var(--hdr))}
  .bx-glass{width:100%}
  .bx-actions{flex-direction:column;align-items:stretch;width:100%}
  .bx-gallery{grid-template-columns:repeat(2,1fr);grid-auto-rows:170px}
  .bx-g-item:nth-child(6n+1){grid-column:span 2;grid-row:span 1}
  .bx-stat{border-left:0;padding:16px 0;border-top:1px solid var(--line)}
  .bx-stat:first-child{border-top:0}
  .bx-foot-grid{grid-template-columns:1fr}
  .bx-checks-2{grid-template-columns:1fr}
  .bx-float{position:relative;left:auto;right:auto;top:auto;bottom:auto;margin-top:12px}
  .bx-cta-box{flex-direction:column;align-items:flex-start}
  .bx-scroll-cue{display:none}
  .bx-form-row{grid-template-columns:1fr}
  .bx-toc{display:none}
  .bx-bento{grid-template-columns:1fr}
  .bx-bento .bx-bt-lg,.bx-bt-full,.bx-bt-s,.bx-bt-third,.bx-bt-half{grid-column:auto}
  .bx-hc-stage{width:calc(100% - 24px)}
  .bx-form .bx-btn{justify-self:stretch;justify-content:center}
}
.bx-hero-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
${glassCss}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
  .bx-hero-video{display:none}
}
`
}

// GSAP motion. `elementor` = running inside a real WordPress page (selectors adapt to Elementor's markup).
export const motionScript = (motion: DesignSpec['motion'], elementor: boolean) => `
(function(){
  var motion=${JSON.stringify(motion)};
  var hdr=document.querySelector('.bx-header');
  if(hdr){var onS=function(){hdr.classList.toggle('is-scrolled',window.scrollY>40)};window.addEventListener('scroll',onS,{passive:true});onS();}
  if(motion==='none'||!window.gsap||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  ${elementor ? "if(document.body.classList.contains('elementor-editor-active'))return;" : ''}
  gsap.registerPlugin(ScrollTrigger);
  var bold=motion==='bold', EASE='expo.out';
  if(bold&&window.Lenis){var lenis=new Lenis({lerp:.1});lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(function(t){lenis.raf(t*1000)});gsap.ticker.lagSmoothing(0);}
  var fine=matchMedia('(pointer:fine)').matches;
  // Wrap each word in a mask so it can rise from below its own line.
  var splitWords=function(el){
    var parts=[];
    Array.prototype.slice.call(el.childNodes).forEach(function(n){
      var wrap=function(node){var o=document.createElement('span');o.style.cssText='display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em';
        var i=document.createElement('span');i.className='bx-w';i.style.display='inline-block';i.appendChild(node);o.appendChild(i);return o;};
      if(n.nodeType===3){n.textContent.split(/(\\s+)/).forEach(function(w){if(!w)return;if(/^\\s+$/.test(w)){parts.push(document.createTextNode(w));return;}parts.push(wrap(document.createTextNode(w)));});}
      else parts.push(wrap(n.cloneNode(true)));
    });
    el.textContent='';parts.forEach(function(p){el.appendChild(p)});
    return el.querySelectorAll('.bx-w');
  };
  var splitSel='${elementor ? '.bx-split .elementor-heading-title' : '.bx-split'}';

  // 1. One planned entrance for the hero: label, headline word by word, text, buttons, then the media.
  var hero=document.querySelector('.bx-s-hero');
  if(hero){
    var tl=gsap.timeline({defaults:{ease:EASE,duration:1.1}});
    var h1=hero.querySelector(splitSel);
    var rest=Array.prototype.filter.call(hero.querySelectorAll('.bx-reveal'),function(el){return !el.closest('.bx-split')&&!el.querySelector(splitSel)&&!(h1&&el.contains(h1))});
    var before=rest.filter(function(el){return h1&&(el.compareDocumentPosition(h1)&Node.DOCUMENT_POSITION_FOLLOWING)});
    var after=rest.filter(function(el){return before.indexOf(el)<0});
    if(before.length)tl.from(before,{y:14,autoAlpha:0,duration:.8},.1);
    if(h1)tl.from(splitWords(h1),{yPercent:118,duration:1.25,ease:'power4.out',stagger:.055},before.length?.22:.1);
    if(after.length)tl.from(after,{y:18,autoAlpha:0,stagger:.03},h1?'-=0.9':.2);
    var frame=hero.querySelector('.bx-hc-frame');
    if(frame){
      tl.from(frame,{y:120,rotateX:bold?14:8,autoAlpha:0,duration:1.6},'-=0.9');
      // The product settles flat as the page scrolls, and leans toward the pointer.
      if(bold)gsap.fromTo(frame,{rotateX:0},{rotateX:-6,ease:'none',scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:true}});
      if(fine){var rx=gsap.quickTo(frame,'rotationY',{duration:.9,ease:'power3'}),ry=gsap.quickTo(frame,'rotationX',{duration:.9,ease:'power3'});
        hero.addEventListener('pointermove',function(e){var r=hero.getBoundingClientRect();rx(((e.clientX-r.left)/r.width-.5)*5);ry(((e.clientY-r.top)/r.height-.5)*-3);});
        hero.addEventListener('pointerleave',function(){rx(0);ry(0)});}
    }
    var media=hero.querySelector('.bx-hero-media');
    if(media)tl.fromTo(media,{clipPath:'inset(14% 10% 14% 10% round 32px)'},{clipPath:'inset(0% 0% 0% 0% round 0px)',duration:1.5,clearProps:'clipPath'},'-=1.1');
    var heroImg=hero.querySelector('.bx-hero-bg img');
    if(heroImg){tl.fromTo(heroImg,{scale:1.16},{scale:1.04,duration:2.4,ease:'power2.out'},0);
      if(bold)gsap.to(heroImg,{yPercent:10,ease:'none',scrollTrigger:{trigger:hero,start:'top top',end:'bottom top',scrub:true}});}
    setTimeout(function(){if(tl.progress()<1)tl.progress(1)},3500);
  }

  // 2. Further down (bold only): headings and cards arrive once. Subtle keeps the hero as the one authored moment.
  if(bold)gsap.utils.toArray('.bx-reveal').forEach(function(el){
    if(el.closest('.bx-s-hero')||el.closest('.bx-stagger'))return;
    if(el.matches(splitSel)||el.querySelector(splitSel)){
      if(bold){var ws=splitWords(el.matches(splitSel)?el:el.querySelector(splitSel));gsap.from(ws,{yPercent:118,duration:1.1,ease:'power4.out',stagger:.045,scrollTrigger:{trigger:el,start:'top 88%',once:true}});}
      else gsap.from(el,{y:18,autoAlpha:0,duration:.9,ease:EASE,scrollTrigger:{trigger:el,start:'top 90%',once:true}});
      return;
    }
    gsap.from(el,{y:bold?28:14,autoAlpha:0,duration:.9,ease:EASE,scrollTrigger:{trigger:el,start:'top 90%',once:true}});
  });
  if(bold)gsap.utils.toArray('.bx-stagger').forEach(function(g){
    if(g.closest('.bx-s-hero'))return;
    gsap.from(g.children,{y:bold?40:16,autoAlpha:0,duration:bold?1:.7,ease:EASE,stagger:bold?.08:.05,scrollTrigger:{trigger:g,start:'top 88%',once:true}});
  });
  // Images open from a rounded window; in bold mode they drift slightly while scrolling.
  gsap.utils.toArray('.bx-img-reveal').forEach(function(el){
    if(el.closest('.bx-s-hero'))return;
    gsap.fromTo(el,{clipPath:'inset(10% 6% 10% 6% round 28px)'},{clipPath:'inset(0% 0% 0% 0% round 0px)',duration:1.4,ease:EASE,scrollTrigger:{trigger:el,start:'top 85%',once:true},clearProps:'clipPath'});
    var im=el.querySelector('img');if(bold&&im)gsap.fromTo(im,{yPercent:-5,scale:1.1},{yPercent:5,scale:1.1,ease:'none',scrollTrigger:{trigger:el,start:'top bottom',end:'bottom top',scrub:true}});
  });
  // Count-up numbers
  document.querySelectorAll('.bx-count').forEach(function(el){
    var to=parseFloat(el.getAttribute('data-to'))||0,o={v:0};
    gsap.to(o,{v:to,duration:2,ease:'power2.out',scrollTrigger:{trigger:el,start:'top 90%',once:true},onUpdate:function(){el.textContent=Math.round(o.v).toLocaleString()}});
  });
})();`

const EDIT_CSS = `
[data-sec]{cursor:pointer;transition:outline-color .15s}
[data-sec]:hover{outline:2px dashed rgba(16,185,129,.7);outline-offset:-2px}
.bx-selected{outline:3px solid #10b981!important;outline-offset:-3px}
[data-edit]:hover{box-shadow:0 0 0 1px rgba(16,185,129,.6);border-radius:3px}
[data-edit][contenteditable="true"]{outline:2px solid #10b981;outline-offset:2px;background:rgba(16,185,129,.08);cursor:text}
[data-edit]:empty::before{content:'+ add text';opacity:.4;font-size:.8em}
`

// Editor bridge: click a section to select it, double-click text to edit it in place.
const EDIT_SCRIPT = `
(function(){
  document.addEventListener('click',function(e){
    var a=e.target.closest('a'); if(a)e.preventDefault();
    var sec=e.target.closest('[data-sec]');
    if(sec)parent.postMessage({type:'bx-select',id:sec.getAttribute('data-sec')},'*');
  });
  document.addEventListener('dblclick',function(e){
    var el=e.target.closest('[data-edit]'); if(!el)return;
    var sel=window.getSelection(); var range=sel&&sel.rangeCount?sel.getRangeAt(0).cloneRange():null;
    e.preventDefault(); el.setAttribute('contenteditable','true'); el.focus();
    if(range&&el.contains(range.startContainer)){sel.removeAllRanges();sel.addRange(range);}
    var done=function(){el.removeAttribute('contenteditable');el.removeEventListener('blur',done);
      parent.postMessage({type:'bx-edit',path:el.getAttribute('data-edit'),value:el.innerText.trim()},'*');};
    el.addEventListener('blur',done);
    el.addEventListener('keydown',function(k){if(k.key==='Enter'&&!k.shiftKey&&!el.classList.contains('bx-rt-plain')){k.preventDefault();el.blur();}if(k.key==='Escape'){el.blur();}});
  });
  window.addEventListener('message',function(e){
    if(!e.data)return;
    if(e.data.type==='bx-scroll'){var s=document.getElementById(e.data.id);if(s)s.scrollIntoView({behavior:'smooth',block:'start'});}
    if(e.data.type==='bx-highlight'){
      document.querySelectorAll('.bx-selected').forEach(function(x){x.classList.remove('bx-selected')});
      if(e.data.id){var h=document.querySelector('[data-sec="'+e.data.id+'"]');if(h)h.classList.add('bx-selected');}
    }
  });
})();`
