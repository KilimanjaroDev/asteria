import type * as ThreeModule from 'three'
import { createDrape } from './drape'
import { createIvy } from './ivy'
import { createNightStars } from './nightStars'
import { createTorch } from './torch'
import { keepOnCardOnly } from './warmUp'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Three = typeof ThreeModule

/**
 * The fairy-tale evening around the full-height figure: a deep blue night over a
 * meadow, with woods far off on the horizon, all painted in code. The figure stands on the
 * origin facing +Z, on the steps of a stone arch that is loaded separately.
 */
export type EveningScene = {
  /**
   * Moves the stars, the torch and the wind in the ivy and the cloth on; without it they stand still. `closeUp`:
   * how far the camera is from the full figure (0) to the face (1).
   */
  update: (deltaSeconds: number, camera: ThreeModule.PerspectiveCamera, closeUp: number) => void
  /** Has the shadow on the stones worked out anew in the next drawing; otherwise it stays as it was. */
  refreshShadow: () => void
  dispose: () => void
}

/**
 * Colour the meadow fades into. The night is kept dark, so that skin of any
 * tone stands out against it.
 */
const HAZE = '#081026'
/** The woods on the horizon, barely darker than the sky behind them. */
const WOODS = '#0a152e'
/** The arch with its steps; its floor is at height 0. */
const ARCH_URL = '/models/scene/arch.glb'
/** Brightens the stone of the cells (see stoneCells.ts). */
export const ARCH_BRIGHTNESS = 1.4
/**
 * The paint over the white plaster of the arch and its wall, as linear red, green and blue. The
 * lilac evening light turns it into the parchment colour of the cells of the main screen.
 */
const ARCH_PAINT = [1.02, 1.2, 0.93] as const
/** Metres from the floor of the arch down to the grass. */
const GRASS_DEPTH = 0.23

/** Repeatable random numbers, so the landscape looks the same every time. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  return canvas
}

function paintSky(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas
  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0.2, '#01030c')
  sky.addColorStop(0.45, '#040a20')
  sky.addColorStop(0.58, '#081434')
  sky.addColorStop(0.68, '#12254c')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)
}

function paintFirs(context: CanvasRenderingContext2D, color: string, floor: number, size: number, seed: number) {
  const random = createRandom(seed)
  context.fillStyle = color
  for (let x = -20; x < context.canvas.width + 20; x += size * (0.22 + random() * 0.5)) {
    const treeHeight = size * (0.65 + random() * 0.7)
    for (let tier = 0; tier < 4; tier += 1) {
      const top = floor - treeHeight + tier * treeHeight * 0.2
      const half = treeHeight * 0.2 * (0.4 + tier * 0.2)
      context.beginPath()
      context.moveTo(x - half, top + treeHeight * 0.34)
      context.lineTo(x, top)
      context.lineTo(x + half, top + treeHeight * 0.34)
      context.fill()
    }
    context.fillRect(x - treeHeight * 0.025, floor - treeHeight * 0.2, treeHeight * 0.05, treeHeight * 0.4)
  }
}

function paintGrass(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas
  const random = createRandom(5)
  context.fillStyle = '#6c7a48'
  context.fillRect(0, 0, width, height)
  for (let i = 0; i < 9000; i += 1) {
    context.strokeStyle = random() < 0.5 ? 'rgba(60, 74, 42, 0.5)' : 'rgba(158, 160, 88, 0.45)'
    const x = random() * width
    const y = random() * height
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + (random() - 0.5) * 5, y - 4 - random() * 9)
    context.stroke()
  }
}

function paintGlow(context: CanvasRenderingContext2D, stops: readonly (readonly [number, string])[]) {
  const half = context.canvas.width / 2
  const glow = context.createRadialGradient(half, half, 0, half, half, half)
  for (const [offset, color] of stops) glow.addColorStop(offset, color)
  context.fillStyle = glow
  context.fillRect(0, 0, half * 2, half * 2)
}

/** The arch model, or undefined if it cannot be loaded: the figure then stands on the grass. */
export async function loadArch(loader: GLTFLoader) {
  try {
    return (await loader.loadAsync(ARCH_URL)).scene
  } catch (error) {
    console.warn('The stone arch could not be loaded.', error)
    return undefined
  }
}

