// Draws the stained glass behind the shelves of the Inventory (src/mosaicGlass.ts): img/glass/mosaic.webp, and
// img/glass/glow.webp, the light that it throws on the stone. Run `npm run mosaic` after a change here.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

/** Metres of the furniture; the same numbers are in src/mosaicGlass.ts. */
const GLASS = { left: -0.6, right: 0.6, bottom: 0.03, top: 2 }
const GLOW = { left: -0.72, right: 0.72, bottom: 0, top: 2.2 }
const GLASS_SCALE = 600
const GLOW_SCALE = 100
/** Drawn larger and made smaller, for smooth leads. */
const FINER = 2
/** Half the width of a lead. */
const LEAD = 0.0026

/** How far the glass goes on behind the stone. */
const HIDDEN = 0.06

/** It is the back wall of the furniture, not a window: darker than the stone, the pieces of a pane near to each other in colour. */
const CALM = 0.5
const GREY = 0.12
const WALL_LIGHT = 0.5

let seed = 1
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const between = (min, max) => min + random() * (max - min)
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)

const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return mix(mix(lattice(i, j), lattice(i + 1, j), u), mix(lattice(i, j + 1), lattice(i + 1, j + 1), u), v)
}

const FIRE = ['#fff0a0', '#ffd640', '#ffb41c', '#ff9014', '#f5640f', '#dd360d', '#ad170d']
const LEAF = ['#d6f28c', '#93d84f', '#45bd4c', '#12a052', '#088760', '#0b8f8c']
const SEA = ['#d0e65c', '#7fcb45', '#27ad55', '#0fa57f', '#16a9bd', '#1f8fd8', '#2361c4']

/** The panes: their part of the glass, the opening in the stone, size of a piece (m²), colours from top to bottom, the round pieces. */
const PANES = [
  { box: [-0.3, 1.534, 0.3, 2.1], open: [-0.155, 1.6, 0.155, 1.965], piece: 0.0065, ramp: FIRE, from: 0.1, to: 0.6, rounds: [], seed: 31 },
  { box: [-0.7, 1.09, -0.235, 1.534], open: [-0.533, 1.14, -0.277, 1.425], piece: 0.0050, ramp: LEAF, from: 0.2, to: 0.75, rounds: [], seed: 12 },
  { box: [0.235, 1.09, 0.7, 1.534], open: [0.277, 1.14, 0.533, 1.425], piece: 0.0050, ramp: LEAF, from: 0.2, to: 0.75, rounds: [], seed: 23 },
  { box: [-0.7, 0, -0.235, 1.09], open: [-0.533, 0.105, -0.277, 1.085], piece: 0.0055, ramp: FIRE, from: 0.2, to: 0.85, rounds: [[-0.4, 0.75, 0.06]], seed: 44 },
  { box: [0.235, 0, 0.7, 1.09], open: [0.277, 0.105, 0.533, 1.085], piece: 0.0055, ramp: FIRE, from: 0.2, to: 0.85, rounds: [[0.45, 0.62, 0.06]], seed: 55 },
  { box: [-0.235, 0.49, 0.235, 1.534], open: [-0.168, 0.585, 0.168, 1.455], piece: 0.0061, ramp: SEA, from: 0.05, to: 0.85, rounds: [[-0.075, 1.2, 0.06]], seed: 66 },
  { box: [-0.235, 0, 0.235, 0.49], open: [-0.168, 0.105, 0.168, 0.46], piece: 0.0055, ramp: SEA, from: 0.35, to: 0.95, rounds: [], seed: 77 },
]

/** The distance from a cut, below 0 on one of its sides. A cut is a line, a wide arc or a circle. */
const off = (cut, x, y) => (cut.r ? Math.hypot(x - cut.x, y - cut.y) - cut.r : (x - cut.x) * cut.nx + (y - cut.y) * cut.ny)

