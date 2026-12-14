// Compiles a DesignSpec into a native Elementor page template (containers + classic widgets).
// Import in WordPress: Templates > Saved Templates > Import Templates.
import {
  type Brand, type Button, type DesignSpec, type ElementorMode, type ImageRef, type Section,
  isExternal, mix, readableOn, sectionColors, withAlpha,
} from './spec.ts'
import { LEGAL_LINKS, MOCKUP_CSS, bentoSpans, brandLook, footLogoClass, footerServices, motionScript, richHtml, uiMockup } from './render.ts'

export type ElementorOptions = {
  mode: ElementorMode
  includeHeaderFooter: boolean
  imageBaseUrl: string // where the images live on the WordPress site; empty = leave image placeholders
  title?: string
}

type Settings = Record<string, unknown>
type El = { id: string; elType: 'container' | 'widget'; widgetType?: string; isInner: boolean; settings: Settings; elements: El[] }

const uid = () => Math.random().toString(16).slice(2, 9).padEnd(7, '0')
const px = (n: number, unit = 'px') => ({ unit, size: n, sizes: [] as number[] })
const box = (t: number, r = t, b = t, l = r, unit = 'px') => ({
  unit, top: String(t), right: String(r), bottom: String(b), left: String(l), isLinked: t === r && r === b && b === l,
})
const gap = (n: number) => ({ unit: 'px', size: n, column: String(n), row: String(n) })
const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const fa = (name: string) => ({ value: `fas fa-${name}`, library: 'fa-solid' })

const container = (settings: Settings, elements: El[], isInner = true): El => ({
  id: uid(), elType: 'container', isInner, settings: { content_width: 'full', flex_direction: 'column', ...settings }, elements,
})
const widget = (widgetType: string, settings: Settings): El => ({ id: uid(), elType: 'widget', widgetType, isInner: false, settings, elements: [] })

const typo = (prefix: string, family: string, sizes: [number, number?, number?], weight = '400', lineHeight?: number, upper = false): Settings => {
  const out: Settings = {
    [`${prefix}_typography`]: 'custom',
    [`${prefix}_font_family`]: family,
    [`${prefix}_font_size`]: px(sizes[0]),
    [`${prefix}_font_weight`]: weight,
  }
  if (sizes[1]) out[`${prefix}_font_size_tablet`] = px(sizes[1])
  if (sizes[2]) out[`${prefix}_font_size_mobile`] = px(sizes[2])
  if (lineHeight) out[`${prefix}_line_height`] = px(lineHeight, 'em')
  if (upper) out[`${prefix}_text_transform`] = 'uppercase'
  return out
}

