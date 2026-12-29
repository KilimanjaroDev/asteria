import type * as ThreeModule from 'three'

/** The upper edge of the boots: what the trousers are tucked into. */
export type Rim = {
  /** The points of the edge, once round each leg: the left one (+X), then the right one. */
  rim: readonly [readonly number[], readonly number[]]
  /** Height of the edge in the rest shape, metres. */
  rimHeight: number
  /** How far the middle of the leg moves inwards and forwards for each metre above the edge. */
  legSlope: readonly [number, number]
  /** The points of the boots in their present shape. */
  positions: () => ArrayLike<number>
}

/** Metres above the edge over which the cloth is gathered. */
const GATHER = 0.16
/** Metres under the edge where the cloth ends, drawn up inside, and the share of the opening it is left with there. */
const DRAW_IN = 0.05
const INSIDE = 0.7
/** Metres kept between the cloth and the edge: the thickness of the leather. */
const GAP = 0.007
/** Directions round the leg in which the edge is measured. */
const DIRECTIONS = 32

/**
 * Loose trousers worn in tall boots: under the edge the cloth is drawn in out of sight, and over it it swells back
 * to its own width in a soft roll. It follows the edge of the boots, so it fits every build.
 */
export function createTuck() {
  let boots: Rim | undefined
  // Read in every frame while the body wobbles, so all of it stays in plain lists.
  const middle = new Float64Array(4)
  const reach = new Float64Array(2 * (DIRECTIONS + 1))

  function readRim({ rim, positions }: Rim) {
    const place = positions()
    for (let leg = 0; leg < 2; leg += 1) {
      const points = rim[leg]
      let x = 0
      let z = 0
      for (const point of points) {
        x += place[point * 3] / points.length
        z += place[point * 3 + 2] / points.length
      }
      middle[leg * 2] = x
      middle[leg * 2 + 1] = z
      const from = leg * (DIRECTIONS + 1)
      for (let i = 0; i < DIRECTIONS; i += 1) {
        const angle = (i / DIRECTIONS) * 2 * Math.PI - Math.PI
        const dx = Math.cos(angle)
        const dz = Math.sin(angle)
        // Where the ray from the middle crosses the edge.
        let far = 0
        for (let k = 0; k < points.length; k += 1) {
          const a = points[k] * 3
          const b = points[(k + 1) % points.length] * 3
          const ax = place[a] - x
          const az = place[a + 2] - z
          const ex = place[b] - x - ax
          const ez = place[b + 2] - z - az
          const cross = dx * ez - dz * ex
          if (Math.abs(cross) < 1e-9) continue
          const along = (dx * az - dz * ax) / -cross
          const out = (ax * ez - az * ex) / cross
          if (along >= -0.001 && along <= 1.001 && out > far) far = out
        }
        reach[from + i] = far - GAP
      }
      reach[from + DIRECTIONS] = reach[from]
    }
  }

  return {
    /** The boots that are on, if any. */
    into(next: Rim | undefined) {
      boots = next
    },
    /** Takes the trousers in their rest shape; what it returns tucks them in, whatever shape they have. */
    follow(position: ThreeModule.BufferAttribute | ThreeModule.InterleavedBufferAttribute) {
      const rest = Float32Array.from({ length: position.count }, (_, vertex) => position.getY(vertex))
      const isRight = Uint8Array.from({ length: position.count }, (_, vertex) => Number(position.getX(vertex) < 0))
      return (positions: Float32Array) => {
        if (!boots) return
        readRim(boots)
        const { rimHeight, legSlope } = boots
        for (let vertex = 0; vertex < rest.length; vertex += 1) {
          const over = rest[vertex] - rimHeight
          if (over >= GATHER) continue
          const leg = isRight[vertex]
          const side = leg ? -1 : 1
          const up = Math.max(over, 0)
          const at = vertex * 3
          const x = middle[leg * 2] + side * legSlope[0] * up
          const z = middle[leg * 2 + 1] + legSlope[1] * up
          const dx = positions[at] - x
          const dz = positions[at + 2] - z
          const far = Math.sqrt(dx * dx + dz * dz)
          const turn = ((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * DIRECTIONS
          const cell = Math.min(Math.floor(turn), DIRECTIONS - 1)
          const from = leg * (DIRECTIONS + 1) + cell
          let room = reach[from] + (reach[from + 1] - reach[from]) * (turn - cell)
          if (over < 0) room *= 1 - (1 - INSIDE) * Math.min(-over / DRAW_IN, 1)
          if (over < -DRAW_IN) positions[at + 1] -= over + DRAW_IN
          if (far <= room) continue
          // Quickly out at first, then gently into the free cloth.
          const free = 1 - (1 - up / GATHER) ** 1.8
          const scale = (room + (far - room) * free) / far
          positions[at] = x + dx * scale
          positions[at + 2] = z + dz * scale
        }
      }
    },
  }
}
