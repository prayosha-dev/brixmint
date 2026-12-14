// Per-section helpers for Elementor users:
// 1) a ready prompt to rebuild a section with Elementor AI,
// 2) the section as self-contained HTML/CSS/JS for Elementor's HTML widget (works in Free and Pro).
import { type DesignSpec, type Section, sectionColors } from './spec.ts'
import { fontUrl, motionScript, renderHtml, siteCss } from './render.ts'

const LAYOUT: Record<Section['type'], string> = {
  hero: 'Hero section',
  marquee: 'Thin full-width strip with words scrolling sideways in an endless loop (CSS animation), dots between the words',
  about: 'Two-column section: large rounded image on one side, text on the other side with eyebrow label, heading, paragraph, tick list and a button',
  services: 'Header row (heading left, short intro right), then a grid of 3 cards per row; each card has an icon in a gradient tile (or an image on top), a small number in the corner, title and text; cards lift on hover',
  steps: 'Header row, then 3-4 step cards in a row with big gradient numbers (01, 02, 03), title and text',
  checklist: 'Heading, then a 2-column list of items; each item has a small icon tile, a bold title and one line of text (image on one side if provided)',
  pricing: 'Centered heading, then pricing cards in a row; the highlighted plan is dark with a "Most popular" pill; each card has name, big price, tick list and a button at the bottom',
  stats: 'A row of 3-4 big numbers that count up when scrolled into view, each with a small label below, separated by thin vertical lines',
  testimonials: 'Centered heading, then review cards in a row: quote icon, 5 stars, quote text, round avatar with initials, name and role',
  gallery: 'Masonry-style photo grid: 4 columns, the first photo spans 2x2, images zoom slightly on hover',
  faq: 'Two columns: heading on the left, accordion on the right with thin dividers and a round plus icon that rotates when open',
  cta: 'A large rounded box with a gradient (or a photo with dark overlay) background: heading and text on the left, buttons on the right',
  contact: 'Two columns: heading, text and button on the left; a card with phone, email, address and hours (each with an icon tile) on the right',
  pagehero: 'Inner page header: small breadcrumb (Home > Page), very large H1 page title and a short intro line, left aligned, generous top padding; dark background with a soft gradient glow (or a photo with dark overlay)',
  richtext: 'Long-form text page: a narrow reading column (max 780px) with H2 headings, paragraphs and bullet lists, thin dividers between blocks; on desktop a sticky "On this page" list of links on the left',
}

const content = (s: Section): string => {
  const lines: string[] = []
  const add = (k: string, v?: string) => { if (v) lines.push(`- ${k}: "${v}"`) }
  add('Eyebrow label', s.eyebrow)
  if ('title' in s) add('Heading', s.title)
  if ('subtitle' in s) add('Subtext', s.subtitle)
  switch (s.type) {
    case 'hero':
      if (s.highlight) add('Highlight these words in the accent colour', s.highlight)
      add('Primary button', s.primary.label); add('Secondary button', s.secondary?.label)
      s.badges?.forEach((b) => add('Trust point', b))
      break
    case 'about': add('Text', s.text); s.bullets?.forEach((b) => add('Tick item', b)); add('Button', s.button?.label); break
    case 'marquee': s.items.forEach((x) => add('Word', x)); break
    case 'services': case 'steps': case 'checklist':
      s.items.forEach((it, k) => lines.push(`- Item ${k + 1}: "${it.title}" – ${it.text}`)); break
    case 'pricing': s.plans.forEach((p) => lines.push(`- Plan "${p.name}" ${p.price}${p.period ? ` ${p.period}` : ''}${p.highlighted ? ' (highlighted)' : ''}: ${p.features.join(', ')}; button "${p.button.label}"`)); break
    case 'stats': s.items.forEach((it) => lines.push(`- ${it.value} – ${it.label}`)); break
    case 'testimonials': s.items.forEach((it) => lines.push(`- "${it.quote}" – ${it.name}${it.role ? `, ${it.role}` : ''}`)); break
    case 'faq': s.items.forEach((it) => lines.push(`- Q: ${it.q} / A: ${it.a}`)); break
    case 'cta': add('Text', s.text); add('Primary button', s.primary.label); add('Secondary button', s.secondary?.label); break
    case 'contact': add('Text', s.text); add('Phone', s.phone); add('Email', s.email); add('Address', s.address); add('Hours', s.hours); if (s.form) lines.push('- An enquiry form card with Name, Email, Phone and Message fields and a submit button'); break
    case 'pagehero': add('Intro', s.subtitle); break
    case 'richtext': s.blocks.forEach((b) => lines.push(`- ${b.heading}: ${b.text.replace(/\s+/g, ' ').slice(0, 300)}${b.text.length > 300 ? '…' : ''}`)); break
    default: break
  }
  return lines.join('\n')
}