export const toElementor = (spec: DesignSpec, opts: ElementorOptions) => {
  const b: Brand = spec.brand
  const c = b.colors
  const pro = opts.mode === 'pro'
  const radius = b.radius
  const btnRadius = b.buttonShape === 'pill' ? 999 : b.buttonShape === 'rounded' ? Math.max(8, Math.round(radius / 2)) : 4
  const upper = b.headingCase === 'upper'
  const look = brandLook(b)
  const HW = String(look.hw)
  const HW3 = String(Math.max(look.hw, look.hw <= 400 ? 400 : 500))
  // Hero headline with the highlighted words styled per the brand's highlight style.
  const highlighted = (title: string, hl?: string) => {
    if (!hl || !title.includes(hl) || look.hl === 'none') return esc(title)
    const wrap = look.hl === 'italic' ? `<em style="font-style:italic">${esc(hl)}</em>`
      : look.hl === 'underline' ? `<span style="background:linear-gradient(transparent 64%, ${withAlpha(c.accent, 0.55)} 64%, ${withAlpha(c.accent, 0.55)} 92%, transparent 92%);padding:0 .04em">${esc(hl)}</span>`
        : `<span style="color:${c.accent}">${esc(hl)}</span>`
    return esc(title).replace(esc(hl), wrap)
  }

  const imgUrl = (ref?: ImageRef): string => {
    if (!ref?.src) return ''
    if (isExternal(ref.src)) return ref.src
    return opts.imageBaseUrl ? `${opts.imageBaseUrl.replace(/\/+$/, '')}/${encodeURIComponent(ref.src)}` : ''
  }

  const cardStyle = (bg: string): Settings => {
    const base: Settings = {
      background_background: 'classic', background_color: bg,
      border_radius: box(radius),
      padding: box(32, 30), padding_mobile: box(24, 22),
    }
    if (b.surface === 'glass') {
      // Frosted glass: translucent fill + light edge; the blur itself comes from the helper CSS (.bx-stagger > .e-con).
      return { ...base, background_color: withAlpha(bg, spec.theme === 'dark' ? 0.5 : 0.66),
        border_border: 'solid', border_width: box(1), border_color: withAlpha('#ffffff', spec.theme === 'dark' ? 0.14 : 0.7),
        box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: { horizontal: 0, vertical: 18, blur: 40, spread: -24, color: withAlpha('#000000', spec.theme === 'dark' ? 0.7 : 0.25) } }
    }
    if (b.shadow === 'hard') {
      return { ...base, border_border: 'solid', border_width: box(2), border_color: c.dark,
        box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: { horizontal: 6, vertical: 6, blur: 0, spread: 0, color: c.dark } }
    }
    if (b.shadow === 'soft') {
      return { ...base, box_shadow_box_shadow_type: 'yes', box_shadow_box_shadow: { horizontal: 0, vertical: 8, blur: 20, spread: -12, color: withAlpha(c.dark, 0.22) } }
    }
    return { ...base, border_border: 'solid', border_width: box(1), border_color: withAlpha(c.dark, 0.12) }
  }

  // ---------- widgets ----------
  const heading = (text: string, tag: string, color: string, sizes: [number, number?, number?], align = 'left', extra: Settings = {}) =>
    widget('heading', {
      title: text, header_size: tag, align, title_color: color,
      ...typo('typography', b.fonts.heading, sizes, HW, 1.1, upper),
      typography_letter_spacing: px(look.hw <= 400 ? -1.2 : -0.8),
      _css_classes: 'bx-reveal', ...extra,
    })
  const eyebrow = (text: string, align = 'left', onColor?: string): El | null => {
    if (look.label === 'none') return null
    const fgc = onColor ?? c.dark
    if (look.label === 'plain') {
      return widget('heading', {
        title: text, header_size: 'p', align, title_color: withAlpha(fgc, 0.75),
        ...typo('typography', b.fonts.body, [16], '500', 1.3),
        _element_width: 'auto', _css_classes: 'bx-reveal',
      })
    }
    if (look.label === 'pill') {
      return widget('heading', {
        title: `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${c.accent};margin-right:.6em;vertical-align:middle"></span>${esc(text)}`,
        header_size: 'p', align, title_color: fgc,
        ...typo('typography', b.fonts.body, [13], '500', 1.2),
        _padding: box(7, 16, 7, 12), _border_radius: box(999),
        _border_border: 'solid', _border_width: box(1), _border_color: withAlpha(fgc, 0.28),
        _element_width: 'auto', _css_classes: 'bx-reveal',
      })
    }
    return widget('heading', {
      title: text, header_size: 'p', align, title_color: readableOn(c.accent, c.dark, '#ffffff'),
      ...typo('typography', b.fonts.body, [13], '700', 1.2, true),
      typography_letter_spacing: px(2),
      _background_background: 'classic', _background_color: c.accent,
      _padding: box(8, 18), _border_radius: box(999),
      _element_width: 'auto',
      _css_classes: 'bx-reveal',
    })
  }
  const text = (t: string, color: string, align = 'left', size = 17) =>
    widget('text-editor', {
      editor: `<p>${esc(t)}</p>`, text_color: color, align,
      ...typo('typography', b.fonts.body, [size, size, 16], '400', 1.65),
      _css_classes: 'bx-reveal',
    })
  const button = (bt: Button | undefined, kind: 'primary' | 'secondary' | 'dark' | 'light', fg: string, align = 'left'): El | null => {
    if (!bt?.label) return null
    const bg = kind === 'primary' ? c.primary : kind === 'dark' ? c.dark : kind === 'light' ? '#ffffff' : 'transparent'
    const color = kind === 'secondary' ? fg : readableOn(bg === 'transparent' ? c.light : bg, c.dark, '#ffffff')
    const hoverBg = kind === 'secondary' ? fg : mix(bg, c.dark, 0.15)
    const hoverFg = kind === 'secondary' ? readableOn(fg, c.dark, '#ffffff') : color
    return widget('button', {
      text: bt.label,
      link: { url: bt.url || '#', is_external: '', nofollow: '', custom_attributes: '' },
      align, align_mobile: 'justify', size: 'md',
      ...typo('typography', b.fonts.body, [16, 16, 15], '700'),
      button_text_color: color,
      background_background: 'classic', background_color: bg,
      hover_color: kind === 'light' ? readableOn(c.accent, c.dark, '#ffffff') : hoverFg,
      button_background_hover_background: 'classic', button_background_hover_color: kind === 'light' ? c.accent : hoverBg,
      ...(kind !== 'secondary' ? { selected_icon: fa('arrow-right'), icon_align: 'right', icon_indent: px(10) } : {}),
      border_border: 'solid', border_width: box(2),
      border_color: kind === 'secondary' ? fg : b.shadow === 'hard' ? c.dark : bg,
      border_radius: box(btnRadius),
      text_padding: box(16, 30),
      hover_animation: 'float',
      _element_width: 'auto',
      _css_classes: 'bx-reveal',
      ...(b.shadow === 'hard' && kind !== 'secondary'
        ? { button_box_shadow_box_shadow_type: 'yes', button_box_shadow_box_shadow: { horizontal: 4, vertical: 4, blur: 0, spread: 0, color: c.dark } }
        : {}),
    })
  }
  const image = (ref: ImageRef | undefined, height: number, heightMobile = Math.round(height * 0.65)) =>
    widget('image', {
      image: { url: imgUrl(ref), id: '', alt: ref?.alt ?? '', source: 'library' },
      image_size: 'full',
      width: px(100, '%'),
      height: px(height), height_mobile: px(heightMobile),
      'object-fit': 'cover',
      image_border_radius: box(Math.max(radius, 20)),
      _css_classes: 'bx-reveal',
      ...(b.shadow === 'hard'
        ? { image_border_border: 'solid', image_border_width: box(2), image_border_color: c.dark, image_box_shadow_box_shadow_type: 'yes', image_box_shadow_box_shadow: { horizontal: 6, vertical: 6, blur: 0, spread: 0, color: c.dark } }
        : {}),
    })
  const iconList = (items: { text: string; icon?: string; url?: string }[], iconColor: string, textColor: string, inline = false, align = 'left') =>
    widget('icon-list', {
      view: inline ? 'inline' : 'traditional',
      icon_list: items.map((it) => ({ _id: uid(), text: it.text, selected_icon: fa(it.icon ?? 'check'), link: { url: it.url ?? '', is_external: '', nofollow: '' } })),
      icon_color: iconColor, text_color: textColor, icon_size: px(15), space_between: px(inline ? 26 : 12),
      icon_align: align,
      ...typo('icon_typography', b.fonts.body, [16, 16, 15], '500'),
      _css_classes: 'bx-reveal',
    })
  const iconBox = (iconName: string, title: string, desc: string, hd: string, fg: string, position: 'top' | 'left' = 'top') =>
    widget('icon-box', {
      selected_icon: fa(iconName), view: 'stacked', shape: 'circle', position,
      primary_color: c.accent, secondary_color: readableOn(c.accent, c.dark, '#ffffff'),
      icon_size: px(24), icon_padding: px(16), icon_space: px(16),
      title_text: title, description_text: desc, title_size: 'h3', text_align: 'left',
      title_color: hd, description_color: fg,
      ...typo('title_typography', b.fonts.heading, [21, 20, 19], HW3, 1.25, upper),
      ...typo('description_typography', b.fonts.body, [16, 16, 15], '400', 1.6),
    })

  // Section background image from the section's own style (with a dark overlay so text stays readable).
  const bgImage = (s: Section): Settings => {
    const url = imgUrl(s.style?.image)
    if (!url) return {}
    return {
      background_image: { url, id: '' }, background_position: 'center center', background_size: 'cover', background_repeat: 'no-repeat',
      background_overlay_background: 'classic', background_overlay_color: '#000000',
      background_overlay_opacity: { unit: 'px', size: (s.style?.overlay ?? 55) / 100, sizes: [] },
    }
  }

  // ---------- layout helpers ----------
  const section = (s: Section, i: number, children: El[], extra: Settings = {}) => {
    const tone = sectionColors(spec, s, i)
    return container({
      content_width: 'boxed', boxed_width: px(1200),
      flex_direction: 'column', flex_gap: gap(28),
      padding: box(104, 20), padding_tablet: box(84, 20), padding_mobile: box(64, 16),
      background_background: 'classic', background_color: tone.bg,
      ...bgImage(s),
      css_classes: `bx-sec bx-s-${s.type}`, _element_id: s.id,
      ...extra,
    }, children, false)
  }
  const head = (s: Section, i: number, title: string, subtitle?: string, align: 'center' | 'left' = 'center') => {
    const tone = sectionColors(spec, s, i)
    return container({ flex_gap: gap(14), flex_align_items: align === 'center' ? 'center' : 'flex-start', padding: box(0, 0, 16, 0) }, [
      ...(s.eyebrow ? [eyebrow(s.eyebrow, align, tone.heading)].filter((x): x is El => Boolean(x)) : []),
      heading(title, 'h2', tone.heading, [52, 40, 32], align),
      ...(subtitle ? [text(subtitle, tone.text, align, 19)] : []),
    ])
  }
  const row = (children: El[], g = 24, extra: Settings = {}) =>
    container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(g), flex_justify_content: 'center', flex_align_items: 'stretch', css_classes: 'bx-stagger', ...extra }, children)
  const col = (w: number, wt: number, children: El[], extra: Settings = {}) =>
    container({ width: px(w, '%'), width_tablet: px(wt, '%'), width_mobile: px(100, '%'), flex_gap: gap(14), ...extra }, children)
  const cols3 = (n: number) => (n >= 4 ? 23 : n === 2 ? 48 : 31)
  const buttons = (items: (El | null)[], justify = 'flex-start') =>
    container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(14), flex_justify_content: justify, padding: box(12, 0, 0, 0) }, items.filter((x): x is El => Boolean(x)))

  const priceParts = (price: string) => {
    const m = price.match(/^([^\d]*)([\d][\d,]*(?:\.\d+)?)(.*)$/)
    return m ? { symbol: m[1].trim(), amount: m[2], rest: m[3].trim() } : null
  }

  // ---------- sections ----------
  const compile = (s: Section, i: number): El => {
    const tone = sectionColors(spec, s, i)
    switch (s.type) {
      case 'hero': {
        const solid = Boolean(s.style?.bg && !s.style?.image?.src)
        const onImage = s.variant !== 'split' && !solid
        const hd = onImage ? '#ffffff' : tone.heading
        const fg = onImage ? '#ffffff' : tone.text
        const align = s.variant === 'card' || s.variant === 'fullbleed' ? 'center' : 'left'
        const heroImg = solid ? undefined : s.image?.src ? s.image : s.style?.image
        const centered = s.variant === 'centered'
        const hcBg = s.style?.bg ?? c.primary
        const hcFg = readableOn(hcBg, c.dark, '#ffffff')
        const copy: El[] = [
          ...(s.eyebrow ? [eyebrow(s.eyebrow, align, centered ? hcFg : onImage ? '#ffffff' : undefined)].filter((x): x is El => Boolean(x)) : []),
          heading(
            highlighted(s.title, s.highlight),
            'h1', hd, centered ? [88, 58, 40] : [92, 60, 42], align, { _css_classes: 'bx-split', typography_letter_spacing: px(look.hw <= 400 ? -3 : -2.5), typography_line_height: px(0.98, 'em') },
          ),
          text(s.subtitle, fg, align, 21),
          buttons([button(s.primary, onImage || readableOn(tone.bg) === '#ffffff' ? 'light' : 'primary', fg), button(s.secondary, 'secondary', hd)], align === 'center' ? 'center' : 'flex-start'),
          ...(s.badges?.length ? [iconList(s.badges.map((x) => ({ text: x, icon: 'check-circle' })), onImage ? c.accent : c.primary, fg, true, align)] : []),
        ]
        if (centered) {
          // Centred editorial hero: brand-colour background, centred copy, the product rising underneath.
          const ccopy: El[] = [
            ...(s.eyebrow ? [eyebrow(s.eyebrow, 'center', hcFg)].filter((x): x is El => Boolean(x)) : []),
            heading(highlighted(s.title, s.highlight), 'h1', hcFg, [88, 58, 40], 'center',
              { _css_classes: 'bx-split', typography_letter_spacing: px(look.hw <= 400 ? -3 : -2.5), typography_line_height: px(0.98, 'em') }),
            text(s.subtitle, withAlpha(hcFg, 0.86), 'center', 20),
            buttons([button(s.primary, hcFg === '#ffffff' ? 'dark' : 'primary', hcFg, 'center'), button(s.secondary, 'secondary', hcFg, 'center')], 'center'),
            ...(s.badges?.length ? [iconList(s.badges.map((x) => ({ text: x, icon: 'check-circle' })), c.accent, hcFg, true, 'center')] : []),
          ]
          const shot = s.mockup || !imgUrl(s.image)
            ? uiMockup(spec)
            : `<div class="bx-hc-shot"><div class="bx-ui-bar"><i></i><i></i><i></i></div><img src="${esc(imgUrl(s.image))}" alt="${esc(s.image?.alt ?? '')}" style="display:block;width:100%;height:auto"></div>`
          const frameCss = `<style>${MOCKUP_CSS}
.bx-hc-stage{perspective:1600px}
.bx-hc-frame{transform-origin:50% 0;-webkit-mask-image:linear-gradient(180deg,#000 62%,transparent 98%);mask-image:linear-gradient(180deg,#000 62%,transparent 98%);max-height:clamp(300px,44vw,560px);overflow:hidden;border-radius:14px 14px 0 0}
.bx-hc-shot{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 40px 90px -30px rgba(5,10,40,.45)}</style>`
          return container({
            content_width: 'full', flex_direction: 'column', flex_align_items: 'center', flex_gap: gap(18),
            padding: box(80, 20, 0, 20), padding_mobile: box(56, 14, 0, 14),
            background_background: 'gradient', background_color: hcBg, background_color_b: mix(hcBg, c.dark, 0.18),
            background_gradient_type: 'linear', background_gradient_angle: { unit: 'deg', size: 180, sizes: [] },
            _element_id: s.id, css_classes: 'bx-sec bx-s-hero bx-hero-centered', overflow: 'hidden',
          }, [
            container({ content_width: 'boxed', boxed_width: px(1040), flex_align_items: 'center', flex_gap: gap(16) }, ccopy),
            container({ content_width: 'boxed', boxed_width: px(1180), css_classes: 'bx-hc-stage', padding: box(40, 0, 0, 0) }, [
              widget('html', { html: `${frameCss}<div class="bx-hc-frame">${shot}</div>` }),
            ]),
          ], false)
        }
        if (s.variant === 'split') {
          return section(s, i, [
            container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(56), flex_align_items: 'center' }, [
              col(52, 100, copy, { flex_gap: gap(18) }),
              col(43, 100, [image(s.image, 560, 320)]),
            ]),
          ], { background_color: tone.bg, padding: box(72, 20), padding_mobile: box(40, 16) })
        }
        const heroBg: Settings = s.video
          ? {
            // Native Elementor background video (hosted .mp4 link), with the photo as the fallback / mobile poster.
            background_background: 'video', background_video_link: s.video, background_play_on_mobile: 'yes',
            ...(heroImg?.src && imgUrl(heroImg) ? { background_video_fallback: { url: imgUrl(heroImg), id: '' } } : {}),
            background_color: s.style?.bg ?? c.dark,
            background_overlay_background: 'gradient', background_overlay_color: withAlpha('#000000', 0.2), background_overlay_color_b: s.style?.bg ?? c.dark,
            background_overlay_gradient_angle: { unit: 'deg', size: 180, sizes: [] },
            background_overlay_opacity: { unit: 'px', size: (s.style?.overlay ?? 60) / 100, sizes: [] },
          }
          : heroImg?.src && imgUrl(heroImg)
          ? {
            background_background: 'classic', background_color: s.style?.bg ?? c.dark, background_image: { url: imgUrl(heroImg), id: '' },
            background_position: 'center center', background_size: 'cover', background_repeat: 'no-repeat',
            background_overlay_background: 'gradient', background_overlay_color: withAlpha('#000000', 0.2), background_overlay_color_b: s.style?.bg ?? c.dark,
            background_overlay_gradient_angle: { unit: 'deg', size: 180, sizes: [] },
            background_overlay_opacity: { unit: 'px', size: (s.style?.overlay ?? 60) / 100, sizes: [] },
          }
          : s.style?.bg
            ? { background_background: 'classic', background_color: s.style.bg }
            : {
              background_background: 'gradient', background_color: c.dark, background_color_b: mix(c.dark, c.primary, 0.55),
              background_gradient_type: 'radial', background_gradient_position: 'top left',
            }
        const frame = container({
          min_height: px(s.variant === 'immersive' ? 92 : 84, 'vh'), min_height_mobile: px(0, 'px'),
          flex_justify_content: s.variant === 'immersive' ? 'flex-end' : 'center', flex_align_items: s.variant === 'immersive' ? 'flex-start' : 'center', flex_gap: gap(20),
          css_classes: 'bx-hero-frame',
          padding: box(120, 40), padding_tablet: box(96, 32), padding_mobile: box(80, 20),
          ...heroBg,
          ...(s.variant === 'card'
            ? { border_radius: box(Math.max(radius, 28)), ...(b.shadow === 'hard' ? { border_border: 'solid', border_width: box(3), border_color: c.dark } : {}) }
            : {}),
        }, [container({ content_width: 'boxed', boxed_width: px(s.variant === 'immersive' ? 1240 : 1000), flex_align_items: align === 'center' ? 'center' : 'flex-start', flex_gap: gap(18) }, copy)])
        return container({
          content_width: 'full', flex_direction: 'column',
          padding: s.variant === 'card' ? box(16, 16, 0, 16) : box(0), padding_mobile: s.variant === 'card' ? box(10, 10, 0, 10) : box(0),
          background_background: 'classic', background_color: spec.theme === 'dark' ? c.dark : c.light, _element_id: s.id, css_classes: 'bx-sec bx-s-hero',
        }, [frame], false)
      }
      case 'marquee': {
        const items = s.items.map((x) => `<span class="bx-mq-i">${esc(x)}</span><span class="bx-mq-d"></span>`).join('')
        const dup = items.replace(/class="bx-mq-i"/g, 'class="bx-mq-i bx-mq-dup" aria-hidden="true"')
        return container({
          content_width: 'full', padding: box(22, 0), background_background: 'classic', background_color: tone.bg, _element_id: s.id,
        }, [widget('html', {
          html: `<div class="bx-mq" style="--mq-fg:${tone.heading};--mq-a:${c.accent};--mq-p:${c.primary};font-family:'${b.fonts.heading}',sans-serif"><div class="bx-mq-t">${items}${dup}</div></div>`,
        })], false)
      }
      case 'about': {
        const copy = [
          ...(s.eyebrow ? [eyebrow(s.eyebrow)].filter((x): x is El => Boolean(x)) : []),
          heading(s.title, 'h2', tone.heading, [52, 40, 32]),
          text(s.text, tone.text),
          ...(s.bullets?.length ? [iconList(s.bullets.map((x) => ({ text: x })), c.primary, tone.text)] : []),
          ...(s.button ? [buttons([button(s.button, 'primary', tone.text)])] : []),
        ]
        const media = col(45, 100, [image(s.image, 520, 300)])
        const words = col(48, 100, copy, { flex_gap: gap(18) })
        return section(s, i, [
          container({ flex_direction: s.imageSide === 'right' ? 'row-reverse' : 'row', flex_direction_tablet: 'column', flex_wrap: 'wrap', flex_gap: gap(64), flex_align_items: 'center' },
            [media, words]),
        ])
      }
      case 'services':
        if (s.layout === 'bento' && s.items.length >= 4) {
          const spans = bentoSpans(s.items.length)
          const cardFg = readableOn(tone.card, c.text, '#ffffff')
          const cardHd = tone.heading === '#ffffff' ? readableOn(tone.card, c.dark, '#ffffff') : c.dark
          const tile = (k: number, w: number, wt: number, big = false) => {
            const it = s.items[k]
            return col(w, wt, [
              ...(big && it.image?.src ? [image(it.image, 260, 200)] : []),
              iconBox(it.icon, it.title, it.text, big ? '#ffffff' : cardHd, big ? withAlpha('#ffffff', 0.78) : cardFg),
            ], { ...cardStyle(big ? c.dark : tone.card), flex_justify_content: 'flex-end', ...(big ? { min_height: px(460), min_height_mobile: px(0), border_border: 'none' } : {}) })
          }
          const rows: El[] = [
            container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(16), css_classes: 'bx-stagger' }, [
              tile(0, 65, 100, true),
              col(33, 100, [tile(1, 100, 48), tile(2, 100, 48)], { flex_gap: gap(16), flex_direction_tablet: 'row' }),
            ]),
          ]
          const restIdx = spans.map((sp, k) => ({ sp, k })).filter((x) => x.k > 2)
          for (let k = 0; k < restIdx.length; k += 3) {
            const grp = restIdx.slice(k, k + 3)
            rows.push(row(grp.map((g) => tile(g.k, grp.length === 1 ? 100 : grp.length === 2 ? 49 : 32, 48)), 16, { flex_justify_content: 'flex-start' }))
          }
          return section(s, i, [head(s, i, s.title, s.subtitle, 'left'), ...rows])
        }
        return section(s, i, [
          head(s, i, s.title, s.subtitle),
          row(s.items.map((it) =>
            col(cols3(s.items.length), 48, [
              ...(it.image?.src ? [image(it.image, 200, 200)] : []),
              iconBox(it.icon, it.title, it.text, tone.heading === '#ffffff' ? readableOn(tone.card, c.dark, '#ffffff') : c.dark, readableOn(tone.card, c.text, '#ffffff')),
            ], cardStyle(tone.card)))),
        ])
      case 'steps':
        return section(s, i, [
          head(s, i, s.title, s.subtitle),
          row(s.items.map((it, k) => col(cols3(s.items.length), 48, [
            heading(String(k + 1).padStart(2, '0'), 'span', c.primary, [44, 40, 36]),
            heading(it.title, 'h3', readableOn(tone.card, c.dark, '#ffffff'), [22, 21, 20]),
            text(it.text, readableOn(tone.card, c.text, '#ffffff'), 'left', 16),
          ], cardStyle(tone.card)))),
        ])
      case 'checklist': {
        const items = row(s.items.map((it) => col(s.image?.src ? 100 : 48, 100, [iconBox(it.icon, it.title, it.text, tone.heading, tone.text, 'left')])), 22, { flex_justify_content: 'flex-start' })
        if (s.image?.src) {
          return section(s, i, [container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(64), flex_align_items: 'center' }, [
            col(45, 100, [image(s.image, 520, 300)]),
            col(48, 100, [head(s, i, s.title, s.subtitle, 'left'), items]),
          ])])
        }
        return section(s, i, [head(s, i, s.title, s.subtitle), items])
      }
      case 'pricing':
        return section(s, i, [
          head(s, i, s.title, s.subtitle),
          row(s.plans.map((pl) => {
            const parts = priceParts(pl.price)
            if (pro && parts) {
              return col(cols3(s.plans.length), 48, [widget('price-table', {
                heading: pl.name, sub_heading: '',
                currency_symbol: 'custom', currency_symbol_custom: parts.symbol,
                price: parts.amount, period: [parts.rest, pl.period].filter(Boolean).join(' '),
                features_list: pl.features.map((f) => ({ _id: uid(), item_text: f, selected_item_icon: fa('check'), item_icon_color: c.primary })),
                button_text: pl.button.label, link: { url: pl.button.url || '#', is_external: '', nofollow: '' },
                show_ribbon: pl.highlighted ? 'yes' : '', ribbon_title: 'Most popular', ribbon_bg_color: c.accent,
                header_bg_color: pl.highlighted ? c.dark : c.primary,
                heading_color: '#ffffff', price_color: c.dark, pricing_element_bg_color: mix(c.light, c.primary, 0.06),
                button_background_color: pl.highlighted ? c.primary : c.dark,
                button_text_color: '#ffffff', button_border_radius: box(btnRadius),
                ...typo('heading_typography', b.fonts.heading, [22], HW3),
                ...typo('price_typography', b.fonts.heading, [56, 48, 44], '800'),
                ...typo('features_list_typography', b.fonts.body, [16], '400'),
                ...typo('button_typography', b.fonts.body, [16], '700'),
              })], { ...cardStyle('#ffffff'), padding: box(0) })
            }
            const bg = pl.highlighted ? c.dark : tone.card
            const hd = readableOn(bg, c.dark, '#ffffff')
            return col(cols3(s.plans.length), 48, [
              ...(pl.highlighted ? [eyebrow('Most popular')].filter((x): x is El => Boolean(x)) : []),
              heading(pl.name, 'h3', hd, [22, 21, 20]),
              heading(`${esc(pl.price)}${pl.period ? ` <small style="font-size:.4em;opacity:.7">${esc(pl.period)}</small>` : ''}`, 'p', pl.highlighted ? '#ffffff' : c.dark, [52, 46, 42]),
              iconList(pl.features.map((f) => ({ text: f })), pl.highlighted ? c.accent : c.primary, readableOn(bg, c.text, '#ffffff')),
              buttons([button(pl.button, pl.highlighted ? 'primary' : 'secondary', hd)]),
            ], cardStyle(bg))
          })),
        ])
      case 'stats':
        return section(s, i, [row(s.items.map((it) => {
          const m = it.value.match(/^([^\d]*)([\d][\d,]*)(.*)$/)
          return col(cols3(s.items.length), 31, [m
            ? widget('counter', {
              starting_number: 0, ending_number: Number(m[2].replace(/,/g, '')), prefix: m[1], suffix: m[3],
              thousand_separator: 'yes', title: it.label, number_color: c.primary, title_color: tone.text,
              ...typo('typography_number', b.fonts.heading, [56, 48, 40], '800'),
              ...typo('typography_title', b.fonts.body, [17], '600'),
            })
            : heading(`${esc(it.value)}<br><small style="font-size:.35em">${esc(it.label)}</small>`, 'p', c.primary, [48, 42, 36], 'center'),
          ], { flex_align_items: 'center' })
        }))], { padding: box(64, 20), padding_mobile: box(48, 16) })
      case 'testimonials': {
        const cardBg = tone.card
        const hd = readableOn(cardBg, c.dark, '#ffffff')
        const fg = readableOn(cardBg, c.text, '#ffffff')
        if (pro) {
          return section(s, i, [
            head(s, i, s.title),
            widget('testimonial-carousel', {
              slides: s.items.map((it) => ({ _id: uid(), content: it.quote, name: it.name, title: it.role ?? '' })),
              skin: 'default', layout: 'image_inline', alignment: 'left',
              slides_per_view: '3', slides_per_view_tablet: '2', slides_per_view_mobile: '1',
              space_between: px(24), show_arrows: 'yes', pagination: 'bullets',
              slide_background_color: cardBg, slide_border_radius: px(radius), slide_padding: box(32, 30),
              content_color: fg, name_color: hd, title_color: fg,
              ...typo('content_typography', b.fonts.body, [17], '400', 1.6),
              ...typo('name_typography', b.fonts.heading, [17], HW3),
              arrows_color: tone.heading, pagination_color: c.accent,
            }),
          ])
        }
        return section(s, i, [
          head(s, i, s.title),
          row(s.items.map((it) => col(cols3(s.items.length), 48, [
            heading('★'.repeat(it.rating || 5), 'p', '#f5b301', [18]),
            widget('testimonial', {
              testimonial_content: it.quote, testimonial_name: it.name, testimonial_job: it.role ?? '',
              testimonial_alignment: 'left',
              content_content_color: fg, name_text_color: hd, job_text_color: fg,
              ...typo('content_typography', b.fonts.body, [17], '400', 1.6),
              ...typo('name_typography', b.fonts.heading, [17], HW3),
            }),
          ], cardStyle(cardBg)))),
        ])
      }
      case 'gallery': {
        const imgs: (ImageRef | undefined)[] = s.images.length ? s.images : [undefined, undefined, undefined, undefined]
        return section(s, i, [
          ...(s.title ? [head(s, i, s.title)] : []),
          row(imgs.map((im) => col(imgs.length >= 4 ? 23 : 31, 31, [image(im, 260, 180)], { width_mobile: px(48, '%') })), 16),
        ])
      }
      case 'faq':
        return section(s, i, [
          head(s, i, s.title),
          container({ content_width: 'boxed', boxed_width: px(820) }, [widget('accordion', {
            tabs: s.items.map((it) => ({ _id: uid(), tab_title: it.q, tab_content: `<p>${esc(it.a)}</p>` })),
            selected_icon: fa('plus'), selected_active_icon: fa('minus'),
            border_width: px(1), border_color: withAlpha(c.dark, 0.12),
            title_background: tone.card, title_color: readableOn(tone.card, c.dark, '#ffffff'), tab_active_color: c.primary,
            content_background_color: tone.card, content_color: readableOn(tone.card, c.text, '#ffffff'),
            icon_color: c.primary, icon_active_color: c.primary,
            ...typo('title_typography', b.fonts.heading, [19, 18, 17], HW3),
            ...typo('content_typography', b.fonts.body, [16], '400', 1.6),
            title_padding: box(20, 24), content_padding: box(4, 24, 22, 24),
          })]),
        ])
      case 'cta': {
        const ctaUrl = imgUrl(s.image)
        const boxBg: Settings = ctaUrl
          ? { background_background: 'classic', background_color: c.dark, background_image: { url: ctaUrl, id: '' }, background_position: 'center center', background_size: 'cover',
            background_overlay_background: 'gradient', background_overlay_color: c.dark, background_overlay_color_b: withAlpha(c.dark, 0.45), background_overlay_gradient_angle: { unit: 'deg', size: 90, sizes: [] }, background_overlay_opacity: { unit: 'px', size: 0.92, sizes: [] } }
          : { background_background: 'gradient', background_color: s.style?.bg ?? c.primary, background_color_b: mix(s.style?.bg ?? c.primary, c.dark, 0.55), background_gradient_angle: { unit: 'deg', size: 135, sizes: [] } }
        return section(s, i, [container({
          flex_direction: 'row', flex_direction_mobile: 'column', flex_wrap: 'wrap', flex_justify_content: 'space-between', flex_align_items: 'center', flex_gap: gap(32),
          padding: box(80, 72), padding_tablet: box(56, 40), padding_mobile: box(40, 24), border_radius: box(Math.max(radius, 28)),
          css_classes: 'bx-cta-box', ...boxBg,
        }, [
          col(58, 100, [heading(s.title, 'h2', '#ffffff', [56, 44, 34], 'left'), ...(s.text ? [text(s.text, withAlpha('#ffffff', 0.85), 'left', 19)] : [])]),
          buttons([button(s.primary, 'light', '#ffffff'), button(s.secondary, 'secondary', '#ffffff')], 'flex-end'),
        ])], { background_color: spec.theme === 'dark' ? c.dark : tone.bg, padding: box(72, 20), padding_mobile: box(48, 16) })
      }
      case 'contact': {
        const rows = [
          s.phone && { text: s.phone, icon: 'phone', url: `tel:${s.phone.replace(/\s/g, '')}` },
          s.email && { text: s.email, icon: 'envelope', url: `mailto:${s.email}` },
          s.address && { text: s.address, icon: 'map-marker-alt' },
          s.hours && { text: s.hours, icon: 'clock' },
        ].filter(Boolean) as { text: string; icon: string; url?: string }[]
        if (s.form && pro) {
          const cardFg = readableOn(tone.card, c.text, '#ffffff')
          const field = (id: string, type: string, label: string, width: string, required = false, extra: Settings = {}) =>
            ({ _id: uid(), custom_id: id, field_type: type, field_label: label, placeholder: '', width, required: required ? 'true' : '', ...extra })
          return section(s, i, [container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(56), flex_align_items: 'flex-start' }, [
            col(42, 100, [head(s, i, s.title, s.text, 'left'), iconList(rows, c.primary, tone.text)]),
            col(52, 100, [widget('form', {
              form_name: 'Enquiry',
              form_fields: [
                field('name', 'text', 'Name', '50', true), field('email', 'email', 'Email', '50', true),
                field('phone', 'tel', 'Phone', '100'), field('message', 'textarea', 'Message', '100', true, { rows: 5 }),
              ],
              input_size: 'md', show_labels: 'yes', mark_required: '',
              button_text: s.button?.label || 'Send message', button_size: 'md', button_width: '100',
              submit_actions: ['email'], email_to: s.email || site.email || '', email_subject: `New enquiry from the ${site.name} website`,
              success_message: 'Thank you. We will get back to you soon.',
              column_gap: px(16), row_gap: px(18),
              label_color: readableOn(tone.card, c.dark, '#ffffff'), ...typo('label_typography', b.fonts.body, [14], '600'),
              field_text_color: cardFg, field_background_color: tone.card, field_border_color: withAlpha(readableOn(tone.card), 0.18),
              field_border_width: box(1), field_border_radius: box(Math.max(8, Math.round(radius * 0.55))),
              ...typo('field_typography', b.fonts.body, [16], '400'),
              button_background_color: c.primary, button_text_color: readableOn(c.primary, c.dark, '#ffffff'),
              button_background_hover_color: mix(c.primary, c.dark, 0.15), button_border_radius: box(btnRadius),
              ...typo('button_typography', b.fonts.body, [16], '700'),
            })], cardStyle(tone.card)),
          ])])
        }
        return section(s, i, [container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(56), flex_align_items: 'center' }, [
          col(48, 100, [head(s, i, s.title, s.text, 'left'), ...(s.button ? [buttons([button(s.button, 'primary', tone.text)])] : [])]),
          col(45, 100, [iconList(rows, c.primary, readableOn(tone.card, c.text, '#ffffff'))], cardStyle(tone.card)),
        ])])
      }
      case 'pagehero': {
        const url = imgUrl(s.image)
        const hd = url ? '#ffffff' : tone.heading
        const fg = url ? withAlpha('#ffffff', 0.86) : tone.text
        const photo: Settings = url
          ? { background_image: { url, id: '' }, background_position: 'center center', background_size: 'cover', background_repeat: 'no-repeat',
            background_overlay_background: 'gradient', background_overlay_color: withAlpha(c.dark, 0.35), background_overlay_color_b: withAlpha(c.dark, 0.9),
            background_overlay_gradient_angle: { unit: 'deg', size: 180, sizes: [] }, min_height: px(480), min_height_mobile: px(360) }
          : {}
        return section(s, i, [
          widget('text-editor', {
            editor: `<p><a href="/" style="color:inherit;text-decoration:none">Home</a> &nbsp;›&nbsp; ${esc(s.title)}</p>`, text_color: fg,
            ...typo('typography', b.fonts.body, [14], '500'), _css_classes: 'bx-reveal',
          }),
          ...(s.eyebrow ? [eyebrow(s.eyebrow)].filter((x): x is El => Boolean(x)) : []),
          heading(s.title, 'h1', hd, [80, 58, 42], 'left', { _css_classes: 'bx-split' }),
          ...(s.subtitle ? [text(s.subtitle, fg, 'left', 20)] : []),
        ], { flex_justify_content: 'flex-end', flex_gap: gap(18), padding: box(128, 20, 104, 20), padding_tablet: box(104, 20, 80, 20), padding_mobile: box(80, 16, 56, 16), ...photo })
      }
      case 'richtext': {
        const toc = s.toc !== false && s.blocks.filter((x) => x.heading).length > 3
        const body: El[] = [
          ...(s.title ? [heading(s.title, 'h2', tone.heading, [40, 34, 28])] : []),
          ...(s.updated ? [text(s.updated, withAlpha(tone.text, 0.75), 'left', 15)] : []),
          ...s.blocks.flatMap((blk, k) => [
            ...(blk.heading ? [heading(blk.heading, 'h2', tone.heading, [24, 22, 20], 'left', { _element_id: `${s.id}-${k + 1}`, _margin: box(24, 0, 0, 0) })] : []),
            widget('text-editor', {
              editor: richHtml(blk.text), text_color: tone.text,
              ...typo('typography', b.fonts.body, [17, 17, 16], '400', 1.75),
            }),
          ]),
        ]
        if (!toc) return section(s, i, [container({ content_width: 'boxed', boxed_width: px(820), flex_gap: gap(12) }, body)])
        return section(s, i, [container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(56), flex_align_items: 'flex-start' }, [
          col(24, 100, [
            heading('On this page', 'p', tone.heading, [13], 'left', { typography_text_transform: 'uppercase', typography_letter_spacing: px(2) }),
            iconList(s.blocks.flatMap((blk, k) => (blk.heading ? [{ text: blk.heading, icon: 'angle-right', url: `#${s.id}-${k + 1}` }] : [])), c.primary, tone.text),
          ], { padding: box(0, 0, 0, 20), border_border: 'solid', border_width: box(0, 0, 0, 1), border_color: withAlpha(readableOn(tone.bg), 0.12) }),
          col(68, 100, body, { flex_gap: gap(12) }),
        ])])
      }
    }
  }

  // ---------- header + footer (optional) ----------
  const site = spec.site
  const logoEl = (h: number, cls = '', onDark = false) => site.logo?.src && imgUrl(site.logo)
    ? widget('image', { image: { url: imgUrl(site.logo), id: '', alt: site.logo.alt || site.name, source: 'library' }, image_size: 'full', height: px(h), height_mobile: px(Math.round(h * 0.8)), 'object-fit': 'contain', width: { unit: 'px', size: '', sizes: [] }, _element_width: 'auto', _css_classes: cls })
    : heading(esc(site.name), 'p', onDark ? '#ffffff' : spec.theme === 'dark' ? '#ffffff' : c.dark, [26, 24, 22], 'left', { _element_width: 'auto', _css_classes: '' })
  const header = container({
    content_width: 'boxed', boxed_width: px(1200), flex_direction: 'row', flex_justify_content: 'space-between', flex_align_items: 'center',
    flex_gap: gap(24), padding: box(14, 20), background_background: 'classic', background_color: spec.theme === 'dark' ? c.dark : c.light,
    border_border: 'solid', border_width: box(0, 0, 1, 0), border_color: withAlpha(c.dark, 0.08),
    sticky: 'top', sticky_on: ['desktop', 'tablet', 'mobile'],
  }, [
    logoEl(44, spec.theme === 'dark' ? footLogoClass(site.logo?.src) : ''),
    pro
      ? widget('nav-menu', { layout: 'horizontal', align_items: 'center', pointer: 'background', color_menu_item: c.dark, color_menu_item_hover: c.light, pointer_color_menu_item_hover: c.dark, ...typo('menu_typography', b.fonts.body, [16], '600'), hide_mobile: 'hidden-mobile', _element_width: 'auto' })
      : widget('icon-list', {
        view: 'inline', icon_list: site.nav.map((n) => ({ _id: uid(), text: n.label, selected_icon: { value: '', library: '' }, link: { url: n.url, is_external: '', nofollow: '' } })),
        text_color: c.dark, text_color_hover: c.primary, space_between: px(28), ...typo('icon_typography', b.fonts.body, [16], '600'),
        hide_tablet: 'hidden-tablet', hide_mobile: 'hidden-mobile', _element_width: 'auto',
      }),
    container({ flex_direction: 'row', flex_align_items: 'center', flex_gap: gap(18), width: { unit: 'px', size: '', sizes: [] }, _element_width: 'auto' }, [
      ...(site.phone ? [iconList([{ text: site.phone, icon: 'phone', url: `tel:${site.phone.replace(/\s/g, '')}` }], c.dark, c.dark, true)] : []),
      ...(site.cta ? [button(site.cta, 'primary', c.dark) as El] : []),
    ]),
  ], false)
  const footFg = withAlpha('#ffffff', 0.72)
  const services = footerServices(spec)
  const footHead = (label: string) => widget('heading', {
    title: label, header_size: 'h4', title_color: '#ffffff', ...typo('typography', b.fonts.body, [13], '600', 1.2, true), typography_letter_spacing: px(2),
  })
  const footer = container({
    content_width: 'boxed', boxed_width: px(1240), padding: box(96, 20, 28, 20), padding_mobile: box(64, 16, 24, 16), background_background: 'classic', background_color: spec.theme === 'dark' ? mix(c.dark, '#000000', 0.35) : c.dark, flex_gap: gap(56),
  }, [
    container({ flex_direction: 'row', flex_wrap: 'wrap', flex_gap: gap(40) }, [
      col(services.length ? 32 : 38, 100, [logoEl(56, footLogoClass(site.logo?.src), true), ...(site.footerText ? [text(site.footerText, footFg, 'left', 16)] : []),
        ...(site.social?.length ? [widget('social-icons', {
          social_icon_list: site.social.map((x) => ({ _id: uid(), social_icon: { value: `fab fa-${x.icon}`, library: 'fa-brands' }, link: { url: x.url, is_external: 'on', nofollow: '' } })),
          shape: 'circle', icon_color: 'custom', icon_primary_color: withAlpha('#ffffff', 0.08), icon_secondary_color: '#ffffff', icon_size: px(15), icon_padding: px(12, 'em'), icon_spacing: px(10), align: 'left',
        })] : [])]),
      col(services.length ? 16 : 25, 45, [footHead('Menu'), iconList(site.nav.map((n) => ({ text: n.label, icon: 'angle-right', url: n.url })), c.accent, footFg)]),
      ...(services.length ? [col(18, 45, [footHead('Services'), iconList(services.map((x) => ({ text: x, icon: 'angle-right' })), c.accent, footFg)])] : []),
      col(services.length ? 24 : 30, 45, [footHead('Contact'), iconList([
        ...(site.phone ? [{ text: site.phone, icon: 'phone', url: `tel:${site.phone.replace(/\s/g, '')}` }] : []),
        ...(site.email ? [{ text: site.email, icon: 'envelope', url: `mailto:${site.email}` }] : []),
        ...(site.address ? [{ text: site.address, icon: 'map-marker-alt' }] : []),
      ], c.accent, footFg)]),
    ]),
    container({ flex_direction: 'row', flex_wrap: 'wrap', flex_justify_content: 'space-between', flex_align_items: 'center', flex_gap: gap(12),
      border_border: 'solid', border_width: box(1, 0, 0, 0), border_color: withAlpha('#ffffff', 0.1), padding: box(24, 0, 0, 0) }, [
      text(`© ${new Date().getFullYear()} ${site.name}. All rights reserved.`, withAlpha('#ffffff', 0.6), 'left', 14),
      iconList(LEGAL_LINKS.map((l) => ({ text: l.label, url: l.url, icon: 'circle' })), 'transparent', withAlpha('#ffffff', 0.6), true),
    ]),
  ], false)

  // ---------- motion + small CSS (works in Free and Pro) ----------
  const libs = spec.motion === 'none' ? '' : `
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
${spec.motion === 'bold' ? '<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>' : ''}
<script>window.addEventListener('load',function(){${motionScript(spec.motion, true)}});</script>`
  const helper = widget('html', {
    html: `<style>
.bx-stagger > .e-con{transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s}
.bx-stagger > .e-con:hover{transform:translateY(-6px)}
.elementor-button{transition:transform .35s cubic-bezier(.22,1,.36,1),background-color .25s,color .25s!important}
.elementor-button:hover{transform:translateY(-2px)}
.elementor-button:focus-visible{outline:3px solid ${c.accent};outline-offset:3px}
.bx-hero-frame{overflow:hidden}
${b.surface === 'glass' ? `.bx-stagger > .e-con{backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5)}
.bx-sec{background-image:radial-gradient(55% 45% at 88% 0%,${withAlpha(c.primary, spec.theme === 'dark' ? 0.22 : 0.12)},transparent 70%),radial-gradient(45% 40% at 0% 100%,${withAlpha(c.accent, spec.theme === 'dark' ? 0.16 : 0.1)},transparent 70%)}` : ''}
.bx-logo-foot img{filter:brightness(0) invert(1)}
.bx-logo-plate img{background:#fff;padding:8px 14px;border-radius:12px}
.elementor-widget-image img{transition:transform 1.2s cubic-bezier(.22,1,.36,1)}
.elementor-widget-image:hover img{transform:scale(1.03)}
.bx-mq{overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.bx-mq-t{display:flex;align-items:center;gap:40px;width:max-content;animation:bxmq 36s linear infinite}
.bx-mq-i{font-weight:600;font-size:clamp(18px,2.2vw,27px);letter-spacing:-.02em;white-space:nowrap;color:var(--mq-fg)}
.bx-mq-d{width:8px;height:8px;border-radius:50%;background:var(--mq-a);flex:none}
@keyframes bxmq{to{transform:translateX(-50%)}}
html.lenis,html.lenis body{height:auto}.lenis.lenis-smooth{scroll-behavior:auto!important}
@media (prefers-reduced-motion:reduce){.bx-mq-t{animation:none}}
${spec.motion === 'bold' ? '' : '.bx-mq{-webkit-mask-image:none;mask-image:none}.bx-mq-t{width:auto;flex-wrap:wrap;justify-content:center;gap:14px 48px;animation:none}.bx-mq-t>.bx-mq-dup,.bx-mq-d{display:none}'}
</style>${libs}`,
  })

  const content: El[] = [
    ...(opts.includeHeaderFooter ? [header] : []),
    ...spec.page.sections.map(compile),
    ...(opts.includeHeaderFooter ? [footer] : []),
  ]
  // Helper styles/motion ride along inside the last section so the page has no extra empty block.
  const last = content[content.length - 1]
  if (last) last.elements.push(helper)

  return {
    version: '0.4',
    title: opts.title || `${spec.site.name} – ${spec.page.title} (Brixmint)`,
    type: 'page',
    page_settings: {
      hide_title: 'yes',
      template: opts.includeHeaderFooter ? 'elementor_canvas' : 'elementor_header_footer',
      background_background: 'classic',
      background_color: c.light,
    },
    content,
  }
}
