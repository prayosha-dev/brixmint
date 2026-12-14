// Logo clean-up in the browser (no server image library needed):
// removes a plain background (white, or any flat colour touching the edges), trims empty space,
// and returns a transparent PNG. Returns null when the logo has no flat background to remove.

const dist = (d: Uint8ClampedArray, i: number, c: [number, number, number]) =>
  Math.hypot(d[i]! - c[0], d[i + 1]! - c[1], d[i + 2]! - c[2])

export const cleanLogo = async (url: string): Promise<Blob | null> => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h)
  const d = data.data

  // Background colour = the colour shared by the corners. If corners differ a lot, it is not a flat background.
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4]
  const alreadyTransparent = corners.every((i) => d[i + 3]! < 20)
  let changed = false
  if (!alreadyTransparent) {
    const bg: [number, number, number] = [0, 1, 2].map((k) => Math.round(corners.reduce((a, i) => a + d[i + k]!, 0) / 4)) as [number, number, number]
    if (corners.some((i) => dist(d, i, bg) > 40)) return null
    const tol = 42
    const soft = 38
    // Flood fill from every edge pixel that matches the background, so white INSIDE the logo stays.
    const seen = new Uint8Array(w * h)
    const stack: number[] = []
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
    while (stack.length) {
      const p = stack.pop()!
      if (seen[p]) continue
      seen[p] = 1
      const i = p * 4
      const dd = dist(d, i, bg)
      if (dd > tol + soft) continue
      // Smooth edge: pixels close to the background become partly transparent.
      d[i + 3] = dd <= tol ? 0 : Math.min(d[i + 3]!, Math.round(255 * ((dd - tol) / soft)))
      changed = true
      if (dd > tol) continue
      const x = p % w
      const y = (p - x) / w
      if (x > 0) stack.push(p - 1)
      if (x < w - 1) stack.push(p + 1)
      if (y > 0) stack.push(p - w)
      if (y < h - 1) stack.push(p + w)
    }
    if (!changed) return null
  }

  // Trim empty space around the logo.
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3]! > 12) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 < 0) return null
  ctx.putImageData(data, 0, 0)
  const pad = 2
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad)
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad)
  if (!changed && x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1) return null
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return new Promise((resolve) => out.toBlob((b) => resolve(b), 'image/png'))
}
