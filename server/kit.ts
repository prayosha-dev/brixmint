// Builds the per-project WordPress plugin ("site kit"): one Elementor widget per section plus header and footer,
// the design CSS + GSAP motion, bundled images, and (optionally) ACF field groups.
// The PHP lives in server/kit/*.php; only the namespace and a small generated part change per project.
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { strToU8, zipSync } from 'fflate'
import { type DesignSpec, pageView, readableOn, resolveTone, sectionColors } from '../shared/spec.ts'
import { LEGAL_LINKS, fontUrl, footerServices, motionScript, siteCss, uiMockup } from '../shared/render.ts'
import { scopeCss } from '../shared/sectionTools.ts'
import { SECTION_TITLES, sectionKeys, sectionModel, siteModel } from '../shared/model.ts'
import { type AcfMode, acfGroups, kitId } from '../shared/acf.ts'
import { ROOT } from './store.ts'

const KIT_SRC = path.join(ROOT, 'server', 'kit')

const ICONS: Record<string, string> = {
  hero: 'eicon-banner', marquee: 'eicon-animation-text', about: 'eicon-image-box', services: 'eicon-gallery-grid', steps: 'eicon-number-field',
  checklist: 'eicon-checkbox', pricing: 'eicon-price-table', stats: 'eicon-counter', testimonials: 'eicon-testimonial', gallery: 'eicon-gallery-masonry',
  faq: 'eicon-accordion', cta: 'eicon-call-to-action', contact: 'eicon-envelope', header: 'eicon-header', footer: 'eicon-footer',
  pagehero: 'eicon-header', richtext: 'eicon-post-content',
}

export const kitSlug = (name: string) => `brixmint-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'site'}`
export const widgetPrefix = (projectId: string) => `bxk_${kitId(projectId)}`

// Pages of the site: homepage ('' slug) and inner pages.
const sitePages = (spec: DesignSpec) => [{ id: '', slug: '', title: 'Home' }, ...spec.pages.map((x) => ({ id: x.id, slug: x.slug, title: x.title }))]

// Widget keys of one page in order: header, sections, footer.
const widgetKeys = (spec: DesignSpec, hf: boolean, pageId = '') => {
  const pg = spec.pages.find((x) => x.id === pageId)
  return [...(hf ? ['site_header'] : []), ...sectionKeys(pageView(spec, pageId), pg?.slug ?? ''), ...(hf ? ['site_footer'] : [])]
}

export const kitConfig = (spec: DesignSpec, acf: AcfMode, projectId: string) => {
  const c = spec.brand.colors
  const widgets: Record<string, unknown> = {}
  const site = siteModel(spec.site)
  const theme = spec.theme === 'dark' ? 'dark' : 'light'
  widgets.site_header = { type: 'header', title: 'Header', icon: ICONS.header, theme, fields: site }
  for (const pg of sitePages(spec)) {
  const view = pageView(spec, pg.id)
  const keys = sectionKeys(view, pg.slug)
  const counts = new Map<string, number>()
  view.page.sections.forEach((s, i) => {
    const col = sectionColors(view, s, i)
    const n = (counts.get(s.type) ?? 0) + 1
    counts.set(s.type, n)
    widgets[keys[i]!] = {
      type: s.type,
      title: `${pg.slug ? `${pg.title} · ` : ''}${SECTION_TITLES[s.type]}${n > 1 ? ` ${n}` : ''}`,
      icon: ICONS[s.type] ?? 'eicon-section',
      anchor: s.id,
      variant: s.type === 'hero' ? s.variant : '',
      layout: s.type === 'services' ? s.layout ?? 'grid' : '',
      // Centred hero: the product mockup is drawn at export time from the site's own content.
      mockup_html: s.type === 'hero' && s.variant === 'centered' && (s.mockup || !s.image?.src) ? uiMockup(view) : '',
      video: s.type === 'hero' && s.video && s.variant !== 'centered' && s.variant !== 'split' ? s.video : '',
      hc_dark: s.type === 'hero' && readableOn(s.style?.bg ?? c.primary) === '#ffffff',
      image_side: s.type === 'about' ? s.imageSide ?? 'left' : '',
      solid: s.type === 'hero' && Boolean(s.style?.bg && !s.style?.image?.src),
      form: s.type === 'contact' && Boolean(s.form),
      mesh: s.type === 'pagehero' && !s.style?.bg && !s.style?.image?.src && resolveTone(s, i) === 'dark',
      toc: s.type === 'richtext' && s.toc !== false,
      colors: { bg: col.bg, heading: col.heading, text: col.text, card: col.card },
      card_fg_dark: c.text,
      card_hd_dark: c.dark,
      bg_image: s.style?.image?.src ?? '',
      overlay: s.style?.overlay ?? 55,
      fields: sectionModel(s),
    }
  })
  }
  widgets.site_footer = { type: 'footer', title: 'Footer', icon: ICONS.footer, theme, fields: site, footer_services: footerServices(spec), legal: LEGAL_LINKS }
  return {
    name: spec.site.name,
    category: `Brixmint · ${spec.site.name}`,
    theme,
    fonts_url: fontUrl(spec.brand),
    widgets,
    acf: acf === 'none' ? { mode: 'none' } : acfGroups(spec, projectId, acf, true),
  }
}

