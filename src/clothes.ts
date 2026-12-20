import type * as ThreeModule from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { LegPress } from './legPress'
import { createShaper } from './shapedMesh'
import type { Underwear } from './underwear'

type Three = typeof ThreeModule

/**
 * Clothes are things, not a part of the body: each is a file of its own, put on and taken off in the
 * Inventory. Only the underwear (see underwear.ts) always stays on.
 */
export const GARMENT_IDS = ['shirt', 'trousers'] as const
export type GarmentId = (typeof GARMENT_IDS)[number]

/** The clothes there are for each character so far. */
export const GARMENTS: Record<'woman' | 'man', readonly GarmentId[]> = {
  woman: ['trousers'],
  man: GARMENT_IDS,
}

const garmentUrl = (wearer: 'woman' | 'man', id: GarmentId) =>
  `${import.meta.env.BASE_URL}models/clothes/${wearer === 'woman' ? 'female' : 'male'}-${id}.glb`

/** Rest height (metres, on the man) above which the shirt hangs over the trousers: there they are not drawn. */
const UNDER_SHIRT = 0.75
/** How much higher that is on the fattest man, whose shirt hangs further out and whose trousers show under it. */
const UNDER_SHIRT_RISE = 0.035
/** The same for the underwear. */
const UNDERWEAR_UNDER_SHIRT = 0.79

/**
 * A belly does not grow in a straight line, so cloth that only followed the shape keys of the body would cut
 * into it half way. The trousers have corrections of their own, each made for one place of the weight slider
 * (`body_belly_40` is 0.4), and pass from one to the next.
 */
const BELLY_KEY = 'body_belly_'
const BELLY_FROM = 0.25
function bellyMorphs(names: readonly string[], morphs: Record<string, number>) {
  const steps = names
    .filter((name) => name.startsWith(BELLY_KEY))
    .map((name) => ({ name, at: Number(name.slice(BELLY_KEY.length)) / 100 }))
    .sort((a, b) => a.at - b.at)
  // The weight slider, read back from the fat (see heavyMorphs in bodyShape.ts).
  const weight = BELLY_FROM + (morphs.body_fat ?? 0) * (1 - BELLY_FROM)
  return Object.fromEntries(
    steps.map(({ name, at }, index) => {
      const before = steps[index - 1]?.at ?? BELLY_FROM
      const after = steps[index + 1]?.at ?? Infinity
      const strength = weight <= at ? (weight - before) / (at - before) : 1 - (weight - at) / (after - at)
      return [name, Math.max(strength, 0)]
    }),
  )
}

export type Clothes = {
  /** Puts on exactly these; each is loaded when first worn or shown. */
  wear: (ids: readonly GarmentId[]) => Promise<void>
  /** Follows a new shape of the body. */
  applyShape: (morphs: Record<string, number>, sway?: number) => void
  /** For each garment that is on: makes it ready to sway to this shape, and returns its points there. */
  prepareSway: (morphs: Record<string, number>) => { mesh: ThreeModule.SkinnedMesh; prepare: () => Float32Array | undefined }[]
  /** The clothes that are on: what the arms must keep clear of. */
  worn: () => ThreeModule.SkinnedMesh[]
  /** A still copy of a garment for the wardrobe, in metres, its middle at the origin. */
  still: (id: GarmentId) => Promise<ThreeModule.Mesh>
}

type Garment = {
  mesh: ThreeModule.SkinnedMesh
  applyShape: ReturnType<typeof createShaper>
  /** One for each skin vertex that the garment hides. */
  covers: Uint8Array
  still: ThreeModule.Mesh
}

