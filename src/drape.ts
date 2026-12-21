import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/** The red cloth with a gold hem: the curtain of the arch, and those behind the shelves of the Inventory. */
export type Drape = {
  /** Moves the wind on; without it the cloth hangs still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** Pieces down the folds and across them, two triangles each. */
const LENGTHS = 20
const WIDTHS = 24
/** The free edge, from the top down (metres), and the side that stays behind the stone. */
const FREE_EDGE = [[0.19, 2.5], [0.235, 2.2], [0.285, 1.84], [0.37, 1.11], [0.455, 0.59], [0.55, 0.12], [0.58, 0.01]] as const
const HIDDEN_EDGE = [[0.78, 2.5], [0.76, 1.6], [0.74, 0.8], [0.74, 0.01]] as const
/** Behind the arch, whose back is at -0.92. */
const DEPTH = -1.03
const FOLD = 0.035
const FOLDS = 5

const RED = '#8c1a22'
const DARK_RED = '#650d17'
const GOLD = '#efbf5e'
const DARK_GOLD = '#9a6420'

/** The cloth from the far side (top) to the hem (bottom), with a braid of gold along it that takes `hem` of the height. */
function paintCloth(height: number, hem: number, red = RED, threads = 0.28) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = red
  context.fillRect(0, 0, 64, height)
  // The threads.
  context.fillStyle = DARK_RED
  context.globalAlpha = threads
  for (let y = 0; y < height; y += 4) context.fillRect(0, y, 64, 1.5)
  context.globalAlpha = 1
  context.fillStyle = GOLD
  // Drawn 50 high, from the thin line down to the edge.
  context.translate(0, height * (1 - hem))
  context.scale(1, (height * hem) / 50)
  context.fillRect(0, 0, 64, 4)
  context.fillRect(0, 12, 64, 38)
  context.strokeStyle = DARK_GOLD
  context.lineWidth = 4
  for (const side of [1, -1]) {
    context.beginPath()
    for (let x = 0; x <= 64; x += 2) context.lineTo(x, 31 + side * 11 * Math.sin((x / 64) * Math.PI * 2))
    context.stroke()
  }
  return canvas
}

const WIND = /* glsl */ `
uniform float windTime;
/** Which way the folds run, and how far the wind can move the point (metres). */
attribute vec3 along;
attribute float give;
/** The wind out of the opening, and how steeply it rises along the folds. */
vec2 breeze() {
  float far = dot(position.xy, vec2(2.0, -3.6));
  float strength = 0.6 + 0.4 * sin(windTime * 0.31) * sin(windTime * 0.19 + 1.0);
  float a = far - windTime * 1.15;
  float b = far * 1.9 - windTime * 1.9 + 2.0;
  return strength * vec2(sin(a) + 0.4 * sin(b), 3.6 * cos(a) + 2.7 * cos(b));
}`

type Cloth = Record<'positions' | 'uvs' | 'colors' | 'gives' | 'alongs' | 'indices', number[]>

function hang(THREE: Three, parent: ThreeModule.Object3D, cloth: Cloth, canvas: HTMLCanvasElement): Drape {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(cloth.positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(cloth.uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(cloth.colors, 3))
  geometry.setAttribute('give', new THREE.Float32BufferAttribute(cloth.gives, 1))
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(cloth.alongs, 3))
  geometry.setIndex(cloth.indices)
  geometry.computeVertexNormals()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })
  const windTime = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime
    shader.vertexShader = `${WIND}\n${shader.vertexShader
      // The light moves over the cloth with the wind.
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal - along * breeze().y * give);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += vec3(-0.6, 0.0, 0.8) * breeze().x * give;')}`
  }

  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'Drape'
  mesh.receiveShadow = true
  parent.add(mesh)

  return {
    update: (deltaSeconds) => {
      windTime.value += deltaSeconds
    },
    dispose: () => {
      geometry.dispose()
      texture.dispose()
      material.dispose()
    },
  }
}

/**
 * A long red curtain with a gold hem, hung behind the stone of the arch: the stone hides its top and its right
 * side, and the free edge falls from the crown of the arch down to the right column. It is made in code to the
 * measures of arch.glb, as one mesh of under 1000 triangles; the wind that lifts it is worked out by the
 * graphics chip alone.
 */
