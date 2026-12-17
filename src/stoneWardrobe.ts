import type * as ThreeModule from 'three'
import { ARCH_BRIGHTNESS } from './eveningScene'
import { CELLS_PAINT } from './stoneCells'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Three = typeof ThreeModule

/**
 * The stone wardrobe of the Inventory: a Gothic shrine with seven niches for what the
 * figure wears. It rises over the darkened main screen and fills the whole view. Like the cells, it
 * is drawn after the evening scene, with its own camera.
 */
export type StoneWardrobe = {
  /** Moves the wardrobe up into the view (`shown`) or back down out of it. */
  update: (deltaSeconds: number, shown: boolean) => void
  /** Draws the wardrobe over the finished frame. */
  draw: (renderer: ThreeModule.WebGLRenderer, width: number, height: number) => void
  dispose: () => void
}

const WARDROBE_URL = '/models/scene/wardrobe.glb'

/** The size of the model in metres, with a little air at the sides and over the peak. */
const MODEL_WIDTH = 1.45
const MODEL_HEIGHT = 2.95
/** Depth of the plane these are measured in: the front of the cornice. */
const FRONT = 0.1
const CAMERA_HEIGHT = 1.46
const CAMERA_DISTANCE = 3.7
/**
 * Screens differ in shape. The model is stretched this much at most to fill one, too little to see;
 * it is never cut, so any room that is left stays dark.
 */
const STRETCH = 1.06

/** The night that lies over the main screen behind the wardrobe. */
const SHADE_COLOR = '#050a1c'
const SHADE_OPACITY = 0.86

const RISE_SECONDS = 0.9

export async function loadStoneWardrobe(THREE: Three, loader: GLTFLoader): Promise<StoneWardrobe> {
  const { scene: model } = await loader.loadAsync(WARDROBE_URL)
  const scene = new THREE.Scene()
  scene.add(model)
  const disposables: { dispose: () => void }[] = []
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    const material = object.material as ThreeModule.MeshStandardMaterial
    material.color.setRGB(...CELLS_PAINT).multiplyScalar(ARCH_BRIGHTNESS)
    // The stones are open at the back, so their fronts cast the shadows.
    material.shadowSide = THREE.DoubleSide
    disposables.push(object.geometry, material)
    for (const texture of [material.map, material.normalMap]) {
      if (!texture) continue
      texture.anisotropy = 8
      disposables.push(texture)
    }
  })

  // The light of the cells (see stoneCells.ts), so that the stone is the same.
  const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.6)
  keyLight.target.position.set(0, MODEL_HEIGHT / 2, 0)
  keyLight.position.set(-1.1, 2.2, 2.6).add(keyLight.target.position)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 2048)
  keyLight.shadow.radius = 4
  keyLight.shadow.intensity = 0.4
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.006
  // Nothing moves here, so the shadow is worked out only once.
  keyLight.shadow.autoUpdate = false
  keyLight.shadow.needsUpdate = true
  Object.assign(keyLight.shadow.camera, { left: -1, right: 1, top: 1.5, bottom: -1.5, near: 0.5, far: 7 })
  disposables.push(keyLight)
  const rimLight = new THREE.DirectionalLight(0xfff0dc, 1.3)
  rimLight.position.set(-1.8, 2, -1.8)
  const torchLight = new THREE.DirectionalLight(0xff9a4a, 0.45)
  torchLight.position.set(2.4, 1.6, 1.4)
  scene.add(new THREE.HemisphereLight(0xf2ece2, 0xa8947c, 1.7), keyLight, keyLight.target, rimLight, torchLight)

  const camera = new THREE.PerspectiveCamera()
  camera.position.set(0, CAMERA_HEIGHT, FRONT + CAMERA_DISTANCE)
  /** Fits the model to the view; it stands on the bottom edge. Only the frame moves, so upright lines stay upright. */
  function fit(width: number, height: number) {
    const metre = Math.min(width / MODEL_WIDTH, height / MODEL_HEIGHT)
    const across = width / (metre * Math.min(width / MODEL_WIDTH / metre, STRETCH))
    const up = height / (metre * Math.min(height / MODEL_HEIGHT / metre, STRETCH))
    const near = 1
    const share = near / CAMERA_DISTANCE
    camera.projectionMatrix.makePerspective(
      (-across / 2) * share,
      (across / 2) * share,
      (up - CAMERA_HEIGHT) * share,
      -CAMERA_HEIGHT * share,
      near,
      10,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }

  const shadeScene = new THREE.Scene()
  const shadeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const shadeShape = new THREE.PlaneGeometry(2, 2)
  const shadePaint = new THREE.MeshBasicMaterial({ color: SHADE_COLOR, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
  const shade = new THREE.Mesh(shadeShape, shadePaint)
  shade.position.z = -1
  shadeScene.add(shade)
  disposables.push(shadeShape, shadePaint)

  /** How far the wardrobe has risen, 0 to 1. */
  let risen = 0

  return {
    update(deltaSeconds, shown) {
      const step = deltaSeconds / RISE_SECONDS
      risen = THREE.MathUtils.clamp(risen + (shown ? step : -step), 0, 1)
    },
    draw(renderer, width, height) {
      if (risen === 0) return
      const sunk = (1 - risen) ** 3 * height
      fit(width, height)
      shadePaint.opacity = SHADE_OPACITY * risen
      renderer.autoClear = false
      renderer.render(shadeScene, shadeCamera)
      renderer.clearDepth()
      renderer.setViewport(0, -sunk, width, height)
      renderer.render(scene, camera)
      renderer.setViewport(0, 0, width, height)
      renderer.autoClear = true
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
