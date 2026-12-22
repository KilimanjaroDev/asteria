import type * as ThreeModule from 'three'
import { ARCH_BRIGHTNESS } from './eveningScene'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { keepOnCardOnly, type Warmable } from './warmUp'

type Three = typeof ThreeModule

/**
 * The row of four stone cells at the bottom of the main screen, one for each
 * section. It is drawn after the evening scene, with its own camera, so it
 * always fills the width of the view, whatever the shape of the screen. The
 * names are not in the model: the page writes them on the blank plates.
 */
export type StoneCells = Warmable & {
  /** True when the cells stand in their place, so that the page can label them. */
  readonly inPlace: boolean
  /**
   * Moves the cells up into the view (`shown`) or down out of it. `news`: something waits in the Quest Log, and
   * its cell glows behind the scroll; `still`: the glow does not pulse (reduced motion).
   */
  update: (deltaSeconds: number, shown: boolean, news?: boolean, still?: boolean) => void
  /** Draws the cells over the finished frame. */
  draw: (renderer: ThreeModule.WebGLRenderer, width: number) => void
  dispose: () => void
}

const CELLS_URL = '/models/scene/cells.glb'

/**
 * What stands in the cells, as if it were real: a model of its own, with its place on the floor of
 * the cell in metres, its turn in radians, its size, and the metres across the
 * soft shadow under it.
 */
const PROPS: readonly {
  url: string
  position: readonly [number, number, number]
  turn: number
  size: number
  shadow: readonly [number, number]
  /** Metres from the middle to where a leaning thing touches the floor. */
  foot?: number
}[] = [
  { url: '/models/scene/helmet.glb', position: [-0.594, 0.144, -0.105], turn: 0.62, size: 1, shadow: [0.3, 0.28] },
  { url: '/models/scene/scroll.glb', position: [-0.194, 0.144, -0.12], turn: 0, size: 1, shadow: [0.15, 0.1], foot: -0.085 },
  { url: '/models/scene/bag.glb', position: [0.194, 0.144, -0.1], turn: 0.4, size: 0.96, shadow: [0.3, 0.16] },
  { url: '/models/scene/books.glb', position: [0.581, 0.144, -0.12], turn: 0, size: 1, shadow: [0.3, 0.2] },
]

/**
 * The paint over the white plaster of the model, as linear red, green and blue.
 * Under the warm lights below it comes out as the parchment colour of the app, #f0e2c1.
 */
export const CELLS_PAINT = [1.16, 1.135, 1] as const

/**
 * Shade over the stone inside the cells, so that the things in them stand out: how much of its
 * red, green and blue is left at the back wall, and the depths in metres where the shade
 * begins and where it is full. The front and the things themselves stay light.
 */
const BACK_SHADE = 'vec3(0.58, 0.55, 0.52)'
const SHADE_FROM = '-0.07'
const SHADE_FULL = '-0.24'

/**
 * Warm light behind the scroll of the Quest Log while something waits there: it glows on the stone of the cell
 * round the scroll, never on the scroll, so that it seems to come from behind it. Its middle in metres (across and
 * up), how far it reaches across and up, its colour, and the seconds of one breath.
 */
const NEWS_GLOW = { x: -0.194, y: 0.33, reach: [0.17, 0.22], colour: [1.0, 0.56, 0.16], breath: 4.8 } as const
/** The glow at the top of a breath, and with reduced motion, and how fast it comes and goes (per second). */
const NEWS_FULL = 3.4
const NEWS_STILL = 2.4
const NEWS_RATE = 3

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

/** A dark spot that fades out, for where a prop touches the floor. */
function paintShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const spot = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  spot.addColorStop(0, 'rgba(20, 12, 10, 0.85)')
  spot.addColorStop(0.65, 'rgba(20, 12, 10, 0.7)')
  spot.addColorStop(1, 'rgba(20, 12, 10, 0)')
  context.fillStyle = spot
  context.fillRect(0, 0, 64, 64)
  return canvas
}

/**
 * What the metal things mirror, as a picture of all round them: the night sky above,
 * the pale cells, the lamp of the key light on the left and the torch on the right.
 */
function paintSurroundings() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const around = context.createLinearGradient(0, 0, 0, 128)
  around.addColorStop(0, '#666c82')
  around.addColorStop(0.4, '#96979f')
  around.addColorStop(0.5, '#3a3436')
  around.addColorStop(0.62, '#6d6254')
  around.addColorStop(1, '#d8c8a6')
  context.fillStyle = around
  context.fillRect(0, 0, 256, 128)
  const glow = (x: number, y: number, width: number, height: number, color: string) => {
    context.filter = 'blur(3px)'
    context.fillStyle = color
    context.fillRect(x - width / 2, y - height / 2, width, height)
  }
  // The middle of the picture is +x, a quarter to the right of it is +z, towards the viewer.
  glow(230, 40, 26, 40, '#ffffff')
  glow(176, 34, 14, 26, '#fff3dd')
  glow(138, 54, 9, 34, '#e0a878')
  return canvas
}