export function createClothes(
  THREE: Three,
  loader: GLTFLoader,
  model: ThreeModule.Object3D,
  body: ThreeModule.SkinnedMesh,
  wearer: 'woman' | 'man',
  underwear: Underwear,
  legPress: LegPress | undefined,
  /** Runs `bake` while the figure lets its arms hang. */
  withArmsDown: (bake: () => void) => void,
): Clothes {
  const covered = new THREE.BufferAttribute(new Float32Array(body.geometry.attributes.position.count), 1)
  body.geometry.setAttribute('covered', covered)
  /** The height above which the trousers are hidden: out of reach without a shirt. */
  const underShirt = { value: 10 }
  function hideUnderShirt() {
    underShirt.value = wanted.includes('shirt') ? UNDER_SHIRT + UNDER_SHIRT_RISE * (shape?.body_fat ?? 0) : 10
  }
  const garments = new Map<GarmentId, Promise<Garment>>()
  let on: Garment[] = []
  let shape: Record<string, number> | undefined
  let wanted: readonly GarmentId[] = []

  /** The garment as it hangs now, without its skeleton. */
  function makeStill(mesh: ThreeModule.SkinnedMesh) {
    const geometry = new THREE.BufferGeometry()
    for (const name of ['normal', 'uv', 'color']) {
      const attribute = mesh.geometry.getAttribute(name)
      if (attribute) geometry.setAttribute(name, attribute.clone())
    }
    geometry.setIndex(mesh.geometry.index)
    const place = mesh.geometry.attributes.position.clone()
    const point = new THREE.Vector3()
    withArmsDown(() => {
      model.updateMatrixWorld(true)
      mesh.skeleton.update()
      for (let vertex = 0; vertex < place.count; vertex += 1) {
        mesh.applyBoneTransform(vertex, point.fromBufferAttribute(place, vertex))
        place.setXYZ(vertex, point.x, point.y, point.z)
      }
    })
    geometry.setAttribute('position', place)
    geometry.computeVertexNormals()
    geometry.center()
    const material = (mesh.material as ThreeModule.MeshStandardMaterial).clone()
    return new THREE.Mesh(geometry, material)
  }

  async function load(id: GarmentId): Promise<Garment> {
    const { scene: file } = await loader.loadAsync(garmentUrl(wearer, id))
    let found: ThreeModule.SkinnedMesh | undefined
    file.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) found = object
    })
    if (!found) throw new Error(`No cloth in ${id}`)
    const mesh = found
    // The file has a copy of the skeleton; follow the living one instead.
    const bones = mesh.skeleton.bones.map((bone) => model.getObjectByName(bone.name) as ThreeModule.Bone)
    if (bones.some((bone) => !bone)) throw new Error(`${id} does not fit this skeleton`)
    const { covers: packed, coversCount } = mesh.userData as { covers?: string; coversCount?: number }
    if (!packed || coversCount !== covered.count) throw new Error(`${id} was made for another body: export it again`)
    const bits = Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0))
    const covers = Uint8Array.from({ length: covered.count }, (_, vertex) => (bits[vertex >> 3] >> (vertex & 7)) & 1)

    mesh.geometry.setAttribute('restPoint', mesh.geometry.attributes.position.clone())
    const names = Object.keys(mesh.morphTargetDictionary ?? {})
    const shapeCloth = createShaper(THREE, [mesh], [], mesh)
    const withBelly = (morphs: Record<string, number>) => ({ ...morphs, ...bellyMorphs(names, morphs) })
    const applyShape: typeof shapeCloth = Object.assign(
      (morphs: Record<string, number>, sway?: number) => shapeCloth(withBelly(morphs), sway),
      { prepareSway: (morphs: Record<string, number>) => shapeCloth.prepareSway(withBelly(morphs)) },
    )
    const inverses = mesh.skeleton.boneInverses
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.castShadow = true
    body.parent?.add(mesh)
    mesh.bind(new THREE.Skeleton(bones, inverses), mesh.bindMatrix)
    const still = makeStill(mesh)

    const material = mesh.material as ThreeModule.MeshStandardMaterial
    material.side = THREE.DoubleSide
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute vec3 restPoint;\nvarying vec3 vRestPoint;\n${shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRestPoint = restPoint;',
      )}`
      if (id === 'trousers') {
        shader.uniforms.underShirt = underShirt
        shader.fragmentShader = `uniform float underShirt;\nvarying vec3 vRestPoint;\n${shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>\nif (vRestPoint.y > underShirt) discard;`,
        )}`
      }
      // The shirt hangs free over the thighs.
      if (id !== 'shirt') legPress?.patch(shader)
    }
    material.customProgramCacheKey = () => `garment-${id}-${Boolean(legPress)}`
    return { mesh, applyShape, covers, still }
  }

  function get(id: GarmentId) {
    const known = garments.get(id)
    if (known) return known
    const loading = load(id)
    garments.set(id, loading)
    // A failed one is tried again next time.
    loading.catch(() => garments.delete(id))
    return loading
  }

  return {
    async wear(ids) {
      wanted = ids
      const ready = await Promise.all(ids.map(get))
      // Something else may have been chosen while these were loading.
      if (wanted !== ids) return
      for (const { mesh } of on) mesh.visible = false
      on = ready
      const marks = covered.array
      marks.fill(0)
      for (const { mesh, applyShape, covers } of on) {
        if (shape) applyShape(shape)
        mesh.visible = true
        covers.forEach((hidden, vertex) => {
          if (hidden) marks[vertex] = 1
        })
      }
      covered.needsUpdate = true
      hideUnderShirt()
      underwear.hide(ids.includes('trousers'), ids.includes('shirt') ? UNDERWEAR_UNDER_SHIRT : undefined)
    },
    applyShape(morphs, sway) {
      shape = morphs
      hideUnderShirt()
      for (const garment of on) garment.applyShape(morphs, sway)
    },
    prepareSway: (morphs) => on.map(({ mesh, applyShape }) => ({ mesh, prepare: () => applyShape.prepareSway(morphs) })),
    worn: () => on.map(({ mesh }) => mesh),
    still: async (id) => (await get(id)).still,
  }
}
