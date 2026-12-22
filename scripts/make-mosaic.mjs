// Draws the stained glass behind the shelves of the Inventory (src/mosaicGlass.ts) from the user's drawings: for the
// first window after the window "Abundance" of 1911 (img/glass/abundance.jpg), img/glass/mosaic.webp, and
// img/glass/glow.webp, the light that it throws on the stone; for the second, with the even cells, the fox of 1911
// (img/glass/fox.jpg), img/glass/storage-mosaic.webp and img/glass/storage-glow.webp. Run `npm run mosaic` after a change here.
import sharp from 'sharp'

const GLASS_SCALE = 600
const GLOW_SCALE = 100
/** Drawn larger and made smaller, for smooth leads. */
const FINER = 2
/** It is the back wall of the furniture, not a window: darker than the stone. The colours are a little stronger than in the drawing, or they look grey in the shade. */
const WALL_LIGHT = 0.66
const VIVID = 1.12
const WARM = [1.03, 1, 0.94]
/** The amber border: its width, the length of its pieces, and half the width of a lead. */
const BORDER = 0.024
const BORDER_PIECE = 0.085
const LEAD = 0.0024

const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => Math.min(Math.max(x, 0), 1)
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }

/**
 * The niches: what one sees of the glass in each (left, bottom, right, top, in metres), the sides with an amber border,
 * and the part of the drawing: its left and right edge and its top, in pixels. The scale is the same both ways.
 */
const NICHE_PANES = [
  { open: [-0.162, 1.568, 0.164, 1.957], border: 'left right bottom', from: [533.7, 646.2, 105.3], isHead: true },
  { open: [-0.543, 1.131, -0.286, 1.433], border: 'bottom', from: [378.9, 464.4, 293.4] },
  { open: [0.286, 1.131, 0.543, 1.433], border: 'bottom', from: [718.2, 803.7, 293.4] },
  { open: [-0.543, 0.102, -0.286, 1.067], border: 'bottom', from: [140.4, 264.6, 93.6] },
  { open: [0.286, 0.102, 0.543, 1.067], border: 'bottom', from: [910.8, 1035, 93.6] },
  { open: [-0.17, 0.582, 0.171, 1.453], border: '', from: [523.8, 658.8, 262.8] },
  { open: [-0.17, 0.102, 0.171, 0.443], border: 'bottom', from: [523.8, 658.8, 619.2] },
]

/**
 * The cells of the second window: what one sees of the glass through each, measured in the game, column by column and
 * row by row. The drawing lies over them as one picture in its own proportions, every cell showing the next piece of it,
 * across and down, so that the stone hides nothing of it and no strip is left out.
 */
const CELL_COLUMNS = [[-0.542, -0.321], [-0.258, -0.027], [0.025, 0.258], [0.321, 0.542]]
const CELL_ROWS = [[1.206, 1.42], [0.931, 1.145], [0.654, 0.859], [0.379, 0.571], [0.103, 0.283]]
/** The part of the fox that is shown, in the pixels of the drawing: its own frame at the sides and the ribbon with the year over the head are left out. */
const FOX = { left: 16, right: 523, top: 98 }
const foxScale = (FOX.right - FOX.left) / CELL_COLUMNS.reduce((sum, [left, right]) => sum + right - left, 0)
let foxTop = FOX.top
const CELL_PANES = CELL_ROWS.flatMap(([bottom, top]) => {
  let from = FOX.left
  const row = CELL_COLUMNS.map(([left, right]) => {
    const pane = { open: [left, bottom, right, top], border: '', from: [from, from + (right - left) * foxScale, foxTop] }
    from += (right - left) * foxScale
    return pane
  })
  foxTop += (top - bottom) * foxScale
  return row
})

/**
 * The two windows. Metres of the furniture; the same numbers are in src/mosaicGlass.ts. `hidden` is how far the glass goes
 * on behind the stone round each opening.
 */
