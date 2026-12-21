// Draws the stained glass behind the shelves of the Inventory (src/mosaicGlass.ts) from the photograph of the window
// "Abundance" of 1911 (img/glass/abundance.jpg): img/glass/mosaic.webp, and img/glass/glow.webp, the light that it
// throws on the stone. Run `npm run mosaic` after a change here.
import sharp from 'sharp'

/** Metres of the furniture; the same numbers are in src/mosaicGlass.ts. */
const GLASS = { left: -0.6, right: 0.6, bottom: 0.03, top: 2 }
const GLOW = { left: -0.72, right: 0.72, bottom: 0, top: 2.2 }
const GLASS_SCALE = 600
const GLOW_SCALE = 100
/** Drawn larger and made smaller, for smooth leads. */
const FINER = 2
/** How far the glass goes on behind the stone. */
const HIDDEN = 0.04
/** It is the back wall of the furniture, not a window: darker than the stone. The colours are a little stronger than in the photograph, or they look grey in the shade. */
const WALL_LIGHT = 0.66
const VIVID = 1.28
const WARM = [1.06, 1, 0.9]
/** The amber border: its width, the length of its pieces, and half the width of a lead. */
const BORDER = 0.024
const BORDER_PIECE = 0.085
const LEAD = 0.0024

const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return mix(mix(lattice(i, j), lattice(i + 1, j), u), mix(lattice(i, j + 1), lattice(i + 1, j + 1), u), v)
}

/**
 * The niches: what one sees of the glass in each (left, bottom, right, top, in metres), the sides with an amber border,
 * and the part of the photograph: its left and right edge and its top, in pixels. The scale is the same both ways.
 */
const PANES = [
  { open: [-0.162, 1.568, 0.164, 1.957], border: 'left right bottom', from: [296.5, 359, 58.5], isHead: true },
  { open: [-0.543, 1.131, -0.286, 1.433], border: 'bottom', from: [210.5, 258, 163] },
  { open: [0.286, 1.131, 0.543, 1.433], border: 'bottom', from: [399, 446.5, 163] },
  { open: [-0.543, 0.102, -0.286, 1.067], border: 'bottom', from: [78, 147, 52] },
  { open: [0.286, 0.102, 0.543, 1.067], border: 'bottom', from: [506, 575, 52] },
  { open: [-0.17, 0.582, 0.171, 1.453], border: '', from: [291, 366, 146] },
  { open: [-0.17, 0.102, 0.171, 0.443], border: 'bottom', from: [291, 366, 344] },
]

// The photograph is small, so it is enlarged and its soft edges are drawn together again: every pixel near an edge
// takes the side it belongs to (a shock filter).
const LARGER = 6
const small = await sharp('img/glass/abundance.jpg').metadata()
const [photoWide, photoHigh] = [small.width * LARGER, small.height * LARGER]
const enlarged = await sharp('img/glass/abundance.jpg').resize(photoWide, photoHigh, { kernel: 'cubic' }).blur(1.6).removeAlpha().raw().toBuffer()
let photo = Float32Array.from(enlarged)
const SHARPER = 6
/** Only the parts that are seen, with something to spare, in enlarged pixels: left, top, right, bottom. */
const parts = [...PANES.map(({ open: [left, bottom, right, top], from: [a, b, y] }) => [a - 12, y - 14, b + 12, y + ((top - bottom) * (b - a)) / (right - left) + 26]), [250, 55, 296, 90]]
  .map((part) => part.map((value, i) => Math.min(Math.max(Math.round(value * LARGER), 3), (i % 2 ? photoHigh : photoWide) - 3)))
