// Inner pages: legal pages from a template (no AI needed) and simple About/Services/Contact pages built from the
// homepage content (demo mode and fallback when the free AI quota is used up).
import {
  type DesignSpec, type InnerPage, type NavLink, type Section, newId, pageSlug,
} from './spec.ts'

export type BusinessInfo = {
  name: string
  businessType?: string
  services?: string[]
  email?: string
  phone?: string
  address?: string
  location?: string
  website?: string
}

// ---------- jurisdiction ----------
type Jurisdiction = { law: string; regulator: string; place: string; consumer?: string }
const JURISDICTIONS: { re: RegExp; j: Jurisdiction }[] = [
  { re: /australia|\b(nsw|vic|qld|tas|act)\b|\bwa\b|sydney|melbourne|perth|brisbane|adelaide|hobart|canberra|darwin|gold coast/i,
    j: { law: 'the Privacy Act 1988 (Cth) and the Australian Privacy Principles', regulator: 'the Office of the Australian Information Commissioner (OAIC)', place: 'Australia', consumer: 'the Australian Consumer Law' } },
  { re: /new zealand|auckland|wellington|christchurch|\bnz\b/i,
    j: { law: 'the Privacy Act 2020', regulator: 'the Office of the Privacy Commissioner', place: 'New Zealand', consumer: 'the Consumer Guarantees Act 1993' } },
  { re: /united kingdom|\buk\b|england|scotland|wales|northern ireland|london|manchester|birmingham|leeds|glasgow/i,
    j: { law: 'the UK GDPR and the Data Protection Act 2018', regulator: "the Information Commissioner's Office (ICO)", place: 'England and Wales', consumer: 'the Consumer Rights Act 2015' } },
  { re: /india|mumbai|delhi|bengaluru|bangalore|ahmedabad|pune|chennai|hyderabad|kolkata|gujarat|surat|vadodara|rajkot|jaipur|noida|gurgaon|gurugram/i,
    j: { law: 'the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000', regulator: 'the Data Protection Board of India', place: 'India', consumer: 'the Consumer Protection Act, 2019' } },
  { re: /canada|toronto|vancouver|montreal|calgary|ottawa|edmonton/i,
    j: { law: 'the Personal Information Protection and Electronic Documents Act (PIPEDA) and applicable provincial laws', regulator: 'the Office of the Privacy Commissioner of Canada', place: 'Canada' } },
  { re: /california|los angeles|san francisco|san diego|san jose/i,
    j: { law: 'the California Consumer Privacy Act (CCPA), as amended by the CPRA', regulator: 'the California Privacy Protection Agency', place: 'the State of California, USA' } },
  { re: /\busa\b|united states|new york|texas|florida|chicago|seattle|boston|miami/i,
    j: { law: 'applicable U.S. federal and state privacy laws', regulator: 'the relevant state or federal authority', place: 'the United States' } },
  { re: /ireland|germany|france|spain|italy|netherlands|belgium|portugal|austria|sweden|denmark|finland|poland|greece|europe|\beu\b|dublin|berlin|paris|madrid|amsterdam|rome|vienna/i,
    j: { law: 'the General Data Protection Regulation (GDPR)', regulator: 'your local data protection authority', place: 'the country where we are based' } },
]
const jurisdiction = (where: string): Jurisdiction =>
  JURISDICTIONS.find((x) => x.re.test(where))?.j ?? { law: 'the privacy and data protection laws that apply to us', regulator: 'the data protection authority in your country', place: 'the country where we are based' }

const HEALTH = /dent|clinic|medical|health|physio|therap|doctor|chiro|pharma|hospital|psych|optom|podiat|nurs|aged care|disability|vet|massage|wellness|counsel/i

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

const contactLines = (b: BusinessInfo) => [
  b.name,
  b.address && `Address: ${b.address}`,
  b.email && `Email: ${b.email}`,
  b.phone && `Phone: ${b.phone}`,
].filter(Boolean).join('\n')

