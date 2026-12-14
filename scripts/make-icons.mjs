// Renders the Brix mascot (src/components/Mascot.tsx) into the app icons, using only Node built-ins.
// Usage: node scripts/make-icons.mjs
// Writes: public/favicon.png, public/icon-192.png, public/icon-512.png, public/icon-maskable-512.png,
//         public/apple-touch-icon.png and public/brixmint.ico (16/32/48/256 px, PNG-in-ICO).
import { deflateSync } from 'node:zlib'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const out = path.join(root, 'public')

// ---- Sprite (read from the component so there is one source of truth) ----
const src = await readFile(path.join(root, 'src', 'components', 'Mascot.tsx'), 'utf8')
const match = src.match(/\/\* @sprite-start \*\/([\s\S]*?)\/\* @sprite-end \*\//)
if (!match) throw new Error('Sprite block not found in Mascot.tsx')
const sprite = JSON.parse(match[1])
const GRID = sprite.grid.length

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255]

// 16x16 RGBA cells: base grid + the idle face on top
const cells = Array.from({ length: GRID }, (_, y) => Array.from({ length: GRID }, (_, x) => {
  const ch = sprite.grid[y][x]
  return ch === '.' ? null : hex(sprite.palette[ch])
}))
for (const [x, y, c] of [...sprite.faces.idle.eyes, ...sprite.faces.idle.mouth]) cells[y][x] = hex(sprite.palette[c])

// ---- Raster helpers ----
const canvas = (size) => ({ size, px: new Uint8Array(size * size * 4) })

const blend = (img, x, y, [r, g, b, a], cover = 1) => {
  const alpha = (a / 255) * cover
  if (alpha <= 0) return
  const i = (y * img.size + x) * 4
  const da = img.px[i + 3] / 255
  const oa = alpha + da * (1 - alpha)
  const mix = (s, d) => Math.round((s * alpha + d * da * (1 - alpha)) / oa)
  img.px[i] = mix(r, img.px[i]); img.px[i + 1] = mix(g, img.px[i + 1]); img.px[i + 2] = mix(b, img.px[i + 2])
  img.px[i + 3] = Math.round(oa * 255)
}

// Rounded square with anti-aliased corners (4x4 supersampling)
const tile = (img, color, radius) => {
  const n = img.size
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let hits = 0
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
      const px = x + (sx + 0.5) / 4, py = y + (sy + 0.5) / 4
      const cx = Math.min(Math.max(px, radius), n - radius), cy = Math.min(Math.max(py, radius), n - radius)
      if ((px - cx) ** 2 + (py - cy) ** 2 <= radius * radius) hits++
    }
    blend(img, x, y, color, hits / 16)
  }
}

const drawSprite = (img, scale, ox, oy) => {
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const c = cells[y][x]
    if (!c) continue
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) blend(img, ox + x * scale + dx, oy + y * scale + dy, c)
  }
}

// ---- PNG encoder ----
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
const png = (img) => {
  const n = img.size
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4)
  ihdr[8] = 8; ihdr[9] = 6 // 8-bit RGBA
  const raw = Buffer.alloc(n * (n * 4 + 1))
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0 // filter: none
    Buffer.from(img.px.buffer, y * n * 4, n * 4).copy(raw, y * (n * 4 + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---- ICO container (PNG-compressed entries, supported since Windows Vista) ----
const ico = (images) => {
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4)
  let offset = 6 + 16 * images.length
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16)
    e[0] = size >= 256 ? 0 : size; e[1] = size >= 256 ? 0 : size
    e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6)
    e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12)
    offset += data.length
    return e
  })
  return Buffer.concat([head, ...entries, ...images.map((i) => i.data)])
}

// ---- Icon variants ----
const TILE = hex('#111214')

// Plain sprite, no background, scaled to fill the square (used for small sizes)
const bare = (size) => {
  const img = canvas(size)
  const scale = Math.floor(size / GRID)
  const off = Math.floor((size - GRID * scale) / 2)
  drawSprite(img, scale, off, off)
  return img
}
// Sprite on a dark tile. fullBleed = square background (maskable / apple touch icon)
const tiled = (size, spriteScale, fullBleed = false) => {
  const img = canvas(size)
  tile(img, TILE, fullBleed ? 0.0001 : size * 0.225)
  const off = Math.floor((size - GRID * spriteScale) / 2)
  drawSprite(img, spriteScale, off, off)
  return img
}

await mkdir(out, { recursive: true })
const files = {
  'favicon.png': png(bare(32)),
  'icon-192.png': png(tiled(192, 8)),
  'icon-512.png': png(tiled(512, 22)),
  'icon-maskable-512.png': png(tiled(512, 16, true)),
  'apple-touch-icon.png': png(tiled(180, 8, true)),
  'brixmint.ico': ico([16, 32, 48, 256].map((s) => ({ size: s, data: png(bare(s)) }))),
}
for (const [name, data] of Object.entries(files)) {
  await writeFile(path.join(out, name), data)
  console.log(`public/${name}  ${data.length} bytes`)
}