for (let round = 0; round < SHARPER; round += 1) {
  // Which side of an edge a pixel is on is judged by a softened copy, or the grain of the photograph would grow.
  const bytes = Buffer.from(Uint8ClampedArray.from(photo))
  const judge = await sharp(bytes, { raw: { width: photoWide, height: photoHigh, channels: 3 } }).greyscale().blur(3.6).raw().toBuffer({ resolveWithObject: true })
  const step = judge.info.channels
  const next = photo.slice()
  const row = photoWide * 3
  for (const [left, top, right, bottom] of parts) for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const at = y * photoWide + x
      const g = (index) => judge.data[index * step]
      const bend = g(at - 3) + g(at + 3) + g(at - 3 * photoWide) + g(at + 3 * photoWide) - 4 * g(at)
      if (Math.abs(bend) < 3) continue
      const side = clamp((Math.abs(bend) - 3) / 10) * 0.45
      for (let i = at * 3; i < at * 3 + 3; i += 1) {
        const here = photo[i]
        const [w, e, n, s] = [photo[i - 3], photo[i + 3], photo[i - row], photo[i + row]]
        const goal = bend > 0 ? Math.min(w, e, n, s, here) : Math.max(w, e, n, s, here)
        next[i] = here + (goal - here) * side
      }
    }
  }
  photo = next
}
// The steps of the sharpened edges are smoothed again.
photo = await sharp(Buffer.from(Uint8ClampedArray.from(photo)), { raw: { width: photoWide, height: photoHigh, channels: 3 } }).blur(1.8).raw().toBuffer()
/** The colour of the photograph at a place in its own pixels, 0 to 1, as light. */
function look(x, y) {
  const px = Math.min(Math.max(x * LARGER, 0), photoWide - 2), py = Math.min(Math.max(y * LARGER, 0), photoHigh - 2)
  const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j
  const at = (j * photoWide + i) * 3
  const color = [0, 1, 2].map((k) => (mix(mix(photo[at + k], photo[at + 3 + k], u), mix(photo[at + photoWide * 3 + k], photo[at + photoWide * 3 + 3 + k], u), v) / 255) ** 2.2)
  // The leads are pale and brown in the photograph; here they are dark.
  const lead = mix(0.3, 1, smooth(0.02, 0.2, Math.max(...color)))
  return color.map((value) => value * lead)
}

/** In the photograph a scroll lies right over the hair: here the top of the hair and the sky over it are made up from what is near. */
const HAIR = { x: 329.3, y: 67, rx: 13.5, ry: 4.6 }
function lookAtHead(x, y) {
  if (y >= HAIR.y) return look(x, y)
  const far = Math.hypot((x - HAIR.x) / HAIR.rx, (y - HAIR.y) / HAIR.ry)
  const away = (far - 1) * HAIR.ry
  const hair = look(x, 2 * HAIR.y - y)
  const sky = look(259 + ((x - 296) * 29) / 64, 2 * HAIR.y + 3 - y)
  const line = smooth(0.35, 0.6, Math.abs(away))
  return [0, 1, 2].map((i) => mix(0.012, away < 0 ? hair[i] : sky[i], line))
}

const AMBER = [[1, 0.62, 0.16], [0.95, 0.5, 0.1], [1, 0.72, 0.3], [0.9, 0.55, 0.16]]
/** The border at `along` its length and `deep` metres from its outer edge. */
function borderAt(along, deep, key) {
  const place = along / BORDER_PIECE + key * 0.37
  const number = Math.floor(place)
  const near = Math.min(Math.min(place - number, 1 - place + number) * BORDER_PIECE, BORDER - deep)
  const color = AMBER[Math.floor(lattice(number, key) * AMBER.length)]
  const cloud = 0.6 + 0.35 * noise(along * 60, deep * 160 + key * 7) + 0.2 * noise(along * 200, deep * 300)
  const glass = smooth(LEAD - 0.0004, LEAD + 0.0004, near) * mix(0.6, 1, smooth(LEAD, LEAD + 0.006, near))
  return color.map((value) => mix(0.012, value * cloud * 1.25, glass))
}

/** The light on the back of a niche: a soft glow in its middle, and the shadow of the shelves round it, deepest under the upper one. */
function lightInNiche({ open: [left, bottom, right, top] }, x, y) {
  const middle = (left + right) / 2
  const half = (right - left) / 2
  // The upper niche is pointed; the others are straight.
  const roof = bottom > 1.5 ? top - half + Math.sqrt(Math.max(half * half - (x - middle) ** 2, 0)) : top
  const shadow = (far, depth, reach) => 1 - depth * Math.exp(-Math.max(far, 0) / reach)
  const sides = shadow(x - left, 0.78, 0.04) * shadow(right - x, 0.68, 0.035)
  const glow = Math.exp(-(((x - middle) / (half * 1.25)) ** 2) - ((y - (bottom + top) / 2) / ((top - bottom) * 0.55)) ** 2)
  return sides * shadow(roof - y, 0.9, 0.075) * shadow(y - bottom, 0.55, 0.04) * (0.42 + 1.15 * glow)
}