const WINDOWS = [
  { drawing: 'img/glass/abundance.jpg', panes: NICHE_PANES, hidden: 0.04, glass: { left: -0.6, right: 0.6, bottom: 0.03, top: 2 }, glow: { left: -0.72, right: 0.72, bottom: 0, top: 2.2 }, out: 'img/glass/mosaic.webp', glowOut: 'img/glass/glow.webp' },
  { drawing: 'img/glass/fox.jpg', panes: CELL_PANES, hidden: 0.025, glass: { left: -0.57, right: 0.57, bottom: 0.075, top: 1.45 }, glow: { left: -0.72, right: 0.72, bottom: 0, top: 1.62 }, out: 'img/glass/storage-mosaic.webp', glowOut: 'img/glass/storage-glow.webp' },
]

// The drawing is enlarged and its soft edges are drawn together again, so that they are as clean as in a vector
// picture: every pixel near an edge takes the side it belongs to (a shock filter).
const LARGER = 3
const SHARPER = 5
/** The colour of a drawing at a place in its own pixels, 0 to 1, as light: a function made for the parts that `panes` show. */
async function readDrawing(file, panes) {
  const small = await sharp(file).metadata()
  const [wideDrawing, highDrawing] = [small.width * LARGER, small.height * LARGER]
  let drawing = await sharp(file).resize(wideDrawing, highDrawing, { kernel: 'cubic' }).blur(0.8).removeAlpha().raw().toBuffer()
  /** Only the parts that are seen, with something to spare, in enlarged pixels: left, top, right, bottom. */
  const parts = panes.map(({ open: [left, bottom, right, top], from: [a, b, y] }) => [a - 20, y - 22, b + 20, y + ((top - bottom) * (b - a)) / (right - left) + 45])
    .map((part) => part.map((value, i) => Math.min(Math.max(Math.round(value * LARGER), 3), (i % 2 ? highDrawing : wideDrawing) - 3)))
  /** One round over one part; `judge` has `step` bytes for each pixel. */
  function sharpen([left, top, right, bottom], from, to, judge, step) {
    const row = wideDrawing * 3
    const [aside, down] = [2 * step, 2 * wideDrawing * step]
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const at = y * wideDrawing + x
        const g = at * step
        const bend = judge[g - aside] + judge[g + aside] + judge[g - down] + judge[g + down] - 4 * judge[g]
        if (Math.abs(bend) < 3) continue
        const side = clamp((Math.abs(bend) - 3) / 12) * 0.5
        for (let i = at * 3; i < at * 3 + 3; i += 1) {
          const near = bend > 0 ? Math.min : Math.max
          const here = from[i]
          to[i] = Math.round(here + (near(from[i - 3], from[i + 3], from[i - row], from[i + row], here) - here) * side)
        }
      }
    }
  }
  for (let round = 0; round < SHARPER; round += 1) {
    // Which side of an edge a pixel is on is judged by a softened copy, or the edges would turn rough.
    const judge = await sharp(drawing, { raw: { width: wideDrawing, height: highDrawing, channels: 3 } }).greyscale().blur(1.8).raw().toBuffer({ resolveWithObject: true })
    const next = Buffer.from(drawing)
    for (const part of parts) sharpen(part, drawing, next, judge.data, judge.info.channels)
    drawing = next
  }
  // The steps of the sharpened edges are smoothed again.
  drawing = await sharp(drawing, { raw: { width: wideDrawing, height: highDrawing, channels: 3 } }).blur(0.7).raw().toBuffer()
  return (x, y) => {
    const px = Math.min(Math.max(x * LARGER, 0), wideDrawing - 2), py = Math.min(Math.max(y * LARGER, 0), highDrawing - 2)
    const i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j
    const at = (j * wideDrawing + i) * 3
    const below = at + wideDrawing * 3
    return [0, 1, 2].map((k) => (mix(mix(drawing[at + k], drawing[at + 3 + k], u), mix(drawing[below + k], drawing[below + 3 + k], u), v) / 255) ** 2.2)
  }
}

/** In the drawing of Abundance a lead lies right on the hair: here the lead is away, and the hair ends in a round line of its own under the sky. */
const HAIR = { x: 589.7, y: 140.7, r: 29, line: 5, below: 118.5 }
const HAIR_COLOR = [0.085, 0.035, 0.014]
function withHair(look) {
  const sky = look(540, 150)
  return (x, y) => {
    if (y >= HAIR.below) return look(x, y)
    const away = Math.hypot(x - HAIR.x, y - HAIR.y) - HAIR.r
    const outside = smooth(-0.35, 0.35, away)
    const inside = smooth(-0.35, 0.35, -away - HAIR.line)
    return [0, 1, 2].map((i) => mix(mix(0.012, HAIR_COLOR[i], inside), sky[i], outside))
  }
}

