import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * Small stained-glass windows in the round frames of the gables. The stone round each opening is
 * carved in the model; here is the glass, of one plain colour and lit from behind, and the soft
 * coloured light that falls from it over the stone, and fine dust that floats in it and glints.
 */
export type GlassColor = 'ruby' | 'emerald' | 'sapphire'
export type GlassShape = 'arrowLeft' | 'arrowRight' | 'trefoil' | 'largeTrefoil' | 'rose'

export type StainedGlass = {
  /** Returns a function that makes the window flare up once. Sets a window with its light into the stone; the point is the middle of its frame. A window that is a button pulses more and has more dust. */
  add: (parent: ThreeModule.Object3D, shape: GlassShape, color: GlassColor, at: readonly [number, number, number], options?: { isButton?: boolean; scale?: number }) => () => void
  /** The light swells and fades; in the buttons more, as a hint that they can be pressed. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** The glass at its edge and in its middle, where the light stands behind it, and the light on the stone, as red, green and blue. */
const COLORS: Record<GlassColor, Record<'edge' | 'middle' | 'light', readonly [number, number, number]>> = {
  ruby: { edge: [214, 14, 20], middle: [255, 78, 62], light: [226, 22, 28] },
  emerald: { edge: [12, 146, 64], middle: [104, 244, 140], light: [22, 160, 70] },
  sapphire: { edge: [22, 74, 206], middle: [104, 176, 255], light: [30, 84, 220] },
}

/** Metres from the middle of a window to the edge of its picture, and how many times larger its light on the stone is. */
const SIZES: Record<GlassShape, { reach: number; glow: number }> = {
  arrowLeft: { reach: 0.085, glow: 1 },
  arrowRight: { reach: 0.085, glow: 1 },
  trefoil: { reach: 0.085, glow: 1 },
  largeTrefoil: { reach: 0.11, glow: 1.25 },
  rose: { reach: 0.26, glow: 2.3 },
}
/** Texels across the picture of a window. */
const GLASS_TEXELS = 48

/** How the light swells: seconds from one time to the next, and how much of it goes in between, in the glass and on the stone. */
const PULSE = {
  button: { seconds: 2.6, glass: 0.24, glow: 0.52 },
  picture: { seconds: 5.2, glass: 0.1, glow: 0.24 },
} as const

/** A flare: seconds it takes to fade, and how much brighter the glass and larger the light is at first. */
const FLARE = { seconds: 1.4, glass: 0.7, glow: 0.45 } as const

/** The light on the stone: metres across, up and down from the window, and texels across. */
const GLOW_SIDE = 0.3
const GLOW_UP = 0.29
const GLOW_DOWN = 0.5
const GLOW_TEXELS = 64
/** How strongly the light colours the stone beside the window, and where it falls below. */
const HALO = 0.9
const BEAM = 0.55

/** Grains of dust in the light of a window: a button, a small picture, the rose. */
const DUST = { button: 40, picture: 28, rose: 60 } as const

/** Each grain's whole path follows from its seed and the time. */
const DUST_VERTEX = /* glsl */ `
attribute vec4 seed;
attribute vec3 tint;
/** Metres from the middle of its window to the edge of the glass. */
attribute float reach;
uniform float time;
uniform float pixels;
varying vec3 vTint;
varying float vShown;
varying float vGlint;

void main() {
  float run = time / mix(9.0, 17.0, seed.x) + seed.y;
  float age = fract(run);
  // A new place every time round: in the light round the window, and in the beam that falls from it.
  vec2 dice = fract(seed.zw + floor(run) * vec2(0.618, 0.381));
  float angle = dice.x * 6.2832;
  float away = reach * 1.45 * sqrt(dice.y);
  vec2 at = vec2(cos(angle), sin(angle)) * away;
  at.y -= reach * 0.9 * seed.w * seed.w;
  // All grains hang in the same slow air: neighbours drift together, and sink a little.
  float slow = time * 0.22;
  at += vec2(sin(at.y * 11.0 + slow) + 0.5 * sin(at.x * 17.0 - slow * 1.6), 0.7 * sin(at.x * 13.0 + slow * 0.8 + 2.0)) * 0.018;
  at += vec2(0.035, -0.05) * (age - 0.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(at, 0.05), 1.0);
  // Now and then a grain turns and catches the light.
  float turn = 0.5 + 0.5 * sin(time * mix(0.5, 1.1, seed.w) + seed.z * 60.0);
  vGlint = turn * turn * turn * turn;
  float inLight = 1.0 - smoothstep(reach * 1.1, reach * 2.3, length(at));
  vShown = smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(0.7, 1.0, age)) * inLight * (0.6 + 0.4 * vGlint);
  gl_PointSize = pixels * projectionMatrix[0][0] / gl_Position.w * mix(0.02, 0.042, seed.x * seed.x) * (1.0 + 0.4 * vGlint);
  vTint = tint;
}`

const DUST_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying float vShown;
varying float vGlint;

void main() {
  // A soft grain without an outline, in a faint glow of the colour of the window.
  float distance = length(gl_PointCoord - 0.5) * 2.0;
  float grain = exp(-distance * distance * 16.0);
  float glow = exp(-distance * distance * 4.5) * (1.0 - smoothstep(0.6, 1.0, distance));
  vec3 color = mix(vTint, vec3(1.0, 0.97, 0.88), min(grain * (0.9 + 0.6 * vGlint), 1.0));
  gl_FragColor = vec4(color, max(grain, glow * (0.55 + 0.3 * vGlint)) * vShown);
}`

function fill(width: number, height: number, colorAt: (x: number, y: number) => readonly [number, number, number, number]) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const picture = context.createImageData(width, height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) picture.data.set(colorAt((x + 0.5) / width, (y + 0.5) / height), (y * width + x) * 4)
  }
  context.putImageData(picture, 0, 0)
  return canvas
}

/** A steady random number, 0 to 1, for a place. */
function dice(a: number, b: number) {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** One plain colour, a little lighter in the middle; `spread` is how far that light reaches, as a share of the window. */
function paintGlass(color: GlassColor, spread: number) {
  const { edge, middle } = COLORS[color]
  return fill(GLASS_TEXELS, GLASS_TEXELS, (u, v) => {
    const light = Math.exp(-((Math.hypot(u * 2 - 1, v * 2 - 1) / spread) ** 2))
    const [r, g, b] = edge.map((part, k) => part + (middle[k] - part) * light)
    return [r, g, b, 255]
  })
}

/** A halo round the window and a slanting beam that falls from it and fades. */
function paintGlow(color: GlassColor) {
  const [r, g, b] = COLORS[color].light
  const height = Math.round((GLOW_TEXELS * (GLOW_UP + GLOW_DOWN)) / (2 * GLOW_SIDE))
  return fill(GLOW_TEXELS, height, (u, v) => {
    const across = (u * 2 - 1) * GLOW_SIDE
    const up = GLOW_UP - v * (GLOW_UP + GLOW_DOWN)
    const halo = HALO * Math.exp(-((Math.hypot(across, up) / 0.108) ** 2))
    const fall = Math.min(Math.max(-up / GLOW_DOWN, 0), 1)
    const width = 0.05 + 0.06 * fall
    const beam = BEAM * Math.min(fall * 7, 1) * (1 - fall) ** 1.6 * Math.exp(-(((across - 0.1 * fall) / width) ** 2))
    return [r, g, b, 255 * (1 - (1 - halo) * (1 - beam))]
  })
}

/** Must lie inside the openings carved by build_wardrobe.py (arrows, trefoil) and build_arch_top.py (large trefoil, rose). */
function shapesOf(THREE: Three, shape: GlassShape) {
  const circle = (x: number, y: number, radius: number) => {
    const round = new THREE.Shape()
    round.absarc(x, y, radius, 0, Math.PI * 2)
    return round
  }
  if (shape === 'trefoil') return [circle(0, 0.038, 0.037), circle(0.0345, -0.022, 0.037), circle(-0.0345, -0.022, 0.037), circle(0, 0, 0.02)]
  if (shape === 'largeTrefoil') return [circle(0, 0.05, 0.049), circle(0.0433, -0.025, 0.049), circle(-0.0433, -0.025, 0.049), circle(0, 0, 0.03)]
  if (shape === 'rose') {
    // Six drops pointing at the middle, and a small quatrefoil there.
    const petals = Array.from({ length: 6 }, (_, index) => {
      const turn = ((index * 60 + 30) * Math.PI) / 180
      const lean = Math.asin((0.07 - 0.014) / 0.1) + Math.PI / 2
      const points: ThreeModule.Vector2[] = []
      const arc = (middle: number, radius: number, from: number, to: number, steps: number) => {
        for (let i = 0; i <= steps; i += 1) {
          const angle = from + ((to - from) * i) / steps
          points.push(new THREE.Vector2(middle + radius * Math.cos(angle), radius * Math.sin(angle)).rotateAround(new THREE.Vector2(), turn))
        }
      }
      arc(0.182, 0.067, -lean, lean, 16)
      arc(0.082, 0.011, lean, 2 * Math.PI - lean, 4)
      return new THREE.Shape(points)
    })
    return [...petals, circle(0, 0.018, 0.015), circle(0, -0.018, 0.015), circle(0.018, 0, 0.015), circle(-0.018, 0, 0.015), circle(0, 0, 0.012)]
  }
  const way = shape === 'arrowRight' ? 1 : -1
  const corners = [[-0.06, 0.0235], [0.002, 0.0235], [-0.008, 0.0575], [0.067, 0], [-0.008, -0.0575], [0.002, -0.0235], [-0.06, -0.0235]]
  return [new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x * way, y)))]
}

export function createStainedGlass(THREE: Three): StainedGlass {
  const disposables: { dispose: () => void }[] = []
  function keep<T extends { dispose: () => void }>(item: T) {
    disposables.push(item)
    return item
  }
  function textureOf(canvas: HTMLCanvasElement) {
    const texture = keep(new THREE.CanvasTexture(canvas))
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }
  const glowShape = keep(new THREE.PlaneGeometry(2 * GLOW_SIDE, GLOW_UP + GLOW_DOWN))
  glowShape.translate(0, (GLOW_UP - GLOW_DOWN) / 2, 0)

  const windows: { glass: ThreeModule.MeshBasicMaterial; light: ThreeModule.Mesh<ThreeModule.PlaneGeometry, ThreeModule.MeshBasicMaterial>; size: number; pulse: (typeof PULSE)[keyof typeof PULSE]; flare: number }[] = []
  const time = { value: 0 }
  const pixels = { value: 1 }
  const dustPaint = keep(
    new THREE.ShaderMaterial({ uniforms: { time, pixels }, vertexShader: DUST_VERTEX, fragmentShader: DUST_FRAGMENT, transparent: true, depthTest: false, depthWrite: false }),
  )
  const viewport = new THREE.Vector4()

  function makeDust(at: readonly [number, number, number], color: GlassColor, reach: number, count: number) {
    const geometry = keep(new THREE.BufferGeometry())
    const each = (values: (index: number) => readonly number[]) => Array.from({ length: count }, (_, index) => values(index)).flat()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(each(() => at), 3))
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(each(() => COLORS[color].light.map((part) => part / 255)), 3))
    geometry.setAttribute('reach', new THREE.Float32BufferAttribute(each(() => [reach]), 1))
    geometry.setAttribute('seed', new THREE.Float32BufferAttribute(each((index) => [1, 2, 3, 4].map((k) => dice(index + at[0] * 10, k + at[1]))), 4))
    const dust = new THREE.Points(geometry, dustPaint)
    dust.frustumCulled = false
    dust.renderOrder = 3
    // The size of the grains follows the size of the view.
    dust.onBeforeRender = (renderer) => {
      pixels.value = renderer.getCurrentViewport(viewport).z / 2
    }
    return dust
  }

  function shine() {
    for (const { glass, light, size, pulse, flare } of windows) {
      // Starts at its brightest, which is also how it stands with reduced motion.
      const gone = 0.5 - 0.5 * Math.cos((time.value / pulse.seconds) * Math.PI * 2)
      const calm = 1 - flare
      glass.color.setScalar(1 - pulse.glass * gone * calm + FLARE.glass * flare)
      light.material.opacity = 1 - pulse.glow * gone * calm
      light.scale.setScalar(size * (1 + FLARE.glow * flare))
    }
  }

  return {
    add(parent, shape, color, at, { isButton = false, scale = 1 } = {}) {
      const { reach, glow: glowSize } = SIZES[shape]
      const geometry = keep(new THREE.ShapeGeometry(shapesOf(THREE, shape), 8))
      const position = geometry.attributes.position
      const uv = geometry.attributes.uv
      for (let i = 0; i < position.count; i += 1) uv.setXY(i, 0.5 + position.getX(i) / (2 * reach), 0.5 + position.getY(i) / (2 * reach))
      // The glass is light itself, so no lamp and no shadow changes it.
      const glass = keep(
        new THREE.MeshBasicMaterial({ map: textureOf(paintGlass(color, shape === 'rose' ? 1.1 : 0.55)), transparent: true, toneMapped: false }),
      )
      const pane = new THREE.Mesh(geometry, glass)
      pane.position.set(...at)
      pane.scale.setScalar(scale)
      pane.renderOrder = 2
      const glow = keep(
        new THREE.MeshBasicMaterial({ map: textureOf(paintGlow(color)), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      )
      const light = new THREE.Mesh(glowShape, glow)
      light.position.set(...at)
      light.renderOrder = 1
      parent.add(light, pane, makeDust(at, color, reach * scale, shape === 'rose' ? DUST.rose : isButton ? DUST.button : DUST.picture))
      const window = { glass, light, size: glowSize * scale, pulse: isButton ? PULSE.button : PULSE.picture, flare: 0 }
      windows.push(window)
      shine()
      return () => {
        window.flare = 1
      }
    },
    update(deltaSeconds) {
      time.value += deltaSeconds
      for (const window of windows) window.flare = Math.max(window.flare - deltaSeconds / FLARE.seconds, 0)
      shine()
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