const width = Math.round((GLASS.right - GLASS.left) * GLASS_SCALE)
const height = Math.round((GLASS.top - GLASS.bottom) * GLASS_SCALE)
const wide = width * FINER
const high = height * FINER
const pixels = Buffer.alloc(wide * high * 3)
PANES.forEach((pane, key) => {
  const [left, bottom, right, top] = pane.open
  const sides = pane.border.split(' ')
  const inner = [left + (sides.includes('left') ? BORDER : 0), right - (sides.includes('right') ? BORDER : 0)]
  const [photoLeft, photoRight, photoTop] = pane.from
  const scale = (photoRight - photoLeft) / (inner[1] - inner[0])
  const columnOf = (x) => Math.round((x - GLASS.left) * GLASS_SCALE * FINER)
  const rowOf = (y) => Math.round((GLASS.top - y) * GLASS_SCALE * FINER)
  for (let row = Math.max(rowOf(top + HIDDEN), 0); row < Math.min(rowOf(bottom - HIDDEN), high); row += 1) {
    const y = GLASS.top - (row + 0.5) / (GLASS_SCALE * FINER)
    for (let column = columnOf(left - HIDDEN); column < columnOf(right + HIDDEN); column += 1) {
      const x = GLASS.left + (column + 0.5) / (GLASS_SCALE * FINER)
      const depths = { left: x - left, right: right - x, bottom: y - bottom }
      const side = sides.filter((name) => name && depths[name] < BORDER).sort((a, b) => depths[a] - depths[b])[0]
      const color = side
        ? borderAt(side === 'bottom' ? x : y, Math.max(depths[side], 0), key * 3 + side.length)
        : (pane.isHead ? lookAtHead : look)(photoLeft + (x - inner[0]) * scale, photoTop + (top - y) * scale)
      // The unevenness of hand-made glass, finer than the photograph shows.
      const light = (0.88 + 0.16 * noise(x * 45, y * 190) + 0.1 * noise(x * 170, y * 260)) * lightInNiche(pane, x, y) * WALL_LIGHT
      const grey = (color[0] + color[1] + color[2]) / 3
      for (let i = 0; i < 3; i += 1) pixels[(row * wide + column) * 3 + i] = 255 * clamp(mix(grey, color[i], VIVID) * WARM[i] * light) ** (1 / 2.2)
    }
  }
})
const drawn = await sharp(pixels, { raw: { width: wide, height: high, channels: 3 } }).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer()
// The glass shines a little over its leads.
const halo = await sharp(drawn).blur(5).linear(0.08, 0).png().toBuffer()
const glass = await sharp(drawn).composite([{ input: halo, blend: 'screen' }]).png().toBuffer()
await sharp(glass).webp({ quality: 88, effort: 6 }).toFile('img/glass/mosaic.webp')

// The light on the stone: the colours of the openings, spread; 0.5 leaves the stone as it is.
const soft = await sharp(glass).blur(16).removeAlpha().raw().toBuffer()
const across = Math.round((GLOW.right - GLOW.left) * GLOW_SCALE)
const up = Math.round((GLOW.top - GLOW.bottom) * GLOW_SCALE)
const glow = Buffer.alloc(across * up * 3)
const STEP = 0.024
const lamps = PANES.flatMap(({ open: [left, bottom, right, top] }) => {
  const list = []
  for (let x = left + STEP / 2; x < right; x += STEP) {
    for (let y = bottom + STEP / 2; y < top; y += STEP) {
      const at = (Math.floor((GLASS.top - y) * GLASS_SCALE) * width + Math.floor((x - GLASS.left) * GLASS_SCALE)) * 3
      list.push([x, y, ...[0, 1, 2].map((i) => (soft[at + i] / 255) ** 2.2)])
    }
  }
  return list
})
for (let row = 0; row < up; row += 1) {
  for (let column = 0; column < across; column += 1) {
    const x = GLOW.left + (column + 0.5) / GLOW_SCALE
    const y = GLOW.top - (row + 0.5) / GLOW_SCALE
    const sum = [0, 0, 0]
    let strength = 0
    for (const [lx, ly, ...color] of lamps) {
      const far = (lx - x) ** 2 + (ly - y) ** 2
      if (far > 0.05) continue
      const near = 0.75 * Math.exp(-far / 0.0011) / 6 + 0.25 * Math.exp(-far / 0.009) / 49
      strength += near
      for (let i = 0; i < 3; i += 1) sum[i] += color[i] * near
    }
    const most = Math.max(...sum, 1e-9)
    const level = 0.5 * clamp(strength * 1.5) * smooth(0, 0.06, Math.min(x - GLOW.left, GLOW.right - x))
    for (let i = 0; i < 3; i += 1) {
      const tint = mix(0.6, 1.22, (sum[i] / most) ** 0.6)
      glow[(row * across + column) * 3 + i] = Math.round(127.5 * mix(1, tint, level))
    }
  }
}
await sharp(glow, { raw: { width: across, height: up, channels: 3 } }).webp({ quality: 95 }).toFile('img/glass/glow.webp')
