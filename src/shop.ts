import type * as ThreeModule from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ARCH_BRIGHTNESS } from './eveningScene'
import { keepOnCardOnly } from './warmUp'

type Three = typeof ThreeModule

/**
 * The shop, the third window of the Inventory: the same cells as in the second one, and over them, instead of the
 * arch, the merchant. The top of the furniture is his counter: he stands behind it with his hands on it.
 */
export type Shop = {
  update: (deltaSeconds: number) => void
  dispose: () => void
}

const MERCHANT_URL = '/models/scene/merchant.glb'
/** The height of the top of the furniture, and of the counter the model was made for (metres). */
export const COUNTER = 1.58
const MODEL_COUNTER = 0.955
/** He is larger than the figure beside the furniture would be, so that his face is well seen; over his head there is room for a hat. */
const SIZE = 1.6
/** The depth of his middle: his fingers end just behind the front edge of the counter. */
const DEPTH = -0.72
/** The model has its own colours, so its light is not the bright one of the stones; a little cooler, or his skin turns red in it. */
const PAINT = [0.8, 0.85, 0.95] as const

/** Seconds of one breath, and how far the chest rises (metres) and leans (radians). */
const BREATH = { seconds: 4.4, rise: 0.0035, lean: 0.012 } as const
/** Where he looks, as turns of the head aside and down: mostly at the player, now and then at his goods or over the shop. */
const LOOKS = [[0, 0], [0.24, 0.13], [0, 0], [-0.3, 0.02], [0.05, 0.2], [0, 0], [-0.16, 0.14]] as const
/** Seconds he keeps looking one way, and how quickly the head follows. */
const LOOK_SECONDS = { least: 2.6, most: 6 } as const
const HEAD_SPEED = 3.2
/** Seconds a blink takes, and from one to the next. */
const BLINK = { seconds: 0.2, least: 2.2, most: 5.6 } as const

const between = ({ least, most }: { least: number; most: number }) => least + Math.random() * (most - least)

export async function createShop(THREE: Three, loader: GLTFLoader, parent: ThreeModule.Object3D): Promise<Shop> {
  const { scene: merchant } = await loader.loadAsync(MERCHANT_URL)
  merchant.scale.setScalar(SIZE)
  merchant.position.set(0, COUNTER - MODEL_COUNTER * SIZE, DEPTH)
  parent.add(merchant)

  const disposables: { dispose: () => void }[] = []
  const lids: number[][] = []
  merchant.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    // He never leaves his place, and the bounds of a figure with bones cost more than they save.
    object.frustumCulled = false
    if (object instanceof THREE.SkinnedMesh) disposables.push(object.skeleton)
    if (object.morphTargetInfluences) lids.push(object.morphTargetInfluences)
    const material = object.material as ThreeModule.MeshStandardMaterial
    material.color.setRGB(...PAINT).multiplyScalar(ARCH_BRIGHTNESS)
    // The strands of his hair are cut out of their picture; this keeps their edges soft.
    material.alphaToCoverage = material.alphaTest > 0
    disposables.push(object.geometry, material)
    for (const texture of [material.map, material.normalMap]) {
      if (!texture) continue
      texture.anisotropy = 4
      keepOnCardOnly(texture)
      disposables.push(texture)
    }
  })
  const chest = merchant.getObjectByName('chest')
  const head = merchant.getObjectByName('head_')
  const chestHeight = chest?.position.y ?? 0

  let time = 0
  let look = 0
  let lookLeft: number = LOOK_SECONDS.least
  let blinkLeft: number = BLINK.least
  let aside = 0
  let down = 0

  return {
    update(deltaSeconds) {
      time += deltaSeconds
      const breath = Math.sin((time / BREATH.seconds) * Math.PI * 2)
      if (chest) {
        chest.position.y = chestHeight + BREATH.rise * breath
        chest.rotation.x = -BREATH.lean * breath
      }

      lookLeft -= deltaSeconds
      if (lookLeft < 0) {
        look = (look + 1) % LOOKS.length
        lookLeft = between(LOOK_SECONDS)
        // People often blink as they look elsewhere.
        blinkLeft = Math.min(blinkLeft, 0.1)
      }
      const follow = 1 - Math.exp(-HEAD_SPEED * deltaSeconds)
      aside += (LOOKS[look][0] - aside) * follow
      down += (LOOKS[look][1] - down) * follow
      // The head stays level while the chest breathes.
      head?.rotation.set(down + BREATH.lean * breath, aside, 0.02 * Math.sin(time * 0.5) - 0.12 * aside)

      blinkLeft -= deltaSeconds
      if (blinkLeft < -BLINK.seconds) blinkLeft = between(BLINK)
      const shut = blinkLeft < 0 ? Math.sin((-blinkLeft / BLINK.seconds) * Math.PI) : 0
      for (const lid of lids) lid[0] = shut
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
