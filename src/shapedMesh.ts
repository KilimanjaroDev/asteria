import type * as Three from 'three'

type ThreeModule = typeof import('three')

/** Shape keys the player sets; all others belong to the animation. */
const LOOK_KEY = /^(body|face)_/
const WEIGHT_TRACK = '.morphTargetInfluences'

/** With more keys than this on the move the whole shape is worked out anew. */
const MOVING_KEYS = 8

/** The vertices one shape key moves, and by how much. */
type Offsets = { vertices: Uint32Array; moves: Float32Array }

/**
 * Takes the body and face shape keys off the graphics card and returns a
 * function that shapes the meshes itself when the look changes.
 *
 * There are about ninety such keys, too many to blend for every vertex in
 * every frame, and this way the surface normals can follow the new shape, so
 * the light falls on a wider nose or a longer chin as it should. The keys the
 * clips animate (blink, smile) stay with the mesh, and the clips are trimmed
 * to match.
 */
export function createShaper(
  THREE: ThreeModule,
  meshes: readonly Three.Mesh[],
  clips: readonly Three.AnimationClip[],
  /** The mesh whose normals matter: the skin. */
  skinMesh: Three.Mesh,
  /** Has the last word on each new shape, before its light is worked out. */
  finish?: (positions: Float32Array) => void,
) {
  const shaped = meshes.map((mesh) => {
    const geometry = mesh.geometry
    const targets = geometry.morphAttributes.position ?? []
    const keys = new Map<string, Offsets>()
    const keptIndices: number[] = []
    const keptDictionary: Record<string, number> = {}

    for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {}).sort(([, a], [, b]) => a - b)) {
      const target = targets[index]
      if (!target) continue
      if (!LOOK_KEY.test(name)) {
        keptDictionary[name] = keptIndices.length
        keptIndices.push(index)
        continue
      }
      const vertices: number[] = []
      const moves: number[] = []
      for (let vertex = 0; vertex < target.count; vertex++) {
        const x = target.getX(vertex)
        const y = target.getY(vertex)
        const z = target.getZ(vertex)
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-6) continue
        vertices.push(vertex)
        moves.push(x, y, z)
      }
      keys.set(name, { vertices: Uint32Array.from(vertices), moves: Float32Array.from(moves) })
    }

    const oldCount = targets.length
    if (keptIndices.length > 0) {
      geometry.morphAttributes.position = keptIndices.map((index) => targets[index])
      mesh.morphTargetDictionary = keptDictionary
      mesh.morphTargetInfluences = keptIndices.map(() => 0)
    } else {
      geometry.morphAttributes = {}
      mesh.morphTargetDictionary = undefined
      mesh.morphTargetInfluences = undefined
    }

    for (const clip of clips) {
      clip.tracks = clip.tracks.filter((track) => {
        if (track.name !== mesh.name + WEIGHT_TRACK && track.name !== mesh.uuid + WEIGHT_TRACK) return true
        if (keptIndices.length === 0) return false
        const frames = track.times.length
        const values = new Float32Array(frames * keptIndices.length)
        for (let frame = 0; frame < frames; frame++) {
          keptIndices.forEach((index, kept) => {
            values[frame * keptIndices.length + kept] = track.values[frame * oldCount + index]
          })
        }
        track.values = values
        return true
      })
    }

    const position = geometry.attributes.position
    const rest = new Float32Array(position.count * 3)
    for (let vertex = 0; vertex < position.count; vertex++) {
      rest[vertex * 3] = position.getX(vertex)
      rest[vertex * 3 + 1] = position.getY(vertex)
      rest[vertex * 3 + 2] = position.getZ(vertex)
    }
    const live = new THREE.BufferAttribute(rest.slice(), 3)
    live.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', live)
    const updateNormals = mesh === skinMesh ? createNormals(THREE, geometry, rest) : undefined
    // A wobble moves only a few keys: the shape that the others make is kept, and only those few are added.
    return { keys, settled: rest.slice(), settledKeys: new Map<string, number>(), last: new Map<string, number>(), rest, live, updateNormals }
  })

  function add(positions: Float32Array, { vertices, moves }: Offsets, strength: number) {
    for (let i = 0, from = 0; i < vertices.length; i += 1, from += 3) {
      const to = vertices[i] * 3
      positions[to] += moves[from] * strength
      positions[to + 1] += moves[from + 1] * strength
      positions[to + 2] += moves[from + 2] * strength
    }
  }

  /** `sway`: how far the body is on its way to the shape of `prepareSway`, if it only sways. */
  function applyShape(strengths: Record<string, number>, sway?: number) {
    for (const { keys, settled, settledKeys, last, rest, live, updateNormals } of shaped) {
      if (keys.size === 0) continue
      const positions = live.array as Float32Array
      const moving: string[] = []
      let isSettled = true
      let hasChanged = false
      for (const name of keys.keys()) {
        const strength = strengths[name] ?? 0
        const kept = settledKeys.get(name)
        if (strength !== last.get(name)) hasChanged = true
        if (strength === last.get(name) && (kept !== undefined || strength === 0)) {
          if (kept !== undefined && kept !== strength) isSettled = false
        } else {
          moving.push(name)
          if (kept !== undefined) isSettled = false
        }
        last.set(name, strength)
      }
      if (!hasChanged) continue
      if (!isSettled || moving.length > MOVING_KEYS) {
        settled.set(rest)
        settledKeys.clear()
        for (const [name, key] of keys) {
          if (moving.length <= MOVING_KEYS && moving.includes(name)) continue
          const strength = strengths[name] ?? 0
          settledKeys.set(name, strength)
          if (strength !== 0) add(settled, key, strength)
        }
      }
      positions.set(settled)
      for (const name of moving) {
        const key = keys.get(name)
        const strength = strengths[name] ?? 0
        if (key && strength !== 0 && !settledKeys.has(name)) add(positions, key, strength)
      }
      finish?.(positions)
      live.needsUpdate = true
      if (sway === undefined) updateNormals?.full(positions)
      else updateNormals?.sway(sway)
    }
  }

  /**
   * Working out the normals is most of the cost of a shape. So while the body rests, they are worked out for
   * one shape of its sway too, and all the others are mixed from the two. Returns the skin in that shape.
   */
  function prepareSway(strengths: Record<string, number>) {
    const skin = shaped.find(({ updateNormals }) => updateNormals)
    if (!skin) return undefined
    const positions = skin.rest.slice()
    for (const [name, key] of skin.keys) {
      const strength = strengths[name] ?? 0
      if (strength !== 0) add(positions, key, strength)
    }
    finish?.(positions)
    skin.updateNormals?.prepareSway(positions)
    return positions
  }

  /** The next shape is worked out anew even if it is the same: for when `finish` has changed. */
  function forget() {
    for (const { last } of shaped) last.clear()
  }

  return Object.assign(applyShape, { prepareSway, forget })
}