const kitCss = (spec: DesignSpec, prefix: string) => `${scopeCss(siteCss(spec))}
/* Elementor wrappers around Brixmint widgets: no extra spacing, sticky header */
.elementor-widget[class*="elementor-widget-${prefix}_"]{margin:0!important;--kit-widget-spacing:0px}
.elementor-widget[class*="elementor-widget-${prefix}_"]>.elementor-widget-container{margin:0;padding:0}
.e-con:has(>.elementor-widget-${prefix}_site_header),.e-con:has(>.e-con-inner>.elementor-widget-${prefix}_site_header){position:sticky;top:var(--wp-admin--admin-bar--height,0px);z-index:99}
.bx-root .bx-header{position:relative}
`

const kitJs = (spec: DesignSpec) =>
  `/* Brixmint motion (GSAP + ScrollTrigger). Skipped inside the Elementor editor. */
window.addEventListener('load',function(){if(document.body.classList.contains('elementor-editor-active'))return;${motionScript(spec.motion, false)}});\n`

const phpString = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

const mainFile = (spec: DesignSpec, ns: string, prefix: string, version: string) => `<?php
/**
 * Plugin Name:       Brixmint · ${spec.site.name.replace(/\*\//g, '')}
 * Description:       Elementor widgets${''} for the ${spec.site.name.replace(/\*\//g, '')} website (header, footer and every homepage section), with optional ACF fields. Made with Brixmint.
 * Version:           ${version}
 * Requires at least: 6.2
 * Requires PHP:      7.4
 * Requires Plugins:  elementor
 * License:           GPL-2.0-or-later
 */
namespace ${ns};

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const FILE    = __FILE__;
const VERSION = ${phpString(version)};
const PREFIX  = ${phpString(prefix)};

require_once __DIR__ . '/includes/plugin.php';
require_once __DIR__ . '/includes/render.php';
require_once __DIR__ . '/includes/acf.php';
`

const widgetsFile = (ns: string, keys: string[]) => `<?php
/** One widget class per section of the design (generated by Brixmint). */
namespace ${ns};

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

${keys.map((k) => `final class W_${k} extends Section_Widget {\n\tconst KEY = '${k}';\n}`).join('\n\n')}

function widget_classes(): array {
	return array(
${keys.map((k) => `\t\t__NAMESPACE__ . '\\W_${k}',`).join('\n')}
	);
}
`

/** Files of the installable plugin, all inside one folder (what WordPress expects in a plugin zip). */
export const buildPlugin = async (spec: DesignSpec, projectId: string, acf: AcfMode, images: Record<string, Uint8Array>) => {
  const slug = kitSlug(spec.site.name)
  const kid = kitId(projectId)
  const ns = `Brixmint\\Kit_${kid}`
  const prefix = widgetPrefix(projectId)
  const now = new Date()
  const version = `1.0.${now.getFullYear() % 100}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
  const withNs = async (name: string) => (await readFile(path.join(KIT_SRC, name), 'utf8')).replace(/^namespace Brixmint\\Kit;$/m, `namespace ${ns};`)
  const config = kitConfig(spec, acf, projectId)
  const files: Record<string, Uint8Array> = {
    [`${slug}/${slug}.php`]: strToU8(mainFile(spec, ns, prefix, version)),
    [`${slug}/includes/plugin.php`]: strToU8(await withNs('plugin.php')),
    [`${slug}/includes/render.php`]: strToU8(await withNs('render.php')),
    [`${slug}/includes/widget.php`]: strToU8(await withNs('widget.php')),
    [`${slug}/includes/acf.php`]: strToU8(await withNs('acf.php')),
    [`${slug}/includes/widgets.php`]: strToU8(widgetsFile(ns, Object.keys(config.widgets))),
    [`${slug}/includes/index.php`]: strToU8('<?php // Silence is golden.\n'),
    [`${slug}/data/kit.json`]: strToU8(JSON.stringify(config)),
    [`${slug}/data/index.php`]: strToU8('<?php // Silence is golden.\n'),
    [`${slug}/assets/brixmint.css`]: strToU8(kitCss(spec, prefix)),
    [`${slug}/assets/brixmint.js`]: strToU8(kitJs(spec)),
  }
  for (const [name, bytes] of Object.entries(images)) files[`${slug}/assets/img/${name}`] = bytes
  return { slug, files, config, prefix }
}

/** Elementor page template that places the Brixmint widgets (needs the plugin installed first). */
export const widgetTemplate = (spec: DesignSpec, projectId: string, hf: boolean, pageId = '') => {
  const prefix = widgetPrefix(projectId)
  const id = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')
  const zero = { unit: 'px', top: '0', right: '0', bottom: '0', left: '0', isLinked: true }
  return {
    version: '0.4',
    title: `${spec.site.name} – ${pageView(spec, pageId).page.title} (Brixmint widgets)`,
    type: 'page',
    page_settings: { hide_title: 'yes', template: hf ? 'elementor_canvas' : 'elementor_header_footer' },
    content: widgetKeys(spec, hf, pageId).map((key) => ({
      id: id(), elType: 'container', isInner: false,
      settings: { content_width: 'full', flex_direction: 'column', padding: zero, margin: zero, flex_gap: { unit: 'px', size: 0, column: '0', row: '0' } },
      elements: [{ id: id(), elType: 'widget', widgetType: `${prefix}_${key}`, isInner: false, settings: {}, elements: [] }],
    })),
  }
}

export const KIT_README = (spec: DesignSpec, slug: string, acf: AcfMode, hasTemplate: boolean) => `BRIXMINT SITE KIT – ${spec.site.name}
${'='.repeat(20 + spec.site.name.length)}

What is inside
- ${slug}.zip ............ WordPress plugin: Elementor widgets for the header, footer and every section of every page
${hasTemplate ? `- elementor-page-*.json ... one Elementor template per page (home${spec.pages.map((x) => `, ${x.slug}`).join('')}) that places those widgets in order\n` : ''}${acf !== 'none' ? `- acf-field-groups.json .. the same ACF fields as JSON (only for sites where you do NOT install the plugin)\n` : ''}
1) Install the plugin
   WordPress > Plugins > Add New > Upload Plugin > choose ${slug}.zip > Install > Activate.
   Needs Elementor (free is enough). Works with Elementor Pro too.
   In the Elementor editor the widgets are in the panel group "Brixmint · ${spec.site.name}".

