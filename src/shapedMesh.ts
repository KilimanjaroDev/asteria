import type * as Three from 'three'

type ThreeModule = typeof import('three')

/** Shape keys the player sets; all others belong to the animation. */
const LOOK_KEY = /^(body|face)_/
const WEIGHT_TRACK = '.morphTargetInfluences'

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
    return { keys, rest, live, updateNormals }
  })

  return function applyShape(strengths: Record<string, number>) {
    for (const { keys, rest, live, updateNormals } of shaped) {
      if (keys.size === 0) continue
      const positions = live.array
      positions.set(rest)
      for (const [name, strength] of Object.entries(strengths)) {
        const key = strength === 0 ? undefined : keys.get(name)
        if (!key) continue
        key.vertices.forEach((vertex, i) => {
          positions[vertex * 3] += key.moves[i * 3] * strength
          positions[vertex * 3 + 1] += key.moves[i * 3 + 1] * strength
          positions[vertex * 3 + 2] += key.moves[i * 3 + 2] * strength
        })
      }
      live.needsUpdate = true
      updateNormals?.(positions)
    }
  }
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

  function surfaceNormals(positions: ArrayLike<number>) {
    const sums = new Float32Array(count * 3)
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
      for (let corner = i; corner < i + 3; corner++) {
        const point = points[corners[corner]] * 3
        sums[point] += aby * acz - abz * acy
        sums[point + 1] += abz * acx - abx * acz
        sums[point + 2] += abx * acy - aby * acx
      }
    }
    for (let i = 0; i < sums.length; i += 3) {
      const length = Math.hypot(sums[i], sums[i + 1], sums[i + 2]) || 1
      sums[i] /= length
      sums[i + 1] /= length
      sums[i + 2] /= length
    }
    return sums
  }

  const restSurface = surfaceNormals(rest)
  const restNormals = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex++) {
    restNormals[vertex * 3] = own.getX(vertex)
    restNormals[vertex * 3 + 1] = own.getY(vertex)
    restNormals[vertex * 3 + 2] = own.getZ(vertex)
  }
  const live = new THREE.BufferAttribute(restNormals.slice(), 3)
  live.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('normal', live)

  return (positions: ArrayLike<number>) => {
    const surface = surfaceNormals(positions)
    for (let vertex = 0; vertex < count; vertex++) {
      const point = points[vertex] * 3
      const x = restNormals[vertex * 3] + surface[point] - restSurface[point]
      const y = restNormals[vertex * 3 + 1] + surface[point + 1] - restSurface[point + 1]
      const z = restNormals[vertex * 3 + 2] + surface[point + 2] - restSurface[point + 2]
      const length = Math.hypot(x, y, z) || 1
      live.setXYZ(vertex, x / length, y / length, z / length)
    }
    live.needsUpdate = true
  }
}
