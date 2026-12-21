import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/** Hanging cloth: the red curtains of the arch, and the plain homespun behind the shelves of the Inventory. */
export type Drape = {
  /** Moves the wind on; without it the cloth hangs still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** One side of the curtain of the arch, row by row from the top: height, the edge behind the stone, the free edge (metres). */
type Rows = readonly (readonly [number, number, number])[]
/** The left side is caught by a rope at the column and hangs loose above and below it. */
const TIED: Rows = [
  [2.5, -0.8, -0.1], [2.25, -0.8, -0.125], [2, -0.79, -0.155], [1.78, -0.78, -0.195], [1.56, -0.765, -0.25], [1.36, -0.745, -0.31],
  [1.18, -0.71, -0.362], [1.04, -0.66, -0.398], [0.94, -0.62, -0.418], [0.87, -0.595, -0.452], [0.8, -0.6, -0.43], [0.68, -0.615, -0.41],
  [0.5, -0.63, -0.402], [0.3, -0.64, -0.4], [0.15, -0.645, -0.4], [0.01, -0.65, -0.4],
]
const TIE_HEIGHT = 0.87
/** The right side falls freely to the floor. */
const LOOSE: Rows = [
  [2.5, 0.74, 0.325], [2.2, 0.74, 0.35], [1.95, 0.74, 0.37], [1.7, 0.74, 0.388], [1.45, 0.74, 0.405], [1.2, 0.74, 0.422],
  [0.95, 0.74, 0.438], [0.7, 0.74, 0.453], [0.45, 0.74, 0.467], [0.2, 0.74, 0.48], [0.01, 0.74, 0.488],
]
/** Behind the arch, whose back is at -0.92. */
const DEPTH = -1.03
const FOLD = 0.035
/** The part of the painted cloth that the hem takes, and its width in metres. */
const HEM = 50 / 512
const HEM_WIDTH = 0.045

const RED = '#8c1a22'
const DARK_RED = '#650d17'
const GOLD = '#efbf5e'
const DARK_GOLD = '#9a6420'
/** Undyed grey wool with a little of the night in it, and linen thread. */
const HOMESPUN = '#66707f'
const THREAD = '#b9ab90'

/** The cloth from the far side (top) to the hem (bottom), with a braid of gold along it that takes `hem` of the height. */
function paintCloth(height: number, hem: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = RED
  context.fillRect(0, 0, 64, height)
  // The threads.
  context.fillStyle = DARK_RED
  context.globalAlpha = 0.28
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

/** Coarse cloth woven at home: uneven threads both ways and a plain hem, turned up and stitched by hand. */
function paintHomespun() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = HOMESPUN
  context.fillRect(0, 0, 512, 1024)
  // The same cloth every time, so the unevenness is counted, not drawn by lot.
  let seed = 7
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Short threads, light and dark, so that no stripes or checks come of them.
  for (let i = 0; i < 9000; i += 1) {
    const length = 10 + 40 * chance()
    context.fillStyle = chance() < 0.5 ? '#000' : '#fff'
    context.globalAlpha = 0.03 + 0.07 * chance() ** 2
    if (i % 2) context.fillRect(chance() * 512, chance() * 1024, 1.5, length)
    else context.fillRect(chance() * 512, chance() * 1024, length, 1.5)
  }
  context.fillStyle = '#000'
  context.globalAlpha = 0.18
  context.fillRect(0, 1000, 512, 24)
  context.fillStyle = THREAD
  context.globalAlpha = 0.35
  for (let x = 4; x < 512; x += 16) context.fillRect(x, 1003, 8, 2)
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

function hang(THREE: Three, parent: ThreeModule.Object3D, cloth: Cloth, canvas: HTMLCanvasElement, roughness = 0.75): Drape {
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
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness, side: THREE.DoubleSide })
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
 * The red curtain with a gold hem behind the stone of the arch, open in the middle as on a balcony: the left side is
 * gathered by a golden rope, the right one falls freely; the stone hides their tops and outer sides. It is made in
 * code to the measures of arch.glb, as one mesh of under 1000 triangles; the wind that lifts it is worked out by
 * the graphics chip alone.
 */
export function createDrape(THREE: Three, scene: ThreeModule.Object3D): Drape {
  const cloth: Cloth = { positions: [], uvs: [], colors: [], gives: [], alongs: [], indices: [] }

  /** Adds a grid of points; `flip` turns its triangles round, so that their fronts look at us. */
  const weave = (rows: number, columns: number, flip: boolean, point: (i: number, j: number) => { at: number[]; uv: number[]; shade: number; give: number }) => {
    const first = cloth.positions.length / 3
    const across = columns + 1
    for (let i = 0; i <= rows; i += 1) {
      for (let j = 0; j <= columns; j += 1) {
        const { at, uv, shade, give } = point(i, j)
        cloth.positions.push(...at)
        cloth.uvs.push(...uv)
        cloth.colors.push(shade, shade, shade)
        cloth.gives.push(give)
        const above = point(Math.max(i - 1, 0), j).at
        const below = point(Math.min(i + 1, rows), j).at
        cloth.alongs.push(...new THREE.Vector3(...below).sub(new THREE.Vector3(...above)).normalize().toArray())
        if (i === rows || j === columns) continue
        const a = first + i * across + j
        const b = a + across
        if (flip) cloth.indices.push(a, a + 1, b, b, a + 1, b + 1)
        else cloth.indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }

  const side = (rows: Rows, columns: number, folds: number, tie?: number) => {
    const isLeft = rows[0][1] < 0
    const widest = Math.abs(rows[0][2] - rows[0][1])
    weave(rows.length - 1, columns, !isLeft, (i, j) => {
      const [y, hidden, free] = rows[i]
      const v = j / columns
      const width = Math.abs(free - hidden)
      /** 1 where the rope holds the cloth, 0 far from it. */
      const held = tie === undefined ? 0 : Math.exp(-(((y - tie) / 0.13) ** 2))
      const phase = v * folds * Math.PI * 2 + (1 - held) * 0.35 * Math.sin(y * 2.2 + v * 3) * (1 - v)
      // Flatter where the rope presses the folds together into a round bundle.
      const fold = FOLD * (1 - 0.65 * held) * (0.75 + 0.25 * (width / widest))
      const z = DEPTH + fold * (Math.cos(phase) + 0.3 * Math.cos(phase * 0.5 + 1)) + 0.045 * held * Math.sin(Math.PI * v)
      const x = hidden + (free - hidden) * v + (isLeft ? -1 : 1) * 0.3 * fold * Math.sin(phase) * (1 - v)
      const hem = Math.min(HEM_WIDTH, width * 0.2)
      const swing = tie === undefined
        ? 0.03 * Math.sin((Math.PI * 0.85 * (2.5 - y)) / 2.5)
        : 0.035 * (1 - held) * (y > tie ? Math.sin((Math.PI * (2.5 - y)) / (2.5 - tie)) : 0.5)
      return {
        at: [x, y, z],
        uv: [y * 17, Math.min(((1 - v) * width * HEM) / hem, 0.97)],
        // Little light gets into the folds, and least where they are pressed together.
        shade: (0.4 + 0.6 * (0.5 + 0.5 * Math.cos(phase))) * (1 - 0.2 * held),
        give: v * swing,
      }
    })
  }
  side(TIED, 16, 4, TIE_HEIGHT)
  side(LOOSE, 20, 4)

  // The rope round the left side: it comes from behind the stone, a little higher there, and wears the gold of the hem.
  const [, hidden, free] = TIED.find(([y]) => y === TIE_HEIGHT) ?? TIED[0]
  /** Half a turn and a little more: it sags on its way and ends behind the cloth. */
  const rope = (part: number) => {
    const angle = part * 3.7
    const v = 0.5 - 0.54 * Math.cos(angle)
    return {
      x: hidden + (free - hidden) * v,
      y: TIE_HEIGHT + 0.05 * (1 - v) - 0.03 * Math.sin(Math.min(angle, Math.PI)),
      z: DEPTH + 0.015 + 0.07 * Math.sin(angle),
    }
  }
  weave(10, 4, false, (i, j) => {
    const { x, y, z } = rope(i / 10)
    const turn = (j / 4) * Math.PI * 2
    return { at: [x, y + 0.013 * Math.cos(turn), z + 0.013 * Math.sin(turn)], uv: [i * 0.7 + j * 0.25, HEM * 0.72 * (j / 4)], shade: 0.8 + 0.2 * Math.cos(turn), give: 0 }
  })
  // Its tassel: a knot, a neck and the threads.
  const knot = rope(0.52)
  const TASSEL = [[0.012, 0.004], [-0.022, 0.018], [-0.14, 0.024]] as const
  weave(2, 5, false, (i, j) => {
    const [down, wide] = TASSEL[i]
    const turn = (-j / 5) * Math.PI * 2
    return { at: [knot.x + wide * Math.cos(turn), knot.y + down, knot.z + 0.02 + wide * Math.sin(turn)], uv: [j * 0.8, i * 0.03], shade: 1 - 0.15 * (i % 2), give: 0 }
  })
  return hang(THREE, scene, cloth, paintCloth(512, HEM))
}

/** The curtains of the Inventory: pieces across, and the heights between the pieces down the cloth (metres). */
const CURTAIN_WIDTHS = 98
const CURTAIN_HEIGHTS = [0.102, 0.4, 0.8, 1.2, 1.575, 2]
/** Half the width of the cloth, and of the piece that goes on up behind the small pointed niche. */
const CURTAIN_HALF = 0.67
const UPPER_HALF = 0.21
/** Where the folds come nearest: the ends of the shelves are at -0.17. */
const CURTAIN_FRONT = -0.172
const CURTAIN_FOLD = 0.045
const CURTAIN_FOLDS = 11

/**
 * A plain curtain of dark homespun behind the shelves of a window of the Inventory, in place of a stone back: it hangs straight, in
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
    return CURTAIN_HALF * s + 0.03 * Math.sin(s * 9 + 1) + 0.012 * Math.sin(s * 17)
  }
  heights.forEach((y, i) => {
    for (let j = 0; j <= CURTAIN_WIDTHS; j += 1) {
      const turn = (j / CURTAIN_WIDTHS) * CURTAIN_FOLDS
      const fold = Math.floor(turn)
      // Shallow folds, each of its own depth, as a simple cloth falls; a little looser at the foot.
      const round = Math.sin((turn - fold) * Math.PI)
      const depth = CURTAIN_FOLD * (0.6 + 0.4 * Math.sin(fold * 2.4)) * (1 - 0.12 * (y / top))
      cloth.positions.push(placeAcross(j) + 0.006 * Math.sin(y * 2.3 + turn * 0.9), y, CURTAIN_FRONT - CURTAIN_FOLD + depth * round)
      cloth.alongs.push(0, -1, 0)
      cloth.uvs.push(placeAcross(j) * 2, (y - foot) / (top - foot))
      // Little light gets into the folds.
      const shade = 1 - (0.62 + 0.12 * Math.sin(fold * 2.4)) * (1 - round)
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
  return hang(THREE, parent, cloth, paintHomespun(), 1)
}