export async function loadStoneCells(THREE: Three, loader: GLTFLoader): Promise<StoneCells> {
  // A cell whose prop cannot be loaded just stays empty.
  const [model, ...props] = await Promise.all([
    loader.loadAsync(CELLS_URL).then((gltf) => gltf.scene),
    ...PROPS.map(({ url }) =>
      loader.loadAsync(url).then(
        (gltf) => gltf.scene,
        (error: unknown) => console.warn(`${url} could not be loaded.`, error),
      ),
    ),
  ])
  const scene = new THREE.Scene()

  const disposables: { dispose: () => void }[] = []
  function place(group: ThreeModule.Group, paint: readonly [number, number, number] = [1, 1, 1]) {
    scene.add(group)
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
      const material = object.material as ThreeModule.MeshStandardMaterial
      material.color.multiply(new THREE.Color(...paint)).multiplyScalar(ARCH_BRIGHTNESS)
      disposables.push(object.geometry, material)
      for (const texture of new Set([material.map, material.normalMap, material.roughnessMap, material.metalnessMap])) {
        if (!texture) continue
        if (texture !== material.roughnessMap) texture.anisotropy = 8
        keepOnCardOnly(texture)
        disposables.push(texture)
      }
    })
  }
  place(model, CELLS_PAINT)
  const newsGlow = { value: 0 }
  const [glowX, glowY] = [NEWS_GLOW.x.toFixed(3), NEWS_GLOW.y.toFixed(3)]
  const [reachX, reachY] = NEWS_GLOW.reach.map((reach) => reach.toFixed(3))
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const material = object.material as ThreeModule.MeshStandardMaterial
    material.onBeforeCompile = (shader) => {
      shader.uniforms.newsGlow = newsGlow
      shader.vertexShader = `varying vec3 vSpot;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;')}`
      shader.fragmentShader = `varying vec3 vSpot;\nuniform float newsGlow;\n${shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), ${BACK_SHADE}, 1.0 - smoothstep(${SHADE_FULL}, ${SHADE_FROM}, vSpot.z));`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec2 off = (vSpot.xy - vec2(${glowX}, ${glowY})) / vec2(${reachX}, ${reachY});
            float inside = 1.0 - smoothstep(${SHADE_FULL}, ${SHADE_FROM}, vSpot.z);
            totalEmissiveRadiance += vec3(${NEWS_GLOW.colour.join(', ')}) * newsGlow * inside * exp(-dot(off, off) * 2.2) * diffuseColor.rgb;
          }`,
        )}`
    }
    material.customProgramCacheKey = () => 'stone-cells'
  })

  const shadowPicture = new THREE.CanvasTexture(paintShadow())
  const shadowShape = new THREE.PlaneGeometry(1, 1)
  const shadowPaint = new THREE.MeshBasicMaterial({ map: shadowPicture, transparent: true, depthWrite: false })
  disposables.push(shadowPicture, shadowShape, shadowPaint)
  const surroundings = new THREE.CanvasTexture(paintSurroundings())
  surroundings.mapping = THREE.EquirectangularReflectionMapping
  surroundings.colorSpace = THREE.SRGBColorSpace
  disposables.push(surroundings)
  PROPS.forEach(({ position, turn, size, shadow: shadowSize, foot = 0 }, index) => {
    const prop = props[index]
    if (!prop) return
    prop.position.set(...position)
    prop.scale.setScalar(size)
    prop.rotation.y = turn
    place(prop)
    prop.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const material = object.material as ThreeModule.MeshStandardMaterial
      // Only metal mirrors what is around it.
      if (!material.metalnessMap) return
      material.envMap = surroundings
      material.envMapIntensity = 1.3
      disposables.push(material.metalnessMap)
    })
    const shadow = new THREE.Mesh(shadowShape, shadowPaint)
    shadow.position.set(position[0] + foot, position[1] + 0.002, position[2])
    shadow.scale.set(...shadowSize, 1)
    shadow.rotation.set(-Math.PI / 2, 0, turn)
    scene.add(shadow)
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
  /** Seconds of the breath of the glow, and how much of it is there now. */
  let breathing = 0
  let glowShare = 0
  const progress = () => THREE.MathUtils.clamp((risen - RISE_DELAY) / RISE_SECONDS, 0, 1)

  return {
    scenes: [[scene, camera]],
    rehearsal: (renderer) => [
      () => {
        const size = renderer.getSize(new THREE.Vector2())
        renderer.setViewport(0, 0, 1, 1)
        renderer.render(scene, camera)
        renderer.setViewport(0, 0, size.x, size.y)
      },
    ],
    get inPlace() {
      return progress() === 1
    },
    update(deltaSeconds, shown, news = false, still = false) {
      risen = shown ? Math.min(risen + deltaSeconds, RISE_DELAY + RISE_SECONDS) : 0
      const step = Number.isFinite(deltaSeconds) ? deltaSeconds : 0
      glowShare = still ? Number(news) : THREE.MathUtils.clamp(glowShare + (news ? 1 : -1) * NEWS_RATE * step, 0, 1)
      breathing = (breathing + step) % NEWS_GLOW.breath
      const breath = 0.5 - 0.5 * Math.cos((2 * Math.PI * breathing) / NEWS_GLOW.breath)
      newsGlow.value = glowShare * (still ? NEWS_STILL : NEWS_FULL * (0.12 + 0.88 * breath))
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