const hero = (title: string, subtitle: string, id: string = newId()): Section => ({ id, type: 'pagehero', title, subtitle })

export const privacyPage = (b: BusinessInfo): InnerPage => {
  const j = jurisdiction(`${b.location ?? ''} ${b.address ?? ''}`)
  const health = HEALTH.test(`${b.businessType ?? ''} ${(b.services ?? []).join(' ')}`)
  const site = b.website ? ` (${b.website.replace(/^https?:\/\//, '').replace(/\/$/, '')})` : ''
  const blocks = [
    { heading: 'About this policy', text: `${b.name} ("we", "us", "our") respects your privacy. This Privacy Policy explains how we collect, use, store and share personal information when you visit our website${site}, contact us or use our services.\n\nWe handle personal information in line with ${j.law}. By using our website or services, you agree to the practices described in this policy.` },
    { heading: 'Information we collect', text: `We only collect information that we need. This may include:\n- Contact details, such as your name, email address, phone number and postal address\n- The details of your enquiry, booking or order, and any messages you send us\n- Information you choose to share with us when you speak with our team\n- Technical information, such as your IP address, browser, device type and the pages you visit on our website\n\nMost of this information comes directly from you, for example when you fill in a form on our website, email us or call us.` },
    ...(health ? [{ heading: 'Health information', text: `Because we provide ${b.businessType ? b.businessType.toLowerCase() : 'health-related'} services, we may need to collect health information, such as your medical history, treatment notes and related details, so that we can provide safe and appropriate care.\n\nWe only collect health information with your consent or where the law allows it. We treat it as sensitive information, keep it confidential and protect it with extra care.` }] : []),
    { heading: 'How we use your information', text: `We use your personal information to:\n- Respond to your enquiries and provide our services\n- Manage bookings, orders, payments and your customer account\n- Send you information you asked for, and service updates\n- Improve our website, services and customer experience\n- Meet our legal, tax and record-keeping obligations\n\nWe will only send you marketing messages if you have agreed to receive them. You can unsubscribe at any time using the link in our emails or by contacting us.` },
    { heading: 'Cookies and analytics', text: `Our website uses cookies and similar technologies to make it work properly, remember your preferences and understand how visitors use it. We may use analytics tools (for example, Google Analytics) that collect information about your visit in a form that does not directly identify you.\n\nYou can block or delete cookies in your browser settings. Some parts of the website may not work as intended without them.` },
    { heading: 'Sharing your information', text: `We do not sell your personal information.\n\nWe may share it with trusted service providers who help us run our business, such as website hosting, email, booking, payment and IT providers. They may only use it to provide their services to us.\n\nWe may also share information when the law requires it, to protect our rights or the safety of others, or with your consent.` },
    { heading: 'Storage and overseas transfers', text: `Your information is stored securely, either on our own systems or with our service providers. Some providers may store data outside ${j.place}. When this happens, we take reasonable steps to make sure your information is protected to a standard similar to the one required by ${j.law}.` },
    { heading: 'How long we keep it', text: `We keep personal information only for as long as we need it for the purposes described in this policy, or as long as the law requires${health ? ' (health records often must be kept for a set number of years)' : ''}. After that, we securely delete or de-identify it.` },
    { heading: 'Keeping your information secure', text: 'We take reasonable technical and organisational steps to protect your personal information from misuse, loss, unauthorised access, change or disclosure. These include secure servers, access controls and staff training. No method of sending information over the internet is completely secure, so we cannot guarantee absolute security.' },
    { heading: 'Your rights and choices', text: `Depending on where you live, you may have the right to:\n- Ask for a copy of the personal information we hold about you\n- Ask us to correct information that is wrong or out of date\n- Ask us to delete your information, or to stop or limit how we use it\n- Withdraw your consent at any time\n- Make a complaint about how we handle your information\n\nTo make a request, contact us using the details below. We may need to confirm your identity first. If you are not happy with our response, you can contact ${j.regulator}.` },
    { heading: "Children's privacy", text: `Our website is not intended for children to use on their own. We do not knowingly collect personal information from children without the consent of a parent or guardian${health ? ', except where needed to provide care with that consent' : ''}.` },
    { heading: 'Changes to this policy', text: 'We may update this Privacy Policy from time to time. The latest version will always be on this page, with the date it was last updated.' },
    { heading: 'Contact us', text: `If you have any questions about this Privacy Policy or how we handle your personal information, please contact us:\n\n${contactLines(b)}` },
  ]
  return {
    id: newId('p'), slug: 'privacy-policy', kind: 'legal', title: 'Privacy Policy',
    seo: { title: `Privacy Policy | ${b.name}`.slice(0, 70), description: `How ${b.name} collects, uses and protects your personal information.`.slice(0, 170) },
    sections: [
      hero('Privacy Policy', `How ${b.name} collects, uses and protects your personal information.`, 'privacy-header'),
      { id: 'privacy-text', type: 'richtext', updated: `Last updated: ${today()}`, toc: true, blocks },
    ],
  }
}

