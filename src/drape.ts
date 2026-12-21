import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/** The red cloth with a gold hem: the curtains of the arch, and the one behind the shelves of the Inventory. */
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

/** The cloth from the far side (top) to the hem (bottom), with a braid of gold along it that takes `hem` of the height. */
function paintCloth(height: number, hem: number, red = RED) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = red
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

/** Adds a grid of points; `flip` turns its triangles round, so that their fronts look at us. */
function weave(THREE: Three, cloth: Cloth, rows: number, columns: number, flip: boolean, point: (i: number, j: number) => { at: number[]; uv: number[]; shade: number; give: number }) {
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

/** The golden rope with its tassel round a gathered curtain: it comes from behind the stone, a little higher there, and wears the gold of the hem. */
function tie(THREE: Three, cloth: Cloth, hidden: number, free: number, height: number, depth: number) {
  /** Half a turn and a little more: it sags on its way and ends behind the cloth. */
  const rope = (part: number) => {
    const angle = part * 3.7
    const v = 0.5 - 0.54 * Math.cos(angle)
    return {
      x: hidden + (free - hidden) * v,
      y: height + 0.05 * (1 - v) - 0.03 * Math.sin(Math.min(angle, Math.PI)),
      z: depth + 0.015 + 0.07 * Math.sin(angle),
    }
  }
  weave(THREE, cloth, 10, 4, hidden > free, (i, j) => {
    const { x, y, z } = rope(i / 10)
    const turn = (j / 4) * Math.PI * 2
    return { at: [x, y + 0.013 * Math.cos(turn), z + 0.013 * Math.sin(turn)], uv: [i * 0.7 + j * 0.25, HEM * 0.72 * (j / 4)], shade: 0.8 + 0.2 * Math.cos(turn), give: 0 }
  })
  // Its tassel: a knot, a neck and the threads.
  const knot = rope(0.52)
  weave(THREE, cloth, 2, 5, false, (i, j) => {
    const [down, wide] = TASSEL[i]
    const turn = (-j / 5) * Math.PI * 2
    return { at: [knot.x + wide * Math.cos(turn), knot.y + down, knot.z + 0.02 + wide * Math.sin(turn)], uv: [j * 0.8, i * 0.03], shade: 1 - 0.15 * (i % 2), give: 0 }
  })
}
const TASSEL = [[0.012, 0.004], [-0.022, 0.018], [-0.14, 0.024]] as const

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
 * The red curtain with a gold hem behind the stone of the arch, open in the middle as on a balcony: the left side is
 * gathered by a golden rope, the right one falls freely; the stone hides their tops and outer sides. It is made in
 * code to the measures of arch.glb, as one mesh of under 1000 triangles; the wind that lifts it is worked out by
 * the graphics chip alone.
 */
export function createDrape(THREE: Three, scene: ThreeModule.Object3D): Drape {
  const cloth: Cloth = { positions: [], uvs: [], colors: [], gives: [], alongs: [], indices: [] }

  const side = (rows: Rows, columns: number, folds: number, tieHeight?: number) => {
    const isLeft = rows[0][1] < 0
    const widest = Math.abs(rows[0][2] - rows[0][1])
    weave(THREE, cloth, rows.length - 1, columns, !isLeft, (i, j) => {
      const [y, hidden, free] = rows[i]
      const v = j / columns
      const width = Math.abs(free - hidden)
      /** 1 where the rope holds the cloth, 0 far from it. */
      const held = tieHeight === undefined ? 0 : Math.exp(-(((y - tieHeight) / 0.13) ** 2))
      const phase = v * folds * Math.PI * 2 + (1 - held) * 0.35 * Math.sin(y * 2.2 + v * 3) * (1 - v)
      // Flatter where the rope presses the folds together into a round bundle.
      const fold = FOLD * (1 - 0.65 * held) * (0.75 + 0.25 * (width / widest))
      const z = DEPTH + fold * (Math.cos(phase) + 0.3 * Math.cos(phase * 0.5 + 1)) + 0.045 * held * Math.sin(Math.PI * v)
      const x = hidden + (free - hidden) * v + (isLeft ? -1 : 1) * 0.3 * fold * Math.sin(phase) * (1 - v)
      const hem = Math.min(HEM_WIDTH, width * 0.2)
      const swing = tieHeight === undefined
        ? 0.03 * Math.sin((Math.PI * 0.85 * (2.5 - y)) / 2.5)
        : 0.035 * (1 - held) * (y > tieHeight ? Math.sin((Math.PI * (2.5 - y)) / (2.5 - tieHeight)) : 0.5)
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

  const [, hidden, free] = TIED.find(([y]) => y === TIE_HEIGHT) ?? TIED[0]
  tie(THREE, cloth, hidden, free, TIE_HEIGHT, DEPTH)
  return hang(THREE, scene, cloth, paintCloth(512, HEM))
}

/**
 * The curtain of the Inventory, after the user's drawing: lines along its folds (metres), from the stone (first) to the
 * free edge (last). They fall slanting from the top left to the right column, where the rope holds them, and hang loose below.
 */
const SLANTING = [
  [[0, 2.06], [0.15, 2.01], [0.42, 1.86], [0.6, 1.55], [0.64, 1.1], [0.625, 0.55], [0.63, 0.38], [0.635, 0.2], [0.64, 0.05]],
  [[-0.24, 1.97], [-0.127, 1.85], [0.18, 1.55], [0.45, 1.28], [0.575, 0.95], [0.575, 0.54], [0.565, 0.38], [0.56, 0.2], [0.56, 0.05]],
  [[-0.42, 1.78], [-0.2, 1.52], [0.09, 1.24], [0.35, 1.01], [0.5, 0.8], [0.525, 0.53], [0.505, 0.37], [0.495, 0.2], [0.49, 0.05]],
  [[-0.66, 1.66], [-0.449, 1.42], [-0.157, 1.12], [0.171, 0.84], [0.39, 0.665], [0.475, 0.52], [0.45, 0.36], [0.43, 0.2], [0.425, 0.05]],
] as const
/** The point of these lines where the rope is. */
const SLANTING_TIE = 5
/** Between the ends of the shelves (-0.17) and the night sky (nicheSky.ts). */
const SLANTING_DEPTH = -0.235
const SLANTING_FOLDS = 5
/** The lights of the Inventory are brighter: to the eye it is the same wine red as in the arch. */
const SLANTING_RED = '#8a2b36'

/** The curtain behind the shelves of the first window of the Inventory: the same cloth, hem, rope and wind as in the arch, under 1000 triangles. */
export function createSlantingDrape(THREE: Three, parent: ThreeModule.Object3D): Drape {
  const cloth: Cloth = { positions: [], uvs: [], colors: [], gives: [], alongs: [], indices: [] }
  const rows = 18
  const columns = 24
  const curveOf = (points: readonly (readonly [number, number])[]) => new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const lines = SLANTING.map(curveOf)
  const last = SLANTING[0].length - 1
  const across = Array.from({ length: rows + 1 }, (_, i) => curveOf(lines.map((line) => line.getPoint(i / rows).toArray())))
  const lengths = across.map((curve) => curve.getLength())
  const widest = Math.max(...lengths)
  let run = 0
  const runs = across.map((_, i) => (run += i ? lines[2].getPoint(i / rows).distanceTo(lines[2].getPoint((i - 1) / rows)) : 0))
  weave(THREE, cloth, rows, columns, true, (i, j) => {
    const v = j / columns
    const { x, y } = across[i].getPoint(v)
    const place = (i / rows) * last
    const held = Math.exp(-(((place - SLANTING_TIE) / 0.7) ** 2))
    const width = lengths[i]
    const phase = v * SLANTING_FOLDS * Math.PI * 2 + (1 - held) * 0.5 * Math.sin(place * 0.9 + v * 4) * (1 - v)
    const fold = FOLD * (1 - 0.65 * held) * (0.7 + 0.3 * (width / widest))
    const swing = place < SLANTING_TIE ? Math.sin((Math.PI * place) / SLANTING_TIE) : 0.5
    return {
      at: [x, y, SLANTING_DEPTH + fold * (Math.cos(phase) + 0.3 * Math.cos(phase * 0.5 + 1)) + 0.03 * held * Math.sin(Math.PI * v)],
      uv: [runs[i] * 17, Math.min(((1 - v) * width * HEM) / Math.min(HEM_WIDTH, width * 0.2), 0.97)],
      shade: (0.4 + 0.6 * (0.5 + 0.5 * Math.cos(phase))) * (1 - 0.2 * held),
      give: 0.014 * v * (1 - held) * swing,
    }
  })
  const [hidden, height] = SLANTING[0][SLANTING_TIE]
  tie(THREE, cloth, hidden, SLANTING[3][SLANTING_TIE][0], height - 0.02, SLANTING_DEPTH)
  return hang(THREE, parent, cloth, paintCloth(512, HEM, SLANTING_RED))
}