const AMBER = [[0.95, 0.62, 0.22], [0.88, 0.5, 0.14], [0.98, 0.7, 0.32], [0.9, 0.56, 0.18]]
/** The border at `along` its length and `deep` metres from its outer edge. */
function borderAt(along, deep, key) {
  const place = along / BORDER_PIECE + key * 0.37
  const number = Math.floor(place)
  const near = Math.min(Math.min(place - number, 1 - place + number) * BORDER_PIECE, BORDER - deep)
  const color = AMBER[Math.floor(lattice(number, key) * AMBER.length)]
  const glass = smooth(LEAD - 0.0004, LEAD + 0.0004, near)
  return color.map((value) => mix(0.012, value, glass))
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

async function paint({ drawing: file, panes, hidden, glass: GLASS, glow: GLOW, out, glowOut }) {
  const plain = await readDrawing(file, panes)
  const head = withHair(plain)
  const width = Math.round((GLASS.right - GLASS.left) * GLASS_SCALE)
  const height = Math.round((GLASS.top - GLASS.bottom) * GLASS_SCALE)
  const wide = width * FINER
  const high = height * FINER
  const pixels = Buffer.alloc(wide * high * 3)
  panes.forEach((pane, key) => {
    const [left, bottom, right, top] = pane.open
    const sides = pane.border.split(' ')
    const inner = [left + (sides.includes('left') ? BORDER : 0), right - (sides.includes('right') ? BORDER : 0)]
    const [drawingLeft, drawingRight, drawingTop] = pane.from
    const scale = (drawingRight - drawingLeft) / (inner[1] - inner[0])
    const columnOf = (x) => Math.round((x - GLASS.left) * GLASS_SCALE * FINER)
    const rowOf = (y) => Math.round((GLASS.top - y) * GLASS_SCALE * FINER)
    for (let row = Math.max(rowOf(top + hidden), 0); row < Math.min(rowOf(bottom - hidden), high); row += 1) {
      const y = GLASS.top - (row + 0.5) / (GLASS_SCALE * FINER)
      for (let column = Math.max(columnOf(left - hidden), 0); column < Math.min(columnOf(right + hidden), wide); column += 1) {
        const x = GLASS.left + (column + 0.5) / (GLASS_SCALE * FINER)
        const depths = { left: x - left, right: right - x, bottom: y - bottom }
        const side = sides.filter((name) => name && depths[name] < BORDER).sort((a, b) => depths[a] - depths[b])[0]
        const color = side
          ? borderAt(side === 'bottom' ? x : y, Math.max(depths[side], 0), key * 3 + side.length)
          : (pane.isHead ? head : plain)(drawingLeft + (x - inner[0]) * scale, drawingTop + (top - y) * scale)
        const light = lightInNiche(pane, x, y) * WALL_LIGHT
        const grey = (color[0] + color[1] + color[2]) / 3
        for (let i = 0; i < 3; i += 1) pixels[(row * wide + column) * 3 + i] = 255 * clamp(mix(grey, color[i], VIVID) * WARM[i] * light) ** (1 / 2.2)
      }
    }
  })
  const glass = await sharp(pixels, { raw: { width: wide, height: high, channels: 3 } }).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer()
  await sharp(glass).webp({ quality: 94, smartSubsample: true, effort: 6 }).toFile(out)

  // The light on the stone: the colours of the openings, spread; 0.5 leaves the stone as it is.
  const soft = await sharp(glass).blur(16).removeAlpha().raw().toBuffer()
  const across = Math.round((GLOW.right - GLOW.left) * GLOW_SCALE)
  const up = Math.round((GLOW.top - GLOW.bottom) * GLOW_SCALE)
  const glow = Buffer.alloc(across * up * 3)
  const STEP = 0.024
  const lamps = panes.flatMap(({ open: [left, bottom, right, top] }) => {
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
  await sharp(glow, { raw: { width: across, height: up, channels: 3 } }).webp({ quality: 95 }).toFile(glowOut)
}

for (const window of WINDOWS) await paint(window)