2) Build the page
   Templates > Saved Templates > Import Templates > choose the elementor-page-*.json files.
   Create the pages first (Pages > Add New) with these exact slugs: ${spec.pages.length ? spec.pages.map((x) => `/${x.slug}/`).join(', ') : '(homepage only)'}.
   Then open each page > Edit with Elementor > folder icon > My Templates > Insert its template.
   (Or drag the widgets in yourself.) Page Layout: "Elementor Canvas" if you use the Header/Footer widgets.
   Every widget has Content (texts, images, links, lists) and Style > Section colours (background, headings,
   text, cards, background image) – all editable by your client.
${acf === 'none' ? '' : `
3) ACF ${acf === 'pro' ? 'Pro' : '(free)'}
   Install "Advanced Custom Fields"${acf === 'pro' ? ' PRO' : ''}. The plugin registers the fields itself – do not import the JSON as well,
   or you will see every field twice.
   - Homepage fields: edit the page that is set as the homepage (Settings > Reading > "A static page").
     Each section has its own tab.${spec.pages.length ? `
   - Inner page fields appear on the page with the matching slug (${spec.pages.map((x) => `/${x.slug}/`).join(', ')}) once that page exists.` : ''}
${acf === 'pro'
    ? '   - Header & footer fields: the new admin menu "' + `${spec.site.name} – Site settings`.slice(0, 60) + '".\n   - Lists (services, reviews, FAQ ...) are repeaters: add, remove and drag rows.'
    : '   - Header & footer fields are on the homepage too (tab "Header & footer").\n   - Lists (services, reviews, FAQ ...) are numbered rows: leave a row empty to hide it.'}
   Each widget has Content > "Content source": ACF fields (default) or the widget's own settings.
   An empty ACF field falls back to the widget text, so the page never shows blanks.
   With Elementor Pro you can also connect any other widget to these fields with Dynamic Tags > ACF.
`}
Images are inside the plugin (assets/img). Replace them in the widgets or ACF image fields with your own Media Library images.
Fonts: Google Fonts (${spec.brand.fonts.heading} + ${spec.brand.fonts.body}). Icons: Font Awesome 6. Motion: GSAP + ScrollTrigger (from jsDelivr).
`

/** The whole download: installable plugin zip + template + ACF JSON + steps. */
export const buildKitPackage = async (spec: DesignSpec, projectId: string, acf: AcfMode, hf: boolean, images: Record<string, Uint8Array>) => {
  const { slug, files, config } = await buildPlugin(spec, projectId, acf, images)
  const out: Record<string, Uint8Array> = {
    [`${slug}.zip`]: zipSync(files, { level: 6 }),
    'elementor-page-home.json': strToU8(JSON.stringify(widgetTemplate(spec, projectId, hf), null, 2)),
    ...Object.fromEntries(spec.pages.map((pg) => [`elementor-page-${pg.slug}.json`, strToU8(JSON.stringify(widgetTemplate(spec, projectId, hf, pg.id), null, 2))])),
    'README.txt': strToU8(KIT_README(spec, slug, acf, true)),
  }
  if (acf !== 'none') out['acf-field-groups.json'] = strToU8(JSON.stringify(acfGroups(spec, projectId, acf).groups, null, 2))
  return { slug, zip: zipSync(out, { level: 6 }) }
}
