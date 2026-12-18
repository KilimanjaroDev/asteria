import type * as ThreeModule from 'three'

type Three = typeof ThreeModule
type Vector = ThreeModule.Vector3

/**
 * Ivy on the stones: on the arch, and on the wardrobe of the Inventory.
 *
 * It is grown in code over the loaded stones, so there is no file to download,
 * and each plant is one mesh of fewer than 3000 triangles: one draw call. The leaves are cut as
 * geometry, not as see-through pictures, which phones draw slowly. The wind is worked out
 * by the graphics chip alone.
 */
export type Ivy = {
  /** Moves the wind on; without it the leaves stand still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** A point on the front of the stones (x, y), or one in the air or on the floor (x, y, z), in metres. */
type Point = readonly [number, number] | readonly [number, number, number]

type Strand = {
  path: readonly Point[]
  /** Pieces the stem is drawn in, two triangles each. */
  pieces: number
  /** Metres across the stem at its root; it thins out towards the tip. */
  thickness: number
  /** Grown leaves (8 triangles) and young ones (4 triangles). */
  grown: number
  young: number
  /** Metres the leaves spread to each side of the stem, and how thick the foliage is. */
  spread: number
  depth: number
  /** Share of the strand at its tip that is young and light. */
  fresh: number
}

/** A plant: where it grows, and how. */
type Plant = {
  strands: readonly Strand[]
  /** Size of the leaves; 1 on the arch. */
  leafSize: number
  /** Depth in metres that the ivy never sinks behind: over a hollow it hangs in the air. */
  behind: number
}

/**
 * Thick over the left column, with thin shoots running out over the arch, the wall
 * and the floor, and about a third as much on the side of the torch.
 */
const ARCH_STRANDS: readonly Strand[] = [
  // Three stems wind round each other up the left column.
  {
    path: [[-0.6, 0.02], [-0.63, 0.2], [-0.6, 0.36], [-0.655, 0.55], [-0.57, 0.78], [-0.63, 1.02], [-0.565, 1.26], [-0.62, 1.46], [-0.58, 1.6]],
    pieces: 20, thickness: 0.017, grown: 70, young: 24, spread: 0.075, depth: 0.06, fresh: 0,
  },
  {
    path: [[-0.54, 0.02], [-0.57, 0.22], [-0.64, 0.42], [-0.565, 0.62], [-0.64, 0.86], [-0.57, 1.1], [-0.64, 1.34], [-0.57, 1.52], [-0.6, 1.66]],
    pieces: 20, thickness: 0.014, grown: 63, young: 22, spread: 0.07, depth: 0.065, fresh: 0,
  },
  // Out over the arch, the longest one nearly to its top.
  {
    path: [[-0.6, 1.5], [-0.62, 1.68], [-0.56, 1.84], [-0.47, 1.98], [-0.4, 2.1], [-0.33, 2.2], [-0.24, 2.29], [-0.14, 2.35], [-0.05, 2.385]],
    pieces: 18, thickness: 0.011, grown: 18, young: 30, spread: 0.034, depth: 0.028, fresh: 0.45,
  },
  {
    path: [[-0.57, 1.52], [-0.5, 1.65], [-0.5, 1.8], [-0.43, 1.94], [-0.36, 2.04], [-0.27, 2.1], [-0.17, 2.13]],
    pieces: 14, thickness: 0.009, grown: 13, young: 22, spread: 0.03, depth: 0.026, fresh: 0.45,
  },
  {
    path: [[-0.63, 1.5], [-0.57, 1.64], [-0.6, 1.8], [-0.585, 1.92], [-0.55, 2.04]],
    pieces: 10, thickness: 0.008, grown: 8, young: 15, spread: 0.03, depth: 0.026, fresh: 0.5,
  },
  // Along the foot of the wall, out of the picture.
  {
    path: [[-0.62, 0.34], [-0.7, 0.3], [-0.78, 0.235], [-0.88, 0.215], [-1.02, 0.2]],
    pieces: 10, thickness: 0.009, grown: 9, young: 13, spread: 0.03, depth: 0.02, fresh: 0.3,
  },
  // Down to the floor and out over it.
  {
    path: [[-0.58, 0.34], [-0.545, 0.2], [-0.53, 0.07], [-0.5, 0.008, -0.27], [-0.45, 0.008, -0.17], [-0.4, 0.008, -0.1], [-0.31, 0.008, -0.05]],
    pieces: 13, thickness: 0.009, grown: 12, young: 16, spread: 0.032, depth: 0.018, fresh: 0.4,
  },
  // The side of the torch: one thin stem with a loop.
  {
    path: [[0.57, 0.36], [0.56, 0.5], [0.6, 0.64], [0.57, 0.78], [0.6, 0.95], [0.63, 1.12], [0.585, 1.3], [0.565, 1.44], [0.6, 1.6], [0.545, 1.76]],
    pieces: 20, thickness: 0.01, grown: 42, young: 32, spread: 0.04, depth: 0.032, fresh: 0.25,
  },
  {
    path: [[0.57, 0.62], [0.66, 0.68], [0.69, 0.8], [0.69, 0.95], [0.64, 1.1]],
    pieces: 9, thickness: 0.007, grown: 7, young: 14, spread: 0.028, depth: 0.022, fresh: 0.4,
  },
]

/**
 * One long garland along the cornice, which sags before the large middle niche, with shoots
 * down the columns and over the foot. Both windows of the Inventory have it. The niches stay free.
 */
const WARDROBE_STRANDS: readonly Strand[] = [
  {
    path: [
      [-0.655, 1.49], [-0.64, 1.585], [-0.54, 1.625], [-0.41, 1.54], [-0.32, 1.555], [-0.265, 1.625], [-0.15, 1.57], [-0.08, 1.53], [-0.035, 1.575],
      [0.07, 1.455], [0.17, 1.355], [0.243, 1.395], [0.277, 1.55], [0.32, 1.61], [0.38, 1.546], [0.447, 1.592], [0.505, 1.546], [0.565, 1.58], [0.67, 1.53],
    ],
    pieces: 46, thickness: 0.01, grown: 84, young: 74, spread: 0.034, depth: 0.026, fresh: 0,
  },
  // Round the left column: it comes out in front four times and goes behind the stone between.
  {
    path: [[-0.65, 1.5], [-0.58, 1.42], [-0.57, 1.32], [-0.615, 1.26], [-0.645, 1.19]],
    pieces: 8, thickness: 0.008, grown: 9, young: 9, spread: 0.022, depth: 0.018, fresh: 0,
  },
  {
    path: [[-0.565, 1.06], [-0.605, 0.97], [-0.645, 0.87]],
    pieces: 5, thickness: 0.008, grown: 6, young: 6, spread: 0.02, depth: 0.018, fresh: 0,
  },
  {
    path: [[-0.565, 0.74], [-0.62, 0.66], [-0.645, 0.59], [-0.62, 0.45]],
    pieces: 6, thickness: 0.009, grown: 8, young: 7, spread: 0.022, depth: 0.018, fresh: 0,
  },
  {
    path: [[-0.565, 0.36], [-0.58, 0.26], [-0.65, 0.14]],
    pieces: 5, thickness: 0.01, grown: 8, young: 6, spread: 0.026, depth: 0.02, fresh: 0,
  },
  // Down the right column, to a young tip.
  {
    path: [[0.66, 1.53], [0.665, 1.46], [0.615, 1.38], [0.625, 1.3], [0.675, 1.22], [0.655, 1.07], [0.59, 0.97], [0.625, 0.885]],
    pieces: 15, thickness: 0.008, grown: 19, young: 22, spread: 0.026, depth: 0.02, fresh: 0.35,
  },
  // Along the foot.
  {
    path: [[-0.56, 0.3], [-0.545, 0.18], [-0.5, 0.12], [-0.385, 0.117], [-0.256, 0.065], [-0.165, 0.12], [-0.097, 0.117], [-0.03, 0.075], [0.04, 0.07], [0.124, 0.125], [0.209, 0.114]],
    pieces: 20, thickness: 0.009, grown: 25, young: 29, spread: 0.026, depth: 0.02, fresh: 0.3,
  },
  {
    path: [[-0.55, 0.22], [-0.505, 0.195], [-0.45, 0.2], [-0.368, 0.14]],
    pieces: 5, thickness: 0.006, grown: 5, young: 9, spread: 0.02, depth: 0.016, fresh: 0.4,
  },
]

/** Only on the first window, which has gables and niches. */
const WARDROBE_OWN_STRANDS: readonly Strand[] = [
  // Up into the right gable.
  {
    path: [[0.325, 1.6], [0.36, 1.7], [0.335, 1.83], [0.378, 1.94], [0.4, 2.03]],
    pieces: 9, thickness: 0.007, grown: 8, young: 16, spread: 0.024, depth: 0.018, fresh: 0.5,
  },
  // Up the post beside the middle niches, with a shoot along their shelf.
  {
    path: [[-0.148, 0.11], [-0.2, 0.215], [-0.265, 0.315], [-0.225, 0.43], [-0.188, 0.53], [-0.192, 0.63], [-0.18, 0.78], [-0.222, 0.885]],
    pieces: 15, thickness: 0.009, grown: 21, young: 23, spread: 0.024, depth: 0.02, fresh: 0.3,
  },
  {
    path: [[-0.192, 0.615], [-0.13, 0.64], [-0.063, 0.615], [0.005, 0.62], [0.09, 0.64]],
    pieces: 7, thickness: 0.006, grown: 5, young: 13, spread: 0.018, depth: 0.014, fresh: 0.5,
  },
]

const PLANTS = {
  arch: { strands: ARCH_STRANDS, leafSize: 1, behind: -Infinity },
  wardrobe: { strands: WARDROBE_STRANDS, leafSize: 0.74, behind: 0.03 },
  wardrobeOwn: { strands: WARDROBE_OWN_STRANDS, leafSize: 0.74, behind: 0.03 },
} as const satisfies Record<string, Plant>

/** Outline of the right half of a leaf one metre long, from the stalk to the tip: across, along, and out of the leaf. */
const GROWN_HALF = [[0.36, -0.1, -0.07], [0.32, 0.18, 0.03], [0.6, 0.43, -0.1], [0.255, 0.51, 0.04]] as const
const YOUNG_HALF = [[0.43, 0.14, -0.06], [0.23, 0.42, 0.04]] as const
const STALK = [0, 0.06, -0.02] as const
const TIP = [0, 1, -0.16] as const
/** Corners of the triangles of a half: 0 is the stalk, 1 the tip, the rest is the outline. */
const GROWN_TRIANGLES = [0, 2, 3, 0, 3, 5, 3, 4, 5, 0, 5, 1] as const
const YOUNG_TRIANGLES = [0, 2, 3, 0, 3, 1] as const

/** Metres from stalk to tip. */
const GROWN_LENGTH = [0.06, 0.092] as const
const YOUNG_LENGTH = [0.032, 0.056] as const

/** Deep in the foliage, on top of it, and at the young tips. */
const SHADE_COLOR = '#2b4419'
const LEAF_COLOR = '#6b9440'
const FRESH_COLOR = '#b3d069'
const STEM_COLOR = '#5c4c34'

/** Size of a cell of the measured stone front, in metres, and the part of the stones it covers. */
const CELL = 0.01
const LEFT = -1.3
const COLUMNS = 260
const ROWS = 260
/** Cells round a point that its stone is looked for in: the ivy lies over grooves, not in them. */
const REACH = 2

const WIND = /* glsl */ `
uniform float windTime;
/** Metres the point can flutter, the beat of its leaf, and metres its shoot can sway. */
attribute vec3 wind;`

const WIND_MOVE = /* glsl */ `
#include <begin_vertex>
{
  // Gusts cross the stones, so now one place stirs and now another.
  float gust = sin(position.x * 2.3 + position.y * 1.6 - windTime * 0.8) + 0.7 * sin(position.y * 3.1 - position.x + windTime * 0.47);
  gust = smoothstep(-0.1, 1.5, gust);
  float beat = 0.7 * sin(windTime * (2.2 + fract(wind.y) * 1.8) + wind.y) + 0.3 * sin(windTime * 5.7 + wind.y * 2.0);
  // Sideways as well as out of the stone: the player sees the stones from the front.
  transformed += (normal * 0.7 + vec3(0.8, 0.3, 0.0)) * wind.x * beat * (0.15 + 0.85 * gust);
  transformed.x += wind.z * (sin(windTime * 1.1 + position.y * 2.0) * (0.3 + gust));
}`

/** Repeatable random numbers, so the ivy is the same every time. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

/** How far forward the stones come at each place, seen from the front. */
function measureFront(THREE: Three, stones: ThreeModule.Object3D, behind: number) {
  const front = new Float32Array(COLUMNS * ROWS).fill(-Infinity)
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const
  stones.updateMatrixWorld(true)
  stones.traverse((object) => {
    // The steps lie in front of the wall, so they would pull the foot of the ivy forward.
    if (!(object instanceof THREE.Mesh) || object.name === 'Platform') return
    const geometry = object.geometry as ThreeModule.BufferGeometry
    const position = geometry.attributes.position
    const index = geometry.index
    const count = index ? index.count : position.count
    for (let i = 0; i < count; i += 3) {
      corners.forEach((corner, k) => {
        corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(object.matrixWorld)
        corner.x = (corner.x - LEFT) / CELL
        corner.y /= CELL
      })
      const [a, b, c] = corners
      const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
      if (Math.abs(area) < 1e-6) continue
      const right = Math.min(COLUMNS - 1, Math.floor(Math.max(a.x, b.x, c.x)))
      const top = Math.min(ROWS - 1, Math.floor(Math.max(a.y, b.y, c.y)))
      for (let y = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))); y <= top; y += 1) {
        for (let x = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))); x <= right; x += 1) {
          const v = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area
          const w = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area
          if (v < 0 || w < 0 || v + w > 1) continue
          const depth = a.z + v * (b.z - a.z) + w * (c.z - a.z)
          if (depth > front[y * COLUMNS + x]) front[y * COLUMNS + x] = depth
        }
      }
    }
  })

  /** The stone nearest to the player round a place. */
  return (x: number, y: number) => {
    const column = Math.round((x - LEFT) / CELL)
    const row = Math.round(y / CELL)
    for (let reach = REACH; reach < 12; reach += 2) {
      let depth = -Infinity
      for (let j = Math.max(0, row - reach); j <= Math.min(ROWS - 1, row + reach); j += 1) {
        for (let i = Math.max(0, column - reach); i <= Math.min(COLUMNS - 1, column + reach); i += 1) {
          depth = Math.max(depth, front[j * COLUMNS + i])
        }
      }
      if (depth > -Infinity) return Math.max(depth, behind)
    }
    return Math.max(-0.45, behind)
  }
}