export function createEveningScene(THREE: Three, scene: ThreeModule.Scene, arch?: ThreeModule.Group): EveningScene {
  const disposables: { dispose: () => void }[] = []
  function keep<T extends { dispose: () => void }>(item: T) {
    disposables.push(item)
    return item
  }
  function textureOf(canvas: HTMLCanvasElement) {
    const texture = keep(new THREE.CanvasTexture(canvas))
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  }

  /** A painted, unlit picture standing upright in the distance. */
  function addPicture(
    canvas: HTMLCanvasElement,
    width: number,
    position: readonly [number, number, number],
    order: number,
  ) {
    const mesh = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(width, (width * canvas.height) / canvas.width)),
      keep(
        new THREE.MeshBasicMaterial({
          map: textureOf(canvas),
          transparent: true,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
      ),
    )
    mesh.position.set(...position)
    mesh.renderOrder = order
    scene.add(mesh)
    return mesh
  }

  // Far to near: each layer slides at its own speed when the camera moves.
  addPicture(paint(1024, 1024, paintSky), 50, [0, 9, -60], -10)

  const stars = keep(createNightStars(THREE, scene))

  addPicture(
    paint(2048, 128, (context) => {
      paintFirs(context, WOODS, 110, 19, 47)
      context.fillRect(0, 106, 2048, 22)
    }),
    44,
    [0, 0.75, -55],
    -5,
  )

  // The meadow fades into the night.
  scene.fog = new THREE.Fog(HAZE, 12, 62)
  const grass = textureOf(paint(512, 512, paintGrass))
  grass.wrapS = THREE.RepeatWrapping
  grass.wrapT = THREE.RepeatWrapping
  grass.repeat.set(34, 37)
  grass.anisotropy = 8
  const ground = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(64, 70)),
    keep(new THREE.MeshStandardMaterial({ map: grass, color: 0x5d6f96, roughness: 1 })),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, arch ? -GRASS_DEPTH : 0, -25)
  ground.receiveShadow = true
  scene.add(ground)

  const torch = arch && keep(createTorch(THREE, scene))
  if (arch) {
    scene.add(arch)
    arch.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
      keep(object.geometry)
      const material = keep(object.material as ThreeModule.MeshStandardMaterial)
      material.color.setRGB(...ARCH_PAINT)
      // The stones are open at the back, so their fronts cast the shadows.
      material.shadowSide = THREE.DoubleSide
      for (const texture of [material.map, material.normalMap]) {
        if (!texture) continue
        texture.anisotropy = 8
        keepOnCardOnly(texture)
        keep(texture)
      }
    })
  }

  const ivy = arch && keep(createIvy(THREE, scene, arch, 'arch'))
  const drape = arch && keep(createDrape(THREE, scene))

  // Soft shadow under the feet.
  const shadow = addPicture(
    paint(128, 128, (context) =>
      paintGlow(context, [
        [0, 'rgba(24, 16, 30, 0.75)'],
        [0.5, 'rgba(24, 16, 30, 0.4)'],
        [1, 'rgba(24, 16, 30, 0)'],
      ]),
    ),
    1.1,
    [0, 0.004, 0],
    1,
  )
  shadow.rotation.x = -Math.PI / 2

  // Light: soft sky all round, a warm key and a cool edge from behind. The
  // torch adds its own.
  const keyLight = new THREE.DirectionalLight(0xffe6cf, 2.7)
  keyLight.position.set(-1.1, 2.2, 2.6)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.radius = 2
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.02
  keyLight.shadow.autoUpdate = false
  keyLight.shadow.needsUpdate = true
  keyLight.target.position.set(0, 1.2, 0)
  keyLight.position.add(keyLight.target.position)
  scene.add(keyLight.target)
  Object.assign(keyLight.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 0.5, far: 7 })
  keep(keyLight)
  const rimLight = new THREE.DirectionalLight(0xa9b4ff, 2.6)
  rimLight.position.set(-1.8, 2, -1.8)
  scene.add(new THREE.HemisphereLight(0xe6cdea, 0x9a6a50, 1.7), keyLight, rimLight)

  return {
    update: (deltaSeconds, camera, closeUp) => {
      stars.update(deltaSeconds, camera)
      torch?.update(deltaSeconds, camera, closeUp)
      ivy?.update(deltaSeconds)
      drape?.update(deltaSeconds)
    },
    refreshShadow: () => {
      keyLight.shadow.needsUpdate = true
    },
    dispose: () => {
      for (const item of disposables) item.dispose()
    },
  }
}
