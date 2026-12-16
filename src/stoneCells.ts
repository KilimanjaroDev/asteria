import type * as ThreeModule from 'three'
import { ARCH_BRIGHTNESS } from './eveningScene'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Three = typeof ThreeModule

/**
 * The row of four stone cells at the bottom of the main screen, one for each
 * section. It is drawn after the evening scene, with its own camera, so it
 * always fills the width of the view, whatever the shape of the screen. The
 * names are not in the model: the page writes them on the blank plates.
 */
export type StoneCells = {
  /** True when the cells stand in their place, so that the page can label them. */
  readonly inPlace: boolean
  /** Moves the cells up into the view (`shown`) or down out of it. */
  update: (deltaSeconds: number, shown: boolean) => void
  /** Draws the cells over the finished frame. */
  draw: (renderer: ThreeModule.WebGLRenderer, width: number) => void
  dispose: () => void
}

const CELLS_URL = '/models/scene/cells.glb'

/**
 * The paint over the white plaster of the model, as linear red, green and blue.
 * Under the warm lights below it comes out as the parchment colour of the app, #f0e2c1.
 */
const CELLS_PAINT = [1.16, 1.135, 1] as const

/** The part of the model in view, in metres, measured in the plane of the cornice. */
const VIEW_WIDTH = 1.704
const VIEW_HEIGHT = 0.606
const FRONT = 0.031
/** The camera looks straight ahead from above, like the one of the scene. */
const CAMERA_HEIGHT = 1.4
const CAMERA_DISTANCE = 7.5
/** Height of the cells as a share of the width of the view. Matches `.home-tabs`. */
export const CELLS_RATIO = VIEW_HEIGHT / VIEW_WIDTH

/** Seconds the camera is given to step back first, and then the cells to rise. */
const RISE_DELAY = 0.35
const RISE_SECONDS = 0.9

export async function loadStoneCells(THREE: Three, loader: GLTFLoader): Promise<StoneCells> {
  const model = (await loader.loadAsync(CELLS_URL)).scene
  const scene = new THREE.Scene()

  const disposables: { dispose: () => void }[] = []
  scene.add(model)
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    const material = object.material as ThreeModule.MeshStandardMaterial
    material.color.setRGB(...CELLS_PAINT).multiplyScalar(ARCH_BRIGHTNESS)
    disposables.push(object.geometry, material)
    for (const texture of [material.map, material.normalMap]) {
      if (!texture) continue
      texture.anisotropy = 8
      disposables.push(texture)
    }
  })

  // The light of the arch (see eveningScene.ts) with paler colours, so that the parchment colour stays clean.
  const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.6)
  keyLight.position.set(-1.1, 2.2, 2.6)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 512)
  keyLight.shadow.radius = 6
  // Faint: the stone inside the cells stays easy to see, without a hard patch of light.
  keyLight.shadow.intensity = 0.22
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.004
  // Nothing moves here, so the shadow is worked out only once.
  keyLight.shadow.autoUpdate = false
  keyLight.shadow.needsUpdate = true
  Object.assign(keyLight.shadow.camera, { left: -1, right: 1, top: 0.7, bottom: -0.5, near: 0.5, far: 6 })
  disposables.push(keyLight)
  const rimLight = new THREE.DirectionalLight(0xfff0dc, 1.3)
  rimLight.position.set(-1.8, 2, -1.8)
  const torchLight = new THREE.DirectionalLight(0xff9a4a, 0.45)
  torchLight.position.set(2.4, 1.6, 1.4)
  scene.add(new THREE.HemisphereLight(0xf2ece2, 0xa8947c, 1.7), keyLight, rimLight, torchLight)

  const camera = new THREE.PerspectiveCamera()
  camera.position.set(0, CAMERA_HEIGHT, FRONT + CAMERA_DISTANCE)
  // Only the frame is moved down, so the columns stay upright.
  const near = 1
  const share = near / CAMERA_DISTANCE
  camera.projectionMatrix.makePerspective(
    (-VIEW_WIDTH / 2) * share,
    (VIEW_WIDTH / 2) * share,
    (VIEW_HEIGHT - CAMERA_HEIGHT) * share,
    -CAMERA_HEIGHT * share,
    near,
    20,
  )
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

  /** Seconds since the cells were called for. */
  let risen = 0
  const progress = () => THREE.MathUtils.clamp((risen - RISE_DELAY) / RISE_SECONDS, 0, 1)

  return {
    get inPlace() {
      return progress() === 1
    },
    update(deltaSeconds, shown) {
      risen = shown ? Math.min(risen + deltaSeconds, RISE_DELAY + RISE_SECONDS) : 0
    },
    draw(renderer, width) {
      if (progress() === 0) return
      const height = width * CELLS_RATIO
      const sunk = (1 - progress()) ** 3 * height
      const size = renderer.getSize(new THREE.Vector2())
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.setViewport(0, -sunk, width, height)
      renderer.render(scene, camera)
      renderer.setViewport(0, 0, size.x, size.y)
      renderer.autoClear = true
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
