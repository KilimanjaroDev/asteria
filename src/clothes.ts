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
  woman: GARMENT_IDS,
  man: GARMENT_IDS,
}

/**
 * With trousers the shirt is worn tucked in: a cut of its own that ends on their waistband and hangs over it a
 * little, but lies tight over a big belly.
 */
type Cut = GarmentId | 'shirt-tucked'
const cutsFor = (ids: readonly GarmentId[]): Cut[] => ids.map((id) => (id === 'shirt' && ids.includes('trousers') ? 'shirt-tucked' : id))

const garmentUrl = (wearer: 'woman' | 'man', id: Cut) =>
  `${import.meta.env.BASE_URL}models/clothes/${wearer === 'woman' ? 'female' : 'male'}-${id}.glb`

/** Rest height (metres) above which the loose shirt hides the trunks of the man; the woman keeps all her underwear. */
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

/** A body that is strong and heavy at once needs more room at the waist than the two keys give together. */
const STRONG_HEAVY_KEY = 'body_strong_heavy'
const HEAVY_FROM_FAT = 0.3
function strongHeavy(morphs: Record<string, number>) {
  return (morphs.body_muscleUp ?? 0) * Math.min(Math.max((morphs.body_fat ?? 0) / HEAVY_FROM_FAT, 0), 1)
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
  const garments = new Map<Cut, Promise<Garment>>()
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

  async function load(id: Cut): Promise<Garment> {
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
    // The light is worked out as a change against these, so in the tight folds they must be those of the surface itself.
    mesh.geometry.computeVertexNormals()
    const names = Object.keys(mesh.morphTargetDictionary ?? {})
    const shapeCloth = createShaper(THREE, [mesh], [], mesh)
    const withBelly = (morphs: Record<string, number>) => ({
      ...morphs,
      ...bellyMorphs(names, morphs),
      [STRONG_HEAVY_KEY]: strongHeavy(morphs),
    })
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
      // The shirts do not lie on the thighs.
      if (id === 'trousers') legPress?.patch(shader)
    }
    material.customProgramCacheKey = () => `garment-${id}-${Boolean(legPress)}`
    return { mesh, applyShape, covers, still }
  }

  function get(id: Cut) {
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
      const ready = await Promise.all(cutsFor(ids).map(get))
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
      underwear.hide(ids.includes('trousers'), ids.includes('shirt'), UNDERWEAR_UNDER_SHIRT)
    },
    applyShape(morphs, sway) {
      shape = morphs
      for (const garment of on) garment.applyShape(morphs, sway)
    },
    prepareSway: (morphs) => on.map(({ mesh, applyShape }) => ({ mesh, prepare: () => applyShape.prepareSway(morphs) })),
    worn: () => on.map(({ mesh }) => mesh),
    async still(id) {
      // The tucked shirt is fetched along with the loose one, so that it is at hand when the trousers go on.
      const [garment] = await Promise.all([get(id), ...(id === 'shirt' ? [get('shirt-tucked')] : [])])
      return garment.still
    },
  }
}