/** Light veins on a pale leaf; the colour itself comes from the corners. */
function paintLeaf() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const at = (x: number, y: number) => [(0.5 + x * 0.8) * size, (1 - (y + 0.15) / 1.2) * size] as const
  const body = context.createRadialGradient(...at(0, 0.35), 0, ...at(0, 0.35), size * 0.6)
  body.addColorStop(0, '#c4c8c0')
  body.addColorStop(1, '#f4f6ee')
  context.fillStyle = body
  context.fillRect(0, 0, size, size)
  context.lineCap = 'round'
  context.strokeStyle = '#ffffff'
  for (const [x, y, width] of [[0, 1, 4], [0.5, 0.41, 3], [-0.5, 0.41, 3], [0.33, -0.07, 2.4], [-0.33, -0.07, 2.4]] as const) {
    // A dark line beside the vein makes it stand out.
    for (const [shift, style] of [[2.4, 'rgba(96, 108, 90, 0.6)'], [0, '#ffffff']] as const) {
      context.strokeStyle = style
      context.lineWidth = width
      context.beginPath()
      const [fromX, fromY] = at(0, 0.06)
      const [toX, toY] = at(x, y)
      context.moveTo(fromX + shift, fromY + shift)
      context.lineTo(toX + shift, toY + shift)
      context.stroke()
    }
  }
  return canvas
}