export const termsPage = (b: BusinessInfo): InnerPage => {
  const j = jurisdiction(`${b.location ?? ''} ${b.address ?? ''}`)
  const health = HEALTH.test(`${b.businessType ?? ''} ${(b.services ?? []).join(' ')}`)
  const blocks = [
    { heading: 'Agreement to these terms', text: `These Terms and Conditions apply to your use of the ${b.name} website and to the services we provide. By using our website or booking our services, you agree to these terms. If you do not agree, please do not use our website.` },
    { heading: 'Our services', text: `${b.name}${b.businessType ? ` provides ${b.businessType.toLowerCase()} services` : ' provides the services described on this website'}${b.services?.length ? `, including ${b.services.slice(0, 5).join(', ').toLowerCase()}` : ''}. Information about our services, availability and prices may change without notice. A booking or quote is confirmed only when we confirm it to you.` },
    { heading: 'Bookings, quotes and payments', text: `- Quotes are valid for the period stated on the quote, or 30 days if no period is stated\n- Prices are in local currency and include taxes where required, unless stated otherwise\n- Payment is due on the terms shown on your quote, booking confirmation or invoice\n- If you need to cancel or change a booking, please tell us as early as possible. Cancellation fees may apply where stated at the time of booking` },
    { heading: 'Using this website', text: 'You agree to use this website only for lawful purposes. You must not:\n- Use it in a way that could damage, disable or overload it\n- Try to gain unauthorised access to the website, its server or any connected system\n- Send spam, harmful code or misleading information through our forms\n- Copy or misuse the content of the website' },
    { heading: 'Intellectual property', text: `All content on this website, including text, images, logos and design, belongs to ${b.name} or is used with permission. You may view and print it for personal use. You may not copy, reproduce or use it for commercial purposes without our written permission.` },
    { heading: 'Information on this website', text: `We work to keep the information on this website accurate and up to date, but it is general information only${health ? ' and is not medical advice. Always speak with a qualified professional about your own situation' : ' and is not professional advice for your specific situation'}. We do not guarantee that the website will always be available or free from errors.` },
    { heading: 'Links to other websites', text: 'Our website may link to other websites. We do not control them and are not responsible for their content, products or privacy practices.' },
    { heading: 'Limitation of liability', text: `To the extent permitted by law, ${b.name} is not liable for any indirect or consequential loss arising from your use of this website or our services. Nothing in these terms excludes, restricts or changes any rights you have under ${j.consumer ?? 'consumer protection laws'} that cannot be excluded.` },
    { heading: 'Privacy', text: 'Your use of this website is also governed by our Privacy Policy, which explains how we collect and use your personal information. You can read it at /privacy-policy/.' },
    { heading: 'Changes to these terms', text: 'We may update these terms from time to time. The latest version will always be on this page. By continuing to use the website after a change, you accept the updated terms.' },
    { heading: 'Governing law', text: `These terms are governed by the laws of ${j.place}. Any dispute will be handled by the courts of ${j.place}.` },
    { heading: 'Contact us', text: `If you have any questions about these terms, please contact us:\n\n${contactLines(b)}` },
  ]
  return {
    id: newId('p'), slug: 'terms-and-conditions', kind: 'legal', title: 'Terms & Conditions',
    seo: { title: `Terms & Conditions | ${b.name}`.slice(0, 70), description: `The terms that apply when you use the ${b.name} website and services.`.slice(0, 170) },
    sections: [
      hero('Terms & Conditions', `The terms that apply when you use the ${b.name} website and services.`, 'terms-header'),
      { id: 'terms-text', type: 'richtext', updated: `Last updated: ${today()}`, toc: true, blocks },
    ],
  }
}

