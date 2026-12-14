// Built-in demo so the app can be tried without an AI key.
// Fictional business; images are filled from the project's uploaded images when present.
import { type DesignSpec, type Direction, type ImageRef, normalizeDirection, normalizeSpec } from './spec.ts'

export type Brief = {
  summary: string
  businessType: string
  audience: string
  tone: string
  services: string[]
  uniquePoints: string[]
  facts: { label: string; value: string }[]
  missing: string[]
  brandPersonality?: string
  goals?: string[]
  keywords?: string[]
  pages?: string[]
}

export const demoBrief = (): Brief => ({
  summary:
    'Happy Tails Retreat is a family-run dog boarding and daycare business offering cosy indoor rooms, supervised group play and pick-up/drop-off for busy owners.',
  businessType: 'Dog boarding & daycare',
  audience: 'Busy pet owners and families going on holiday who want a safe, caring place for their dog.',
  tone: 'Warm, playful, trustworthy',
  services: ['Overnight boarding', 'Doggy daycare', 'Pet taxi', 'Grooming & bath'],
  uniquePoints: ['24/7 supervision', 'Family-run since 2012', 'Heated sleeping rooms', 'Daily photo updates'],
  facts: [
    { label: 'Phone', value: '0400 000 000' },
    { label: 'Location', value: 'Sample Town, NSW' },
  ],
  missing: ['Real prices', 'Customer reviews', 'Opening hours'],
})

