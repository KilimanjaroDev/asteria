import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * Small stained-glass windows in the round frames of the gables. The stone round each opening is
 * carved in the model; here is the glass, of one plain colour and lit from behind, and the soft
 * coloured light that falls from it over the stone.
 */
export type GlassColor = 'ruby' | 'emerald' | 'sapphire'
export type GlassShape = 'arrowLeft' | 'arrowRight' | 'trefoil'

export type StainedGlass = {
  /** Sets a window with its light into the stone; the point is the middle of its round frame. */
  add: (parent: ThreeModule.Object3D, shape: GlassShape, color: GlassColor, at: readonly [number, number, number]) => void
  /** The light swells and fades; in the arrows more, as a hint that they can be pressed. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** The glass at its edge and in its middle, where the light stands behind it, and the light on the stone, as red, green and blue. */
const COLORS: Record<GlassColor, Record<'edge' | 'middle' | 'light', readonly [number, number, number]>> = {
  ruby: { edge: [214, 14, 20], middle: [255, 58, 44], light: [226, 22, 28] },
  emerald: { edge: [12, 146, 64], middle: [58, 214, 104], light: [22, 160, 70] },
  sapphire: { edge: [22, 74, 206], middle: [66, 142, 255], light: [30, 84, 220] },
}

/** Metres from the middle of a window to the edge of its picture, and the size of that in texels. */
const REACH = 0.085
const GLASS_TEXELS = 48

/** How the light swells: seconds from one time to the next, and how much of it goes in between, in the glass and on the stone. */
const PULSE = {
  arrow: { seconds: 2.6, glass: 0.24, glow: 0.52 },
  trefoil: { seconds: 5.2, glass: 0.1, glow: 0.24 },
} as const

/** The light on the stone: metres across, up and down from the window, and texels across. */
const GLOW_SIDE = 0.26
const GLOW_UP = 0.17
const GLOW_DOWN = 0.5
const GLOW_TEXELS = 64
/** How strongly the light colours the stone beside the window, and where it falls below. */
const HALO = 0.72
const BEAM = 0.46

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

/** One plain colour, a little lighter in the middle. */
function paintGlass(color: GlassColor) {
  const { edge, middle } = COLORS[color]
  return fill(GLASS_TEXELS, GLASS_TEXELS, (u, v) => {
    const light = Math.exp(-((Math.hypot(u * 2 - 1, v * 2 - 1) / 0.55) ** 2))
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
    const halo = HALO * Math.exp(-((Math.hypot(across, up) / 0.088) ** 2))
    const fall = Math.min(Math.max(-up / GLOW_DOWN, 0), 1)
    const width = 0.05 + 0.06 * fall
    const beam = BEAM * Math.min(fall * 7, 1) * (1 - fall) ** 1.6 * Math.exp(-(((across - 0.1 * fall) / width) ** 2))
    return [r, g, b, 255 * (1 - (1 - halo) * (1 - beam))]
  })
}

/** Must lie inside the openings of `ArrowSide` and the lobes in build_wardrobe.py. */
function shapesOf(THREE: Three, shape: GlassShape) {
  const circle = (x: number, y: number, radius: number) => {
    const round = new THREE.Shape()
    round.absarc(x, y, radius, 0, Math.PI * 2)
    return round
  }
  if (shape === 'trefoil') return [circle(0, 0.038, 0.037), circle(0.0345, -0.022, 0.037), circle(-0.0345, -0.022, 0.037), circle(0, 0, 0.02)]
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

  const windows: { glass: ThreeModule.MeshBasicMaterial; glow: ThreeModule.MeshBasicMaterial; pulse: (typeof PULSE)[keyof typeof PULSE] }[] = []
  let time = 0
  function shine() {
    for (const { glass, glow, pulse } of windows) {
      // Starts at its brightest, which is also how it stands with reduced motion.
      const gone = 0.5 - 0.5 * Math.cos((time / pulse.seconds) * Math.PI * 2)
      glass.color.setScalar(1 - pulse.glass * gone)
      glow.opacity = 1 - pulse.glow * gone
    }
  }

  return {
    add(parent, shape, color, at) {
      const geometry = keep(new THREE.ShapeGeometry(shapesOf(THREE, shape), 8))
      const position = geometry.attributes.position
      const uv = geometry.attributes.uv
      for (let i = 0; i < position.count; i += 1) uv.setXY(i, 0.5 + position.getX(i) / (2 * REACH), 0.5 + position.getY(i) / (2 * REACH))
      // The glass is light itself, so no lamp and no shadow changes it.
      const glass = keep(
        new THREE.MeshBasicMaterial({ map: textureOf(paintGlass(color)), transparent: true, toneMapped: false }),
      )
      const pane = new THREE.Mesh(geometry, glass)
      pane.position.set(...at)
      pane.renderOrder = 2
      const glow = keep(
        new THREE.MeshBasicMaterial({ map: textureOf(paintGlow(color)), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
      )
      const light = new THREE.Mesh(glowShape, glow)
      light.position.set(...at)
      light.renderOrder = 1
      parent.add(light, pane)
      windows.push({ glass, glow, pulse: shape.startsWith('arrow') ? PULSE.arrow : PULSE.trefoil })
      shine()
    },
    update(deltaSeconds) {
      time += deltaSeconds
      shine()
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