// ---------- pages from the homepage content (demo / fallback) ----------
const copy = <T extends Section>(s: T | undefined): T[] => (s ? [{ ...structuredClone(s), id: newId() }] : [])
const find = <K extends Section['type']>(spec: DesignSpec, type: K) => spec.page.sections.find((s) => s.type === type) as Extract<Section, { type: K }> | undefined

export const STANDARD_PAGES = ['About', 'Services', 'Contact'] as const

export const basicPage = (spec: DesignSpec, title: string): InnerPage => {
  const slug = pageSlug(title)
  const site = spec.site
  const cta = copy(find(spec, 'cta'))
  const faq = copy(find(spec, 'faq'))
  let sections: Section[]
  if (/about/i.test(title)) {
    const about = find(spec, 'about')
    sections = [hero(title, about?.text.split(/(?<=\.)\s/)[0] ?? `Get to know ${site.name}.`),
      ...copy(about), ...copy(find(spec, 'stats')), ...copy(find(spec, 'checklist')), ...copy(find(spec, 'testimonials')), ...cta]
  } else if (/contact/i.test(title)) {
    const c = find(spec, 'contact')
    sections = [hero(title, c?.text ?? `We would love to hear from you. Send us a message and the ${site.name} team will get back to you.`),
      { id: newId(), type: 'contact', title: c?.title ?? 'Send us a message', text: c?.text, phone: c?.phone ?? site.phone, email: c?.email ?? site.email,
        address: c?.address ?? site.address, hours: c?.hours, button: { label: 'Send message', url: '#' }, form: true },
      ...faq]
  } else {
    const services = find(spec, 'services')
    sections = [hero(title, services?.subtitle ?? `What ${site.name} can do for you.`),
      ...copy(services), ...copy(find(spec, 'steps')), ...copy(find(spec, 'pricing')), ...faq, ...cta]
  }
  return {
    id: newId('p'), slug, kind: 'page', title,
    seo: { title: `${title} | ${site.name}`.slice(0, 70), description: (spec.page.seo.description || `${title} – ${site.name}`).slice(0, 170) },
    sections,
  }
}

// Menu: inner pages first (About, Services, Contact …), then homepage anchors that are not covered, max 6 links.
export const navWithPages = (spec: DesignSpec): NavLink[] => {
  const pages = spec.pages.filter((x) => x.kind === 'page')
  if (!pages.length) return spec.site.nav
  const links: NavLink[] = pages.map((x) => ({ label: x.title, url: `/${x.slug}/` }))
  const taken = new Set(links.map((l) => l.label.toLowerCase().replace(/\s+us$/, '')))
  for (const n of spec.site.nav) {
    const key = n.label.toLowerCase().replace(/\s+us$/, '')
    if (taken.has(key) || [...taken].some((t) => key.includes(t) || t.includes(key))) continue
    links.push({ label: n.label, url: n.url.startsWith('#') ? `/${n.url}` : n.url })
    taken.add(key)
  }
  // Contact always stays, as the last link.
  const contact = links.findIndex((l) => /contact/i.test(l.label))
  const last = contact >= 0 ? links.splice(contact, 1) : []
  return [...links.slice(0, 6 - last.length), ...last]
}