export const demoContent = (images: ImageRef[] = [], logo?: ImageRef): DesignSpec => {
  const pick = (i: number): ImageRef | undefined => images.length ? images[i % images.length] : undefined
  return normalizeSpec({
    site: {
      name: 'Happy Tails Retreat',
      logo,
      nav: [
        { label: 'Home', url: '#' }, { label: 'Services', url: '#services' }, { label: 'Prices', url: '#prices' },
        { label: 'FAQ', url: '#faq' }, { label: 'Contact', url: '#contact' },
      ],
      phone: '0400 000 000',
      email: 'hello@example.com',
      address: 'Sample Town, NSW',
      cta: { label: 'Book now', url: '#contact' },
      footerText: 'Family-run dog boarding and daycare where every guest is treated like family.',
    },
    page: {
      title: 'Home',
      seo: {
        title: 'Dog Boarding & Daycare | Happy Tails Retreat',
        description: 'Safe, cosy dog boarding and daycare with 24/7 supervision, daily play and pet taxi. Book your dog\'s holiday today.',
      },
      sections: [
        {
          type: 'hero', imageQuery: 'happy dog running on grass', eyebrow: 'Dog boarding · Sample Town', title: 'A holiday your dog will love too',
          highlight: 'love', subtitle: 'Cosy rooms, daily play and a caring team that treats every guest like family.',
          primary: { label: 'Book a stay', url: '#contact' }, secondary: { label: 'See prices', url: '#prices' },
          image: pick(0), badges: ['24/7 supervision', 'Family-run', 'Heated rooms'],
        },
        { type: 'marquee', items: ['Cosy sleeping rooms', 'Daily group play', 'Pet taxi', 'Grooming', 'Photo updates'] },
        {
          type: 'about', imageQuery: 'dog with caring carer indoors', eyebrow: 'About us', title: 'Where tails never stop wagging',
          text: 'We are a small family team who have cared for dogs since 2012. Every guest gets a warm bed, lots of play and plenty of cuddles, so you can relax while you are away.',
          bullets: ['Small groups matched by size and energy', 'Indoor and outdoor play areas', 'Medication given on request'],
          image: pick(1), button: { label: 'Meet the team', url: '#' },
        },
        {
          type: 'services', eyebrow: 'What we offer', title: 'Everything your dog needs',
          subtitle: 'Simple, caring services for every kind of pup.',
          items: [
            { icon: 'bed', title: 'Overnight boarding', text: 'Heated private rooms with soft bedding and calm music at night.' },
            { icon: 'paw', title: 'Doggy daycare', text: 'Supervised play in small groups while you work.' },
            { icon: 'car', title: 'Pet taxi', text: 'We pick up and drop off your dog at home.' },
            { icon: 'shower', title: 'Bath & groom', text: 'Go home fresh and fluffy after every stay.' },
          ],
        },
        {
          type: 'stats',
          items: [{ value: '12+', label: 'Years caring' }, { value: '3,000+', label: 'Happy guests' }, { value: '24/7', label: 'Supervision' }],
        },
        {
          id: 'prices', type: 'pricing', eyebrow: 'Prices', title: 'Simple, honest prices', subtitle: 'Sample prices for the demo.',
          plans: [
            { name: 'Daycare', price: '$45', period: '/ day', features: ['Group play', 'Lunch & snacks', 'Photo update'], button: { label: 'Book daycare', url: '#' } },
            { name: 'Boarding', price: '$65', period: '/ night', features: ['Private heated room', 'Two walks a day', 'Daily photos', 'Medication if needed'], highlighted: true, button: { label: 'Book a stay', url: '#' } },
            { name: 'Pet taxi', price: '$25', period: '/ trip', features: ['Home pick-up', 'Safe crate travel', 'Same-day drop-off'], button: { label: 'Book a ride', url: '#' } },
          ],
        },
        {
          type: 'checklist', eyebrow: 'Before your stay', title: 'Stay requirements',
          items: [
            { icon: 'syringe', title: 'Vaccinated', text: 'C5 vaccination up to date.' },
            { icon: 'shield-alt', title: 'Flea & tick free', text: 'Treated within the last month.' },
            { icon: 'smile', title: 'Friendly', text: 'Social with other dogs and people.' },
            { icon: 'utensils', title: 'Own food', text: 'Bring their usual food to avoid tummy upsets.' },
          ],
        },
        {
          type: 'testimonials', title: 'Loved by dogs and their humans',
          items: [
            { quote: 'Our puppy came home tired and happy. The daily photos made our trip so relaxing.', name: 'Sample review', role: 'Demo text', rating: 5 },
            { quote: 'The team is so caring. Our old boy gets his medication on time, every time.', name: 'Sample review', role: 'Demo text', rating: 5 },
            { quote: 'Pet taxi is a life saver. Easy booking and always on time.', name: 'Sample review', role: 'Demo text', rating: 5 },
          ],
        },
        { type: 'gallery', title: 'Our happy guests', images: images.slice(0, 8) },
        {
          id: 'faq', type: 'faq', title: 'Questions owners ask',
          items: [
            { q: 'Can I visit before booking?', a: 'Yes. Book a free tour and meet the team before your dog\'s first stay.' },
            { q: 'What should I pack?', a: 'Your dog\'s food, any medication and a favourite toy or blanket.' },
            { q: 'Do you take puppies?', a: 'Yes, from 16 weeks old once all vaccinations are done.' },
          ],
        },
        { type: 'cta', imageQuery: 'dog sleeping cosy bed', title: 'Ready to book your dog\'s holiday?', text: 'Spots fill fast in school holidays. Book early to secure a room.', primary: { label: 'Book now', url: '#contact' }, secondary: { label: 'Call us', url: 'tel:0400000000' } },
        { id: 'contact', type: 'contact', title: 'Come and say hello', text: 'Call, email or visit us. We would love to meet your dog.', phone: '0400 000 000', email: 'hello@example.com', address: 'Sample Town, NSW', hours: 'Mon–Sun, 7am–6pm', button: { label: 'Book a tour', url: '#' } },
      ],
    },
    motion: 'subtle',
  })
}

export const demoDirections = (): Direction[] => [
  normalizeDirection({
    name: 'Editorial Warmth',
    concept: 'Calm, high-end and editorial. Elegant serif headlines, a cinematic photo hero and soft cream surfaces for a boutique feel.',
    brand: {
      colors: { primary: '#2f5d50', secondary: '#c9a66b', accent: '#e8b86d', dark: '#14201c', light: '#f7f3ec', text: '#2c3330' },
      fonts: { heading: 'Fraunces', body: 'Manrope' }, radius: 18, buttonShape: 'pill', shadow: 'soft', headingCase: 'normal',
    },
    theme: 'light', heroVariant: 'immersive', motion: 'bold',
  }),
  normalizeDirection({
    name: 'Night Mode Bold',
    concept: 'Dark, confident and modern. Geometric type, glowing coral accents and a split hero with floating info cards.',
    brand: {
      colors: { primary: '#ff6b4a', secondary: '#7c5cff', accent: '#ffc857', dark: '#0e0f13', light: '#f6f6f8', text: '#23252b' },
      fonts: { heading: 'Space Grotesk', body: 'Inter' }, radius: 16, buttonShape: 'rounded', shadow: 'soft', headingCase: 'normal',
    },
    theme: 'dark', heroVariant: 'split', motion: 'bold',
  }),
]