export const elementorAiPrompt = (spec: DesignSpec, sectionId: string): string => {
  const i = spec.page.sections.findIndex((s) => s.id === sectionId)
  const s = spec.page.sections[i]
  if (!s) return ''
  const col = sectionColors(spec, s, i)
  const b = spec.brand
  const layout = s.type === 'hero'
    ? s.variant === 'split'
      ? 'Split hero: big headline, subtext, two buttons and trust points on the left; a tall rounded image on the right with two small floating info cards overlapping its edges'
      : s.variant === 'immersive'
        ? 'Full-screen hero (100vh) with a full-bleed photo background, a dark gradient overlay from the bottom, a huge headline bottom-left, subtext and two buttons below it, and a frosted-glass card with 3 trust points bottom-right; small scroll indicator at the bottom'
        : 'Large hero with a photo background and dark overlay, everything centered: huge headline, subtext, two buttons, trust points in a row' + (s.variant === 'card' ? '; the hero sits inside a big rounded card with 14px margin around it' : '')
    : LAYOUT[s.type]
  return `Create a premium, modern ${s.type === 'hero' ? 'hero' : s.type} section using Elementor containers (Flexbox).

LAYOUT
${layout}.
Boxed content width 1240px, generous spacing (section padding about 120px top/bottom on desktop, 80px tablet, 64px mobile).

STYLE
- Section background: ${col.bg}${s.style?.image ? ' with a background photo and a dark overlay' : ''}; headings ${col.heading}; text ${col.text}
- Brand colours: primary ${b.colors.primary}, accent ${b.colors.accent}, dark ${b.colors.dark}
- Heading font: ${b.fonts.heading} (bold, tight letter-spacing about -0.03em, large sizes); body font: ${b.fonts.body}
- Corner radius ${b.radius}px; buttons ${b.buttonShape}; cards ${b.shadow === 'soft' ? 'with a soft large shadow and a thin 1px border' : b.shadow === 'hard' ? 'with a 2px dark border and a hard offset shadow' : 'flat with a thin border'}
- Eyebrow label: small uppercase text with wide letter-spacing and a short accent line before it

CONTENT (use exactly)
${content(s)}

MOTION
${spec.motion === 'none' ? 'No animation.' : 'Elementor Motion Effects / Entrance animations: fade-in-up for text and cards with a small stagger (100ms), images reveal on scroll' + (spec.motion === 'bold' ? ', slight parallax on images, headline words slide up one by one' : '') + '. Buttons lift 2px on hover.'}

RESPONSIVE
Desktop as above. Tablet: columns stack, headings about 70% size. Mobile: one column, full-width buttons, font sizes reduced, no horizontal scroll.
Use proper heading tags (one H1 only in the hero, H2 for section titles) and good contrast.`
}

// Scoped CSS so the section can live inside any WordPress theme without changing the rest of the page.
export const scopeCss = (css: string) => css
  .replace(/(^|[}\s]):root\{/g, '$1.bx-root{')
  .replace(/(^|[}\s])body\{/g, '$1.bx-root{')
  .replace('*{box-sizing:border-box;margin:0;padding:0}', '.bx-root,.bx-root *{box-sizing:border-box;margin:0;padding:0}')
  .replace(/html\{[^}]*\}\n/, '')
  .replace(/html:not\(\.lenis\)\{[^}]*\}\n/, '')
  .replace('img{max-width', '.bx-root img{max-width')
  // Buttons keep their own colours (a scoped `a` rule would otherwise outrank .bx-btn-light and similar).
  .replace('a{color:inherit}', '.bx-root a:not(.bx-btn){color:inherit}')
  .replace('::selection', '.bx-root ::selection')
  .replace(/\*,\*::before,\*::after\{animation/, '.bx-root *,.bx-root *::before,.bx-root *::after{animation')

export const sectionWidgetCode = (spec: DesignSpec, sectionId: string, assetBase: string): string => {
  const s = spec.page.sections.find((x) => x.id === sectionId)
  if (!s) return ''
  const one: DesignSpec = { ...spec, page: { ...spec.page, sections: [s] } }
  const page = renderHtml(one, { assetBase })
  const body = page.match(/<main>([\s\S]*)<\/main>/)?.[1] ?? ''
  const motion = spec.motion === 'none' ? '' : `
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
<script>if(!window.__bxMotion){window.__bxMotion=1;window.addEventListener('load',function(){if(document.body.classList.contains('elementor-editor-active'))return;${motionScript(spec.motion, false)}});}</script>`
  return `<!-- Brixmint section: ${s.type} (${s.id}). Paste into an Elementor "HTML" widget. -->
<link rel="stylesheet" href="${fontUrl(spec.brand)}" />
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
<style>${scopeCss(siteCss(spec))}</style>
<div class="bx-root bx-theme-${spec.theme}">${body.trim()}</div>${motion}`
}
