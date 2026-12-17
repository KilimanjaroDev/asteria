import type * as ThreeModule from 'three'
import type { LegPress } from './legPress'

type Three = typeof ThreeModule

/**
 * Plain linen underwear: trunks for the man, briefs and a bra for the woman.
 *
 * It is cut from the body's own surface. Whenever the body changes shape the
 * cloth is laid over it again, a few millimetres off the skin, so it fits every
 * build. Where the skin dips (between the breasts, the buttocks) the cloth
 * stretches across instead of sinking in. The skin under it is not drawn, so it
 * can never show through.
 */
export type Underwear = {
  /** Lays the cloth over the body's present shape. */
  fit: () => void
  /** Takes the underwear out of sight: all of it under trousers, or what lies above a rest height (metres). */
  hide: (whole: boolean, above?: number) => void
}

const LINEN = '#e9e4da'
/** Light the thin cloth lets through, so its folds never look like bare skin. */
const LINEN_GLOW = '#6f6862'
/** Metres between skin and cloth. */
const THICKNESS = 0.0035
/** Rounds of smoothing that pull the cloth tight over dips. */
const TIGHTEN_ROUNDS = 14
/**
 * Metres around the tip of each breast: up to the first the cloth ignores the
 * skin's own bumps, from the second on it follows them, and the skin between
 * the first and the third tells it how to curve.
 */
const SMOOTH_FULL = 0.022
const SMOOTH_END = 0.036
const SMOOTH_GUIDE = 0.05
/** Metres the skin reaches under the cloth's edge. */
const SKIN_UNDERLAP = 0.012

/** Body heights (metres, in the model's rest shape) between which cloth may lie. */
const CLOTH_ZONES = {
  man: [[0.69, 1.06, 0.26]],
  woman: [
    [0.66, 1.0, 0.25],
    [1.02, 1.4, 0.2],
  ],
} as const

/**
 * The cut: distance in metres to the edge of the cloth at point `p` of the
 * rest shape, negative inside. `band` is the distance below the upper hem of
 * an elastic band, for its ribs.
 */
const CUT = {
  man: /* glsl */ `
    float cut(vec3 p, out float band) {
      float top = 0.99 - 0.012 * smoothstep(0.0, 0.13, p.z);
      band = top - p.y;
      return max(p.y - top, 0.765 - p.y);
    }`,
  woman: /* glsl */ `
    float blend(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }
    float cut(vec3 p, out float band) {
      float x = abs(p.x);
      band = 1.0;
      if (p.y < 1.01) {
        float front = smoothstep(-0.02, 0.06, p.z);
        float top = 0.912 - 0.014 * front * (1.0 - smoothstep(0.0, 0.14, x));
        float leg = 0.708 + mix(0.1, 0.128, front) * pow(clamp(x / 0.165, 0.0, 1.2), mix(1.5, 0.85, front));
        band = top - p.y;
        return max(p.y - top, (leg - p.y) * 0.8);
      }
      float chest = abs(p.y - 1.088) - 0.019;
      float cup = length(vec2(x - 0.082, (p.y - 1.143) * 0.95)) - 0.066;
      // The cup narrows upwards into its strap.
      cup = blend(cup, max((abs(x - 0.088) - 0.0075 - max(1.235 - p.y, 0.0) * 0.5) * 0.9, 1.13 - p.y), 0.015);
      cup = max(cup, 0.03 - p.z);
      float bridge = max(x - 0.04, abs(p.y - 1.114) - 0.022);
      bridge = max(bridge, 0.03 - p.z);
      float strap = max(abs(x - 0.088) - 0.0075, 1.08 - p.y);
      return min(min(chest, strap), blend(cup, bridge, 0.035));
    }`,
} as const

/**
 * Fits a surface to samples at known places (rows of terms). Returns a function
 * that gives, for another place, how much each sample counts there.
 */