/**
 * Keeps a mesh's normals true to its shape. The model's own normals stay the
 * reference: only the change against the rest shape is added to them.
 */
function createNormals(THREE: ThreeModule, geometry: Three.BufferGeometry, rest: Float32Array) {
  const own = geometry.attributes.normal
  if (!geometry.index || !own) return undefined
  const corners = geometry.index.array
  const count = own.count

  // Vertices are doubled along texture seams; treat each set as one point.
  const points = new Uint32Array(count)
  const seen = new Map<string, number>()
  for (let vertex = 0; vertex < count; vertex++) {
    const place = `${rest[vertex * 3].toFixed(6)},${rest[vertex * 3 + 1].toFixed(6)},${rest[vertex * 3 + 2].toFixed(6)}`
    const point = seen.get(place) ?? vertex
    seen.set(place, point)
    points[vertex] = point
  }

  function surfaceNormals(positions: ArrayLike<number>, sums: Float32Array) {
    sums.fill(0)
    for (let i = 0; i < corners.length; i += 3) {
      const a = corners[i] * 3
      const b = corners[i + 1] * 3
      const c = corners[i + 2] * 3
      const abx = positions[b] - positions[a]
      const aby = positions[b + 1] - positions[a + 1]
      const abz = positions[b + 2] - positions[a + 2]
      const acx = positions[c] - positions[a]
      const acy = positions[c + 1] - positions[a + 1]
      const acz = positions[c + 2] - positions[a + 2]
      const x = aby * acz - abz * acy
      const y = abz * acx - abx * acz
      const z = abx * acy - aby * acx
      for (let corner = i; corner < i + 3; corner++) {
        const point = points[corners[corner]] * 3
        sums[point] += x
        sums[point + 1] += y
        sums[point + 2] += z
      }
    }
    for (let i = 0; i < sums.length; i += 3) {
      const length = Math.sqrt(sums[i] ** 2 + sums[i + 1] ** 2 + sums[i + 2] ** 2) || 1
      sums[i] /= length
      sums[i + 1] /= length
      sums[i + 2] /= length
    }
    return sums
  }

  const restSurface = surfaceNormals(rest, new Float32Array(count * 3))
  const surface = new Float32Array(count * 3)
  const restNormals = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex++) {
    restNormals[vertex * 3] = own.getX(vertex)
    restNormals[vertex * 3 + 1] = own.getY(vertex)
    restNormals[vertex * 3 + 2] = own.getZ(vertex)
  }
  const normals = restNormals.slice()
  const live = new THREE.BufferAttribute(normals, 3)
  live.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('normal', live)

  function workOut(positions: ArrayLike<number>, normals: Float32Array) {
    surfaceNormals(positions, surface)
    for (let vertex = 0; vertex < count; vertex++) {
      const to = vertex * 3
      const point = points[vertex] * 3
      const x = restNormals[to] + surface[point] - restSurface[point]
      const y = restNormals[to + 1] + surface[point + 1] - restSurface[point + 1]
      const z = restNormals[to + 2] + surface[point + 2] - restSurface[point + 2]
      const length = Math.sqrt(x * x + y * y + z * z) || 1
      normals[to] = x / length
      normals[to + 1] = y / length
      normals[to + 2] = z / length
    }
  }

  let resting: Float32Array | undefined
  let change: Float32Array | undefined
  return {
    full(positions: ArrayLike<number>) {
      workOut(positions, normals)
      live.needsUpdate = true
    },
    /** Call while the mesh rests. */
    prepareSway(positions: ArrayLike<number>) {
      resting = normals.slice()
      change ??= new Float32Array(normals.length)
      workOut(positions, change)
      for (let i = 0; i < change.length; i++) change[i] -= resting[i]
    },
    /** The shader brings them to their full length. */
    sway(amount: number) {
      if (!resting || !change) return
      for (let i = 0; i < normals.length; i++) normals[i] = resting[i] + change[i] * amount
      live.needsUpdate = true
    },
  }
}
