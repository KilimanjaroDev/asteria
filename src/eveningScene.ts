import type * as ThreeModule from 'three'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Three = typeof ThreeModule

/**
 * The fairy-tale evening around the full-height figure: a sunset sky over
 * wooded hills and a meadow, all painted in code. The figure stands on the
 * origin facing +Z, on the steps of a stone arch that is loaded separately.
 */
export type EveningScene = {
  dispose: () => void
}

const STAR_COUNT = 160
/** The arch with its steps; its floor is at height 0. */
const ARCH_URL = '/models/scene/arch.glb'
/** Brightens the stone, whose photo is darker than the painted evening. */
const ARCH_BRIGHTNESS = 1.4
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
  sky.addColorStop(0.2, '#3d3a7c')
  sky.addColorStop(0.42, '#7c569b')
  sky.addColorStop(0.55, '#d27a90')
  sky.addColorStop(0.64, '#f9a878')
  sky.addColorStop(0.7, '#ffd9a0')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)

  // Long sunset clouds, lit from below.
  const random = createRandom(11)
  for (let i = 0; i < 40; i += 1) {
    const radius = 40 + random() * 110
    context.save()
    context.translate(random() * width, height * (0.38 + random() * 0.27))
    context.scale(1, 0.09 + random() * 0.06)
    const cloud = context.createRadialGradient(0, 0, 0, 0, 0, radius)
    cloud.addColorStop(0, random() < 0.5 ? 'rgba(255, 205, 170, 0.5)' : 'rgba(255, 160, 150, 0.42)')
    cloud.addColorStop(1, 'rgba(255, 170, 150, 0)')
    context.fillStyle = cloud
    context.fillRect(-radius, -radius, radius * 2, radius * 2)
    context.restore()
  }
}

/** Fills everything below a wavy line. `base` and `swing` are in pixels. */
function paintRidge(context: CanvasRenderingContext2D, color: string, base: number, swing: number, phase: number) {
  const { width, height } = context.canvas
  context.fillStyle = color
  context.beginPath()
  context.moveTo(0, height)
  for (let x = 0; x <= width; x += 8) {
    const t = (x / width) * Math.PI * 2
    const wave = Math.sin(t * 2 + phase) * 0.5 + Math.sin(t * 5 + phase * 2.3) * 0.3 + Math.sin(t * 11 + phase) * 0.12
    context.lineTo(x, base - wave * swing)
  }
  context.lineTo(width, height)
  context.fill()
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

  const random = createRandom(23)
  const starPositions = new Float32Array(STAR_COUNT * 3)
  for (let i = 0; i < STAR_COUNT; i += 1) {
    starPositions.set([(random() - 0.5) * 30, 4.5 + random() ** 0.7 * 14, -59], i * 3)
  }
  const starGeometry = keep(new THREE.BufferGeometry())
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  const stars = new THREE.Points(
    starGeometry,
    keep(
      new THREE.PointsMaterial({
        color: 0xfff3d6,
        size: 2.2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    ),
  )
  stars.renderOrder = -9
  scene.add(stars)

  addPicture(
    paint(2048, 768, (context) => {
      paintRidge(context, '#b987a8', 430, 95, 0.6)
      paintRidge(context, '#93699c', 500, 50, 2.1)
    }),
    30,
    [0, -0.3, -45],
    -7,
  )
  addPicture(
    paint(2048, 512, (context) => {
      paintFirs(context, '#5c4a7d', 325, 120, 31)
      paintRidge(context, '#5c4a7d', 300, 26, 1.2)
    }),
    22,
    [0, -0.3, -28],
    -6,
  )
  addPicture(
    paint(2048, 512, (context) => {
      paintFirs(context, '#3f4163', 350, 160, 47)
      paintRidge(context, '#3f4163', 330, 20, 3.4)
    }),
    15,
    [0, -0.1, -17],
    -5,
  )

  // The meadow fades into the evening haze.
  scene.fog = new THREE.Fog(0x3f4163, 9, 24)
  const grass = textureOf(paint(512, 512, paintGrass))
  grass.wrapS = THREE.RepeatWrapping
  grass.wrapT = THREE.RepeatWrapping
  grass.repeat.set(16, 16)
  grass.anisotropy = 8
  const ground = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(30, 24)),
    keep(new THREE.MeshStandardMaterial({ map: grass, roughness: 1 })),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, arch ? -GRASS_DEPTH : 0, -5)
  ground.receiveShadow = true
  scene.add(ground)

  if (arch) {
    scene.add(arch)
    arch.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.castShadow = true
      object.receiveShadow = true
      keep(object.geometry)
      const material = keep(object.material as ThreeModule.MeshStandardMaterial)
      material.color.setScalar(ARCH_BRIGHTNESS)
      for (const texture of [material.map, material.normalMap]) {
        if (!texture) continue
        texture.anisotropy = 8
        keep(texture)
      }
    })
  }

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

  // Light: sunset sky all round, a warm key, a cool edge from behind, and a
  // low warm light from the right, where a torch will hang later.
  const keyLight = new THREE.DirectionalLight(0xffe6cf, 2.7)
  keyLight.position.set(-1.1, 2.2, 2.6)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.radius = 4
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.02
  keyLight.target.position.set(0, 1.2, 0)
  keyLight.position.add(keyLight.target.position)
  scene.add(keyLight.target)
  Object.assign(keyLight.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 0.5, far: 7 })
  keep(keyLight)
  const rimLight = new THREE.DirectionalLight(0xa9b4ff, 2.6)
  rimLight.position.set(-1.8, 2, -1.8)
  const torchLight = new THREE.PointLight(0xff9a50, 6.5, 0, 1.6)
  torchLight.position.set(1.15, 0.95, 0.85)
  scene.add(new THREE.HemisphereLight(0xe6cdea, 0x9a6a50, 1.7), keyLight, rimLight, torchLight)

  return {
    dispose: () => {
      for (const item of disposables) item.dispose()
    },
  }
}