function leastSquares(rows: readonly (readonly number[])[]) {
  const size = rows[0]?.length ?? 0
  // Invert the normal matrix by Gauss-Jordan elimination.
  const matrix = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size * 2 }, (_, j) =>
      j < size ? rows.reduce((sum, row) => sum + row[i] * row[j], 0) : Number(j - size === i),
    ),
  )
  for (let column = 0; column < size; column += 1) {
    let pivot = column
    for (let i = column + 1; i < size; i += 1) {
      if (Math.abs(matrix[i][column]) > Math.abs(matrix[pivot][column])) pivot = i
    }
    if (Math.abs(matrix[pivot][column]) < 1e-9) return undefined
    ;[matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]]
    const scale = matrix[column][column]
    matrix[column] = matrix[column].map((value) => value / scale)
    for (let i = 0; i < size; i += 1) {
      const share = matrix[i][column]
      if (i !== column) matrix[i] = matrix[i].map((value, j) => value - share * matrix[column][j])
    }
  }
  return (terms: readonly number[]) => {
    const mixed = Array.from({ length: size }, (_, j) =>
      terms.reduce((sum, term, i) => sum + term * matrix[i][size + j], 0),
    )
    return Float64Array.from(rows, (row) => row.reduce((sum, term, j) => sum + term * mixed[j], 0))
  }
}