export function createDrape(THREE: Three, scene: ThreeModule.Object3D): Drape {
  const curveOf = (points: readonly (readonly [number, number])[]) =>
    new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const hidden = curveOf(HIDDEN_EDGE)
  const free = curveOf(FREE_EDGE)

  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const gives: number[] = []
  const alongs: number[] = []
  const indices: number[] = []
  const point = new THREE.Vector3()
  const place = (u: number, v: number) => {
    // The folds wander a little on their way down, and are deeper where the cloth is drawn together.
    const phase = v * FOLDS * Math.PI * 2 + 0.7 * Math.sin(u * 5 + v * 3) * (1 - v)
    hidden.getPointAt(u, point).lerp(free.getPointAt(u), v)
    // Each fold turns a little over its neighbour, so they are not even waves.
    point.x += 0.3 * FOLD * Math.sin(phase) * (1 - v)
    point.z = DEPTH + FOLD * (0.7 + 0.3 * u) * (Math.cos(phase) + 0.3 * Math.cos(phase * 0.5 + 1))
    return 0.5 + 0.5 * Math.cos(phase)
  }
  for (let i = 0; i <= LENGTHS; i += 1) {
    for (let j = 0; j <= WIDTHS; j += 1) {
      const u = i / LENGTHS
      const v = j / WIDTHS
      const ahead = (place(Math.min(u + 0.01, 1), v), point.clone())
      ahead.sub((place(Math.max(u - 0.01, 0), v), point)).normalize()
      const light = place(u, v)
      positions.push(point.x, point.y, point.z)
      alongs.push(ahead.x, ahead.y, ahead.z)
      uvs.push(u * 44, 1 - v)
      // Little light gets into the folds.
      const shade = 0.4 + 0.6 * light
      colors.push(shade, shade, shade)
      // It hangs from the top, and the column holds it a little at the foot.
      gives.push(0.045 * v * Math.sin(Math.PI * Math.min(u, 1) * 0.85))
      if (i === LENGTHS || j === WIDTHS) continue
      const a = i * (WIDTHS + 1) + j
      const b = a + WIDTHS + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }

  return hang(THREE, scene, { positions, uvs, colors, gives, alongs, indices }, paintCloth(512, 50 / 512))
}

/** The curtains of the Inventory: pieces across, and the heights between the pieces down the cloth (metres). */
const CURTAIN_WIDTHS = 98
const CURTAIN_HEIGHTS = [0.102, 0.4, 0.8, 1.2, 1.575, 2]
/** Half the width of the cloth, and of the piece that goes on up behind the small pointed niche. */
const CURTAIN_HALF = 0.67
const UPPER_HALF = 0.21
/** Where the folds come nearest: the ends of the shelves are at -0.17. */
const CURTAIN_FRONT = -0.172
const CURTAIN_FOLD = 0.055
const CURTAIN_FOLDS = 14
/** Paler than the red of the arch, because the lights of the Inventory are brighter and make it louder: to the eye it is the same wine red. */
const CURTAIN_RED = '#8a2b36'

/**
 * A heavy curtain behind the shelves of a window of the Inventory, in place of a stone back: it hangs straight, in
 * one piece, so its folds go on from niche to niche and one seems to look through the furniture. `isTall` lets it
 * go on up behind the small pointed niche of the first window. Under 1000 triangles; it barely stirs.
 */
export function createCurtain(THREE: Three, parent: ThreeModule.Object3D, isTall: boolean): Drape {
  const cloth: Cloth = { positions: [], uvs: [], colors: [], gives: [], alongs: [], indices: [] }
  const heights = isTall ? CURTAIN_HEIGHTS : CURTAIN_HEIGHTS.slice(0, -1)
  const [foot] = heights
  const top = 2
  const across = CURTAIN_WIDTHS + 1
  /** The folds are not all of one width. */
  const placeAcross = (j: number) => {
    const s = (j / CURTAIN_WIDTHS) * 2 - 1
    return CURTAIN_HALF * s + 0.012 * Math.sin(s * 9 + 1) + 0.007 * Math.sin(s * 17)
  }
  heights.forEach((y, i) => {
    for (let j = 0; j <= CURTAIN_WIDTHS; j += 1) {
      const turn = (j / CURTAIN_WIDTHS) * CURTAIN_FOLDS
      const fold = Math.floor(turn)
      // Round backs with narrow, deep furrows between them, as heavy cloth falls; a little looser at the foot.
      const round = Math.sin((turn - fold) * Math.PI) ** 0.75
      const depth = CURTAIN_FOLD * (0.75 + 0.25 * Math.sin(fold * 2.4)) * (1 - 0.12 * (y / top))
      cloth.positions.push(placeAcross(j) + 0.006 * Math.sin(y * 2.3 + turn * 0.9), y, CURTAIN_FRONT - CURTAIN_FOLD + depth * round)
      cloth.alongs.push(0, -1, 0)
      cloth.uvs.push(placeAcross(j) * 22, (y - foot) / (top - foot))
      // Little light gets into the folds.
      const shade = 0.16 + 0.84 * round ** 1.3
      cloth.colors.push(shade, shade, shade)
      cloth.gives.push(0.006 * (1 - y / top))
      if (i === 0 || j === 0) continue
      const isUpper = y > 1.6
      if (isUpper && (placeAcross(j - 1) < -UPPER_HALF || placeAcross(j) > UPPER_HALF)) continue
      const b = i * across + j
      const a = b - across
      cloth.indices.push(a - 1, a, b, a - 1, b, b - 1)
    }
  })
  return hang(THREE, parent, cloth, paintCloth(1024, 0.034, CURTAIN_RED, 0.1))
}