/** The pane is cut in two again and again, each time across its longer side, as a glazier would, until the pieces are small. */
function cutPane(pane) {
  seed = pane.seed * 7919
  const [left, bottom, right, top] = pane.box
  const COUNT = 6000
  const each = ((right - left) * (top - bottom)) / COUNT
  const ends = []
  const piece = (points) => {
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
    const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
    // The colours flow down the pane, with leaps from piece to piece, and here and there a pale one.
    const down = clamp((top - y) / (top - bottom))
    const place = clamp(mix(pane.from, pane.to, 0.6 * down + 0.4 * noise(x * 7 + pane.seed, y * 7)) + between(-0.3, 0.3)) * (pane.ramp.length - 1)
    const low = Math.min(Math.floor(place), pane.ramp.length - 2)
    const [a, b] = [linear(pane.ramp[low]), linear(pane.ramp[low + 1])]
    const pale = random() < 0.09 ? between(0.45, 0.75) : 0
    const light = pale ? 1.2 : between(0.8, 1.2)
    const color = a.map((value, i) => mix(mix(value, b[i], place - low), [1, 0.93, 0.62][i], pale) * light)
    const end = { color, x, y, turn: between(0, Math.PI), lean: between(0, Math.PI * 2), key: ends.length }
    ends.push(end)
    return end
  }
  const split = (points) => {
    if (points.length * each < pane.piece * between(0.4, 2.1)) return piece(points)
    let best
    for (let i = 0; i < 24; i += 1) {
      const mx = points.reduce((sum, p) => sum + p[0], 0) / points.length
      const my = points.reduce((sum, p) => sum + p[1], 0) / points.length
      let xx = 0, yy = 0, xy = 0
      for (const [px, py] of points) { xx += (px - mx) ** 2; yy += (py - my) ** 2; xy += (px - mx) * (py - my) }
      const turn = 0.5 * Math.atan2(2 * xy, xx - yy) + between(-0.8, 0.8)
      const [nx, ny] = [Math.cos(turn), Math.sin(turn)]
      const [ax, ay] = points[Math.floor(random() * points.length)]
      const r = random() < 0.7 ? between(0.08, 0.4) * (random() < 0.5 ? 1 : 1.6) : 0
      const side = random() < 0.5 ? 1 : -1
      const cut = r ? { x: ax + nx * r * side, y: ay + ny * r * side, r } : { x: ax, y: ay, nx, ny }
      const inside = points.filter(([px, py]) => off(cut, px, py) < 0)
      const share = inside.length / points.length
      const score = Math.abs(share - 0.5) + between(0, 0.3)
      if (share > 0.17 && share < 0.83 && (!best || score < best.score)) best = { cut, inside, score }
    }
    if (!best) return piece(points)
    const kept = new Set(best.inside)
    return { cut: best.cut, a: split(best.inside), b: split(points.filter((p) => !kept.has(p))) }
  }
  let points = Array.from({ length: COUNT }, () => [between(left, right), between(bottom, top)])
  // The round pieces come first: a ring of pieces round a small bull's eye.
  const rounds = pane.rounds.map(([x, y, r]) => {
    const inside = points.filter((p) => Math.hypot(p[0] - x, p[1] - y) < r)
    points = points.filter((p) => !inside.includes(p))
    const eye = inside.filter((p) => Math.hypot(p[0] - x, p[1] - y) < r * 0.42)
    const eyePiece = piece(eye)
    eyePiece.color = [1.2, 1.05, 0.62]
    const whole = pane.piece
    pane.piece = whole * 0.3
    const ring = split(inside.filter((p) => !eye.includes(p)))
    pane.piece = whole
    return { cut: { x, y, r }, a: { cut: { x, y, r: r * 0.42 }, a: eyePiece, b: ring } }
  })
  let tree = split(points)
  for (const round of rounds) tree = { ...round, b: tree }
  return tree
}

const trees = PANES.map(cutPane)
/** The mean colour of each pane, to which its pieces are drawn. */
const means = trees.map((tree) => {
  const colors = []
  const visit = (node) => { if (node.cut) { visit(node.a); visit(node.b) } else colors.push(node.color) }
  visit(tree)
  return [0, 1, 2].map((i) => colors.reduce((sum, color) => sum + color[i], 0) / colors.length)
})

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
for (let row = 0; row < high; row += 1) {
  const y = GLASS.top - (row + 0.5) / (GLASS_SCALE * FINER)
  for (let column = 0; column < wide; column += 1) {
    const x = GLASS.left + (column + 0.5) / (GLASS_SCALE * FINER)
    const index = PANES.findIndex(({ box }) => x >= box[0] && x < box[2] && y >= box[1] && y < box[3])
    if (index < 0) continue
    // The stone hides the rest.
    const { open } = PANES[index]
    if (x < open[0] - HIDDEN || x > open[2] + HIDDEN || y < open[1] - HIDDEN || y > open[3] + HIDDEN) continue
    let node = trees[index]
    let near = 1
    while (node.cut) {
      const distance = off(node.cut, x, y)
      near = Math.min(near, Math.abs(distance))
      node = distance < 0 ? node.a : node.b
    }
    // Hand-made glass: streaks, small waves, dirt along the leads, and the light stronger at one side of a piece.
    const [c, s] = [Math.cos(node.turn), Math.sin(node.turn)]
    const [u, v] = [x * c + y * s, y * c - x * s]
    const streak = noise(u * 28 + node.key * 9, v * 210) * 0.6 + noise(u * 80, v * 420 + node.key) * 0.4
    const wave = noise(x * 60 + node.key * 3, y * 60)
    const lean = 0.22 * Math.tanh(((x - node.x) * Math.cos(node.lean) + (y - node.y) * Math.sin(node.lean)) * 20)
    const light = (0.78 + 0.3 * streak + 0.28 * wave) * (1 + lean) * mix(0.5, 1, smooth(LEAD, LEAD + 0.008, near))
    const glass = smooth(LEAD - 0.0004, LEAD + 0.0004, near)
    const inNiche = lightInNiche(PANES[index], x, y) * WALL_LIGHT
    const grey = (node.color[0] + node.color[1] + node.color[2]) / 3
    const shine = 0.012 + 0.03 * (1 - smooth(0, LEAD * 0.6, near))
    for (let i = 0; i < 3; i += 1) {
      pixels[(row * wide + column) * 3 + i] = 255 * clamp(mix(shine * [1, 0.8, 0.65][i], mix(mix(node.color[i], means[index][i], CALM), grey, GREY) * light, glass) * inNiche) ** (1 / 2.2)
    }
  }
}
await mkdir('img/glass', { recursive: true })
const drawn = await sharp(pixels, { raw: { width: wide, height: high, channels: 3 } }).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer()
// The glass shines a little over its leads.
const halo = await sharp(drawn).blur(5).linear(0.12, 0).png().toBuffer()
const glass = await sharp(drawn).composite([{ input: halo, blend: 'screen' }]).png().toBuffer()
await sharp(glass).webp({ quality: 86, effort: 6 }).toFile('img/glass/mosaic.webp')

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