export function createUnderwear(
  THREE: Three,
  body: ThreeModule.SkinnedMesh,
  skinMaterial: ThreeModule.Material,
  wearer: 'man' | 'woman',
  legPress?: LegPress,
): Underwear {
  const skin = body.geometry
  const index = skin.index
  if (!index) throw new Error('Body mesh has no index')
  const rest = skin.attributes.position

  const skinShown = { value: 0 }
  const hiddenAbove = { value: 10 }
  skin.setAttribute('restPoint', rest.clone())
  skinMaterial.onBeforeCompile = (shader) => {
    // `covered` marks the skin under the clothes that are on (see clothes.ts).
    shader.vertexShader = `attribute vec3 restPoint;\nattribute float covered;\nvarying float vCovered;\nvarying vec3 vRestPoint;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRestPoint = restPoint;\nvCovered = covered;',
    )}`
    const zones = CLOTH_ZONES[wearer]
      .map(([low, high, side]) => `(abs(vRestPoint.x) < ${side.toFixed(3)} && vRestPoint.y > ${low.toFixed(3)} && vRestPoint.y < ${high.toFixed(3)})`)
      .join(' || ')
    shader.uniforms.skinShown = skinShown
    shader.fragmentShader = `uniform float skinShown;\nvarying float vCovered;\nvarying vec3 vRestPoint;\n${CUT[wearer]}\n${shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (vCovered > 0.5) discard;
      float band;
      if (skinShown < 0.5 && (${zones}) && cut(vRestPoint, band) < -${SKIN_UNDERLAP}) discard;`,
    )}`
    legPress?.patch(shader)
  }
  skinMaterial.customProgramCacheKey = () => `skin-${wearer}-${Boolean(legPress)}`

  // Vertices are doubled along texture seams; the cloth has no seams there.
  const pointOf = new Map<string, number>()
  /** The skin vertex under each point of the cloth. */
  const sources: number[] = []
  function pointAt(vertex: number) {
    const place = `${rest.getX(vertex).toFixed(6)},${rest.getY(vertex).toFixed(6)},${rest.getZ(vertex).toFixed(6)}`
    let point = pointOf.get(place)
    if (point === undefined) {
      point = sources.length
      pointOf.set(place, point)
      sources.push(vertex)
    }
    return point
  }
  function mayBeCovered(vertex: number) {
    const x = Math.abs(rest.getX(vertex))
    const y = rest.getY(vertex)
    return CLOTH_ZONES[wearer].some(([low, high, side]) => y > low && y < high && x < side)
  }

  const corners: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    if (triangle.every(mayBeCovered)) corners.push(...triangle.map(pointAt))
  }
  const count = sources.length

  const neighbourSets = Array.from({ length: count }, () => new Set<number>())
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]]
    neighbourSets[a].add(b).add(c)
    neighbourSets[b].add(a).add(c)
    neighbourSets[c].add(a).add(b)
  }
  const neighbours = neighbourSets.map((set) => [...set])

  const geometry = new THREE.BufferGeometry()
  const positions = new Float32Array(count * 3)
  const position = new THREE.BufferAttribute(positions, 3)
  position.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setIndex(corners)
  const restPoints = new Float32Array(count * 3)
  const joints = new Uint16Array(count * 4)
  const jointWeights = new Float32Array(count * 4)
  sources.forEach((vertex, point) => {
    restPoints.set([rest.getX(vertex), rest.getY(vertex), rest.getZ(vertex)], point * 3)
    for (let i = 0; i < 4; i += 1) {
      joints[point * 4 + i] = skin.attributes.skinIndex.getComponent(vertex, i)
      jointWeights[point * 4 + i] = skin.attributes.skinWeight.getComponent(vertex, i)
    }
  })
  geometry.setAttribute('restPoint', new THREE.BufferAttribute(restPoints, 3))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(jointWeights, 4))

  const material = new THREE.MeshStandardMaterial({ color: LINEN, emissive: LINEN_GLOW, roughness: 0.95, alphaToCoverage: true, side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hiddenAbove = hiddenAbove
    shader.vertexShader = `attribute vec3 restPoint;\nvarying vec3 vRestPoint;\n${shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRestPoint = restPoint;',
    )}`
    shader.fragmentShader = `uniform float hiddenAbove;\nvarying vec3 vRestPoint;\n${CUT[wearer]}\n${shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (vRestPoint.y > hiddenAbove) discard;
      float band;
      float edge = cut(vRestPoint, band);
      diffuseColor.a = clamp(0.5 - edge / max(fwidth(edge), 1e-5), 0.0, 1.0);
      if (diffuseColor.a <= 0.0) discard;
      // A turned hem with a line of stitches, and a ribbed band at the waist.
      float fine = 1.0 - smoothstep(0.0006, 0.002, fwidth(edge));
      float stitches = smoothstep(0.0012, 0.0, abs(edge + 0.0075)) * fine;
      float ribs = step(band, 0.026) * step(0.0, band);
      float rib = 0.5 + 0.5 * sin(atan(vRestPoint.x, vRestPoint.z - 0.02) * 260.0);
      float shade = 1.0 - 0.3 * smoothstep(-0.0025, 0.0, edge) - 0.22 * stitches;
      shade *= 1.0 - ribs * (0.07 + 0.12 * rib * fine) - 0.25 * smoothstep(0.002, 0.0, abs(band - 0.026));
      diffuseColor.rgb *= shade;`,
    )}`
    legPress?.patch(shader)
  }
  material.customProgramCacheKey = () => `underwear-${wearer}-${Boolean(legPress)}`

  const cloth = new THREE.SkinnedMesh(geometry, material)
  cloth.name = 'Underwear'
  cloth.receiveShadow = false
  cloth.frustumCulled = false
  cloth.position.copy(body.position)
  cloth.quaternion.copy(body.quaternion)
  cloth.scale.copy(body.scale)
  body.parent?.add(cloth)
  cloth.bind(body.skeleton, body.bindMatrix)

  // Around the breast tips (the sharpest bumps of the chest) the cloth does not
  // follow the skin but an even curve through the skin around them.
  type SmoothedPoint = { point: number; amount: number; weights: Float64Array }
  const smoothedAreas: { guides: number[]; smoothed: SmoothedPoint[] }[] = []
  function restDistance(a: number, b: number) {
    return Math.hypot(
      restPoints[a * 3] - restPoints[b * 3],
      restPoints[a * 3 + 1] - restPoints[b * 3 + 1],
      restPoints[a * 3 + 2] - restPoints[b * 3 + 2],
    )
  }
  /** How far a point stands out from the skin a centimetre or two around it. */
  function bumpAt(point: number, others: readonly number[]) {
    const ring = others.filter((other) => {
      const distance = restDistance(point, other)
      return distance > 0.01 && distance < 0.02
    })
    const normal = new THREE.Vector3().fromBufferAttribute(skin.attributes.normal, sources[point])
    return [normal.x, normal.y, normal.z].reduce((bump, share, axis) => {
      const average = ring.reduce((sum, other) => sum + restPoints[other * 3 + axis], 0) / Math.max(ring.length, 1)
      return bump + (restPoints[point * 3 + axis] - average) * share
    }, 0)
  }
  if (wearer === 'woman') {
    for (const side of [-1, 1]) {
      const breast = sources.map((_, point) => point).filter((point) => {
        const [x, y, z] = restPoints.subarray(point * 3, point * 3 + 3)
        return x * side > 0.05 && y > 1.09 && y < 1.21 && z > 0.07
      })
      if (breast.length === 0) continue
      const bumps = breast.map((point) => bumpAt(point, breast))
      const tip = breast[bumps.indexOf(Math.max(...bumps))]
      const near = sources.map((_, point) => point).filter((point) => restDistance(point, tip) < SMOOTH_GUIDE)
      const guides = near.filter((point) => restDistance(point, tip) > SMOOTH_FULL)

      // Each point's place on the breast, seen from the front of it, as the terms
      // of a curved surface: 1, u, v, u2, uv, v2.
      const front = new THREE.Vector3()
      const normal = new THREE.Vector3()
      for (const point of guides) front.add(normal.fromBufferAttribute(skin.attributes.normal, sources[point]))
      front.normalize()
      const right = new THREE.Vector3(0, 1, 0).cross(front).normalize()
      const up = front.clone().cross(right)
      const offset = new THREE.Vector3()
      const termsAt = (point: number) => {
        offset.fromArray(restPoints, point * 3)
        offset.sub(normal.fromArray(restPoints, tip * 3)).divideScalar(SMOOTH_GUIDE)
        const u = offset.dot(right)
        const v = offset.dot(up)
        return [1, u, v, u * u, u * v, v * v]
      }
      const guideTerms = guides.map(termsAt)
      const solve = leastSquares(guideTerms)
      if (!solve) continue
      const smoothed = near.flatMap((point) => {
        const amount = 1 - THREE.MathUtils.smoothstep(restDistance(point, tip), SMOOTH_FULL, SMOOTH_END)
        return amount > 0 ? [{ point, amount, weights: solve(termsAt(point)) }] : []
      })
      smoothedAreas.push({ guides, smoothed })
    }
  }
  /** Moves each smoothed point's vector in `values` towards the curve through its guides. */
  function smooth(values: Float32Array) {
    for (const { guides, smoothed } of smoothedAreas) {
      const results = smoothed.map(({ point, amount, weights }) =>
        [0, 1, 2].map((axis) => {
          let curve = 0
          for (let i = 0; i < guides.length; i += 1) curve += weights[i] * values[guides[i] * 3 + axis]
          return THREE.MathUtils.lerp(values[point * 3 + axis], curve, amount)
        }),
      )
      smoothed.forEach(({ point }, i) => values.set(results[i], point * 3))
    }
  }

  const base = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const next = new Float32Array(count * 3)

  function fit() {
    const shape = skin.attributes.position
    const normal = skin.attributes.normal
    for (let point = 0; point < count; point += 1) {
      const vertex = sources[point]
      const i = point * 3
      normals[i] = normal.getX(vertex)
      normals[i + 1] = normal.getY(vertex)
      normals[i + 2] = normal.getZ(vertex)
      base[i] = shape.getX(vertex)
      base[i + 1] = shape.getY(vertex)
      base[i + 2] = shape.getZ(vertex)
    }
    smooth(base)
    smooth(normals)
    for (let i = 0; i < base.length; i += 1) base[i] += normals[i] * THICKNESS
    positions.set(base)
    for (let round = 0; round < TIGHTEN_ROUNDS; round += 1) {
      for (let point = 0; point < count; point += 1) {
        const i = point * 3
        const around = neighbours[point]
        let x = 0
        let y = 0
        let z = 0
        for (const other of around) {
          x += positions[other * 3]
          y += positions[other * 3 + 1]
          z += positions[other * 3 + 2]
        }
        // Moves only outwards: the cloth may leave the skin, never enter it.
        const lift =
          (x / around.length - base[i]) * normals[i] +
          (y / around.length - base[i + 1]) * normals[i + 1] +
          (z / around.length - base[i + 2]) * normals[i + 2]
        const out = Math.max(lift, 0)
        next[i] = base[i] + normals[i] * out
        next[i + 1] = base[i + 1] + normals[i + 1] * out
        next[i + 2] = base[i + 2] + normals[i + 2] * out
      }
      positions.set(next)
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
  fit()
  function hide(whole: boolean, above = 10) {
    cloth.visible = !whole
    skinShown.value = Number(whole)
    hiddenAbove.value = above
  }
  return { fit, hide }
}