/** Grows ivy over `stones` and adds it to `parent`. The stones must already stand in their place. */
export function createIvy(THREE: Three, parent: ThreeModule.Object3D, stones: ThreeModule.Object3D, place: keyof typeof PLANTS): Ivy {
  const { strands, leafSize, behind }: Plant = PLANTS[place]
  const random = createRandom(11)
  const between = (from: number, to: number) => from + random() * (to - from)
  const frontAt = measureFront(THREE, stones, behind)

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const winds: number[] = []
  const indices: number[] = []
  function addCorner(position: Vector, normal: Vector, u: number, v: number, color: ThreeModule.Color, wind: readonly [number, number, number]) {
    positions.push(position.x, position.y, position.z)
    normals.push(normal.x, normal.y, normal.z)
    uvs.push(u, v)
    colors.push(color.r, color.g, color.b)
    winds.push(...wind)
    return positions.length / 3 - 1
  }

  const shadeColor = new THREE.Color(SHADE_COLOR)
  const leafColor = new THREE.Color(LEAF_COLOR)
  const freshColor = new THREE.Color(FRESH_COLOR)
  const stemColor = new THREE.Color(STEM_COLOR)

  /** `height`: 0 deep in the foliage, 1 on top of it. `freshness`: 0 an old leaf, 1 a new one. */
  function addLeaf(foot: Vector, facing: Vector, along: Vector, length: number, isGrown: boolean, height: number, freshness: number, sway: number) {
    const across = new THREE.Vector3().crossVectors(along, facing).normalize()
    const color = shadeColor.clone().lerp(leafColor, height).lerp(freshColor, freshness).multiplyScalar(between(0.82, 1.18))
    // Most leaves barely stir; a few are loose and flutter.
    const looseness = 0.06 + 0.5 * random() ** 3
    const phase = random() * 40
    const half = isGrown ? GROWN_HALF : YOUNG_HALF
    const triangles = isGrown ? GROWN_TRIANGLES : YOUNG_TRIANGLES
    const width = between(0.88, 1.08)

    function corner([x, y, z]: readonly [number, number, number], side: number) {
      const place = foot
        .clone()
        .addScaledVector(across, x * side * width * length)
        .addScaledVector(along, y * length)
        .addScaledVector(facing, z * length)
      // Rounded shading: the halves fall away from the middle rib.
      const normal = facing.clone().addScaledVector(across, x * side * 1.1).addScaledVector(along, (y - 0.3) * 0.45).normalize()
      const lever = Math.hypot(x, Math.max(y, 0)) * length * looseness
      return addCorner(place, normal, 0.5 + x * side * 0.8, (y + 0.15) / 1.2, color, [lever, phase, sway])
    }
    const stalk = corner(STALK, 1)
    const tip = corner(TIP, 1)
    for (const side of [1, -1]) {
      const corners = [stalk, tip, ...half.map((point) => corner(point, side))]
      for (let i = 0; i < triangles.length; i += 3) {
        const [a, b, c] = [corners[triangles[i]], corners[triangles[i + 1]], corners[triangles[i + 2]]]
        if (side > 0) indices.push(a, b, c)
        else indices.push(a, c, b)
      }
    }
  }

  for (const strand of strands) {
    const curve = new THREE.CatmullRomCurve3(
      strand.path.map(([x, y, z]) => new THREE.Vector3(x, y, z ?? frontAt(x, y))),
      false,
      'centripetal',
    )
    const floorFrom = strand.path.findIndex((point) => point.length === 3)
    /** Share of the strand from which on it lies on the floor. */
    const floorShare = floorFrom < 0 ? 2 : (floorFrom - 0.5) / (strand.path.length - 1)
    /** A point of the stem, laid on the stone. */
    function stemAt(share: number) {
      const point = curve.getPoint(share)
      if (share < floorShare) point.z = frontAt(point.x, point.y) + strand.thickness * 0.4
      return point
    }
    const swayAt = (share: number) => (strand.fresh > 0 ? 0.011 * share * share : 0)

    // The stem: a ribbon facing the player, shaded as if it were round.
    let previous: readonly [number, number] | undefined
    for (let piece = 0; piece <= strand.pieces; piece += 1) {
      const share = piece / strand.pieces
      const point = stemAt(share)
      const ahead = stemAt(Math.min(share + 0.02, 1)).sub(stemAt(Math.max(share - 0.02, 0)))
      const facing = new THREE.Vector3(0, share < floorShare ? 0 : 0.8, 1).normalize()
      const across = new THREE.Vector3().crossVectors(ahead, facing).normalize()
      const halfWidth = (strand.thickness / 2) * (1 - 0.7 * share)
      const [right, left] = [1, -1].map((side) =>
        addCorner(
          point.clone().addScaledVector(across, side * halfWidth),
          facing.clone().addScaledVector(across, side).normalize(),
          0.5,
          0.5,
          stemColor,
          [0, 0, swayAt(share)],
        ),
      )
      if (previous) indices.push(previous[0], right, left, previous[0], left, previous[1])
      previous = [right, left]
    }

    const total = strand.grown + strand.young
    for (let i = 0; i < total; i += 1) {
      // Grown and young leaves are mixed evenly, with the young ones nearer to the tip.
      const isGrown = Math.floor(((i + 1) * strand.grown) / total) > Math.floor((i * strand.grown) / total)
      const even = (i + random()) / total
      const share = Math.min(isGrown || !strand.fresh ? even : even ** 0.8, 1)
      const isOnFloor = share >= floorShare
      const stem = stemAt(share)
      const side = random() < 0.5 ? -1 : 1
      const aside = side * strand.spread * random() ** 0.7
      const height = random()
      const taper = strand.fresh ? 1 - 0.35 * share : 1
      const [shortest, longest] = isGrown ? GROWN_LENGTH : YOUNG_LENGTH
      const length = between(shortest, longest) * taper * leafSize

      const ahead = stemAt(Math.min(share + 0.02, 1)).sub(stemAt(Math.max(share - 0.02, 0))).normalize()
      const foot = stem.clone()
      const facing = new THREE.Vector3()
      const along = new THREE.Vector3()
      if (isOnFloor) {
        foot.x += aside * 0.5
        foot.z += aside
        foot.y += 0.012 + height * strand.depth
        facing.set(between(-0.3, 0.3), 0.8, between(0.5, 0.9)).normalize()
        along.copy(ahead).add(new THREE.Vector3(side * between(0.2, 0.9), 0, between(0, 0.7)))
      } else {
        foot.x += -ahead.y * aside
        foot.y += ahead.x * aside
        // Round the column the foliage turns with the stone, but always shows its face.
        const slope = THREE.MathUtils.clamp((frontAt(foot.x - 0.03, foot.y) - frontAt(foot.x + 0.03, foot.y)) / 0.06, -0.7, 0.7)
        foot.z = Math.max(frontAt(foot.x, foot.y), stem.z - 0.05) + 0.012 + height * strand.depth
        facing.set(slope + between(-0.4, 0.4), between(0, 0.6), 1).normalize()
        // Leaves hang, turned outwards from their stem.
        along.set(side * between(0, 1.1) + ahead.x * 0.35, -1 + ahead.y * 0.25 + between(0, 0.5), 0)
      }
      along.addScaledVector(facing, -along.dot(facing)).normalize()

      const tipShare = strand.fresh ? THREE.MathUtils.smoothstep(share, 1 - strand.fresh, 1) : 0
      const freshness = Math.min(tipShare * 0.75 + (isGrown ? 0 : 0.22) * height + (random() < 0.08 ? 0.3 : 0), 1)
      addLeaf(foot, facing, along, length, isGrown, 0.15 + 0.85 * height, freshness, swayAt(share))
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('wind', new THREE.Float32BufferAttribute(winds, 3))
  geometry.setIndex(indices)

  const texture = new THREE.CanvasTexture(paintLeaf())
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.58, shadowSide: THREE.DoubleSide })
  const windTime = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime
    shader.vertexShader = `${WIND}\n${shader.vertexShader.replace('#include <begin_vertex>', WIND_MOVE)}`
  }

  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'Ivy'
  // The leaves shade the stone and each other. Their shadows stand still: the wind is too light to miss it.
  mesh.castShadow = true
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
