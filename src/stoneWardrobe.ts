import type * as ThreeModule from 'three'
import boots from '../img/clothes/boots.webp'
import femaleShirt from '../img/clothes/female-shirt.webp'
import femaleTrousers from '../img/clothes/female-trousers.webp'
import maleShirt from '../img/clothes/male-shirt.webp'
import maleTrousers from '../img/clothes/male-trousers.webp'
import { ARCH_BRIGHTNESS } from './eveningScene'
import { createIvy } from './ivy'
import { CELLS_PAINT } from './stoneCells'
import { createMosaicGlass, SEEN_CELLS } from './mosaicGlass'
import { createStainedGlass } from './stainedGlass'
import { GARMENT_IDS, type GarmentId } from './clothes'
import { COUNTER, createShop } from './shop'
import type { Ware } from './goods'
import signPicture from '../img/shop-sign.webp'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { keepOnCardOnly, type Warmable } from './warmUp'

/** The niches for the clothes: middle and size in metres. */
const NICHES: Record<GarmentId, { x: number; y: number; width: number; height: number }> = {
  shirt: { x: 0, y: 1.02, width: 0.34, height: 0.87 },
  trousers: { x: 0.405, y: 0.595, width: 0.26, height: 0.98 },
  boots: { x: 0, y: 0.273, width: 0.34, height: 0.35 },
}
/** The clothes in the Inventory are drawn pictures; on the figure they are cloth. */
const PICTURES: Record<'woman' | 'man', Record<GarmentId, string>> = {
  woman: { shirt: femaleShirt, trousers: femaleTrousers, boots },
  man: { shirt: maleShirt, trousers: maleTrousers, boots },
}
/** The cells of the second window, from the top left one on, row by row. */
const CELL_COLUMNS = [-0.4215, -0.1405, 0.1405, 0.4215] as const
const CELL_ROWS = 5
const CELL = { width: 0.233, height: 0.226, top: 1.3214, pitch: 0.2741 }
/** The round windows in the gables: middle in metres. The side ones are buttons. */
const WINDOW_SIZE = 0.2
const WINDOWS = { left: [-0.374, 2.237, -0.045], middle: [0, 2.46, 0.003], right: [0.374, 2.237, -0.045] } as const
/** The windows in the arch over the second window: the left one is the way back. */
const ARCH_WINDOWS = { left: [-0.31, 1.86, -0.002], rose: [0, 2.235, -0.004], right: [0.31, 1.855, -0.004] } as const
const ARCH_WINDOW_SIZE = 0.24
/** The stone ring round the arrow in the arch reaches this far; in the shop, which has no arch, a copy of it stands on the counter. */
const ARCH_RING = 0.123
const SHOP_WINDOW = [-0.55, COUNTER + ARCH_RING - 0.008, ARCH_WINDOWS.left[2]] as const
/** The wooden sign beside the sapphire trefoil, which shows the way to the shop: middle and size in metres, depth, and how far its point is raised (radians). */
const SIGN = { x: 0.405, y: 1.652, width: 0.47, height: 0.21, depth: 0.135, tilt: 0.13 } as const
/**
 * The light in a cell of the shop: green behind what the player has the gold for, red behind what is too dear.
 * `core`, `edge` and `spill` are the light on the stone as in LIGHT_FRAGMENT, `glass` the colour of the sun in the glass.
 */
const SUN_LIGHT = { core: [0.5, 0.31, -0.02], edge: [0.38, 0.15, -0.22], spill: [0.3, 0.16, -0.1] } as const
const WARE_LIGHTS = {
  enough: { core: [-0.02, 0.36, -0.04], edge: [-0.2, 0.26, -0.2], spill: [-0.12, 0.24, -0.1], glass: [0.62, 1.04, 0.62] },
  short: { core: [0.34, -0.06, -0.1], edge: [0.26, -0.2, -0.24], spill: [0.24, -0.12, -0.14], glass: [1.12, 0.76, 0.74] },
} as const
/** Depth at which a picture hangs: a little inside the ends of the shelves. */
const PICTURE_DEPTH = -0.13
/** The part of the width and height that a picture takes: of a niche of the first window, and of a cell. */
const NICHE_FILL = 0.98
const CELL_FILL = 0.88
/** Seconds the light in a niche takes to come up when a garment is put on, or to go out. */
const LIGHT_SECONDS = 0.7
/** Metres before the stone where the warm light lies over a niche, and how far it spills over the frame. */
const LIGHT_DEPTH = 0.03
const LIGHT_SPILL = 0.07

/** Just before the glass: where the shadow of a garment lies, how far its plane goes on behind the stone, and how far the shadow falls aside and down (metres). */
const SHADOW_DEPTH = -0.195
const SHADOW_SPARE = 0.05
const SHADOW_ASIDE = 0.022
const SHADOW_DOWN = 0.03

const FLAT_VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
/** The sun that comes through the glass of the niche: it brightens the stone that is there, so that its grain stays. */
const LIGHT_FRAGMENT = /* glsl */ `
uniform vec2 opening;
uniform float level;
uniform float time;
uniform vec3 coreLight;
uniform vec3 edgeLight;
uniform vec3 spillLight;
varying vec2 at;
void main() {
  vec2 place = (at - 0.5) * (opening + ${(2 * LIGHT_SPILL).toFixed(3)});
  vec2 out2 = abs(place) - opening * 0.5;
  float inside = 1.0 - smoothstep(-0.012, 0.004, max(out2.x, out2.y));
  float spill = exp(-length(max(out2, 0.0)) / 0.022) * (1.0 - smoothstep(0.5, 1.0, max(out2.x, out2.y) / ${LIGHT_SPILL.toFixed(3)}));
  float core = exp(-dot(place / vec2(0.17, 0.3), place / vec2(0.17, 0.3)));
  float flame = 1.0 + 0.035 * sin(time * 2.1 + opening.y * 9.0) + 0.02 * sin(time * 5.3 + opening.x * 40.0);
  vec3 warm = mix(edgeLight, coreLight, core);
  vec3 glow = warm * inside + spillLight * spill * (1.0 - inside);
  // The blending multiplies what is behind by twice this.
  gl_FragColor = vec4(0.5 + 0.5 * glow * level * flame, 1.0);
}`
/** The soft shadow of a garment on the sunny glass behind it, which draws its outline: its own picture, blurred by reading the small copies of it. */
const SHADOW_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform float level;
/** The size of the plane in sizes of the picture. */
uniform vec2 room;
/** How far the shadow falls, in the same sizes. */
uniform vec2 fall;
varying vec2 at;
float shape(vec2 off) {
  vec2 place = (at - 0.5) * room + 0.5 + fall + off;
  vec2 inside = smoothstep(-0.06, 0.06, place) * smoothstep(-0.06, 0.06, 1.0 - place);
  return texture2D(map, clamp(place, 0.0, 1.0), 4.0).a * inside.x * inside.y;
}
void main() {
  float shade = shape(vec2(0.0)) * 0.2;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * 0.7854;
    shade += shape(vec2(cos(turn), sin(turn)) * (i % 2 == 0 ? 0.04 : 0.085)) * 0.1;
  }
  gl_FragColor = vec4(0.2, 0.08, 0.02, 0.85 * shade * level);
}`

type Three = typeof ThreeModule
type Box = { x: number; y: number; width: number; height: number }

/** The windows of the Inventory, side by side from left to right: what the figure wears, the things that are not worn, and the shop. */
export type InventoryView = 'wardrobe' | 'storage' | 'shop'
type View = InventoryView
const VIEWS = ['wardrobe', 'storage', 'shop'] as const satisfies readonly View[]
/** What the page can lay an element over; `cell-0` is the first cell of the second window. */
export type WardrobePlace = GarmentId | `cell-${number}` | 'window-left' | 'window-right' | 'window-back' | 'window-shop' | 'window-shop-back' | 'sign-shop'

function cellBox(index: number): Box {
  const row = Math.min(Math.floor(index / CELL_COLUMNS.length), CELL_ROWS - 1)
  return { x: CELL_COLUMNS[index % CELL_COLUMNS.length], y: CELL.top - row * CELL.pitch, width: CELL.width, height: CELL.height }
}

function boxOf(place: WardrobePlace): Box {
  if (place === 'window-left' || place === 'window-right') {
    const [x, y] = WINDOWS[place === 'window-left' ? 'left' : 'right']
    return { x, y, width: WINDOW_SIZE, height: WINDOW_SIZE }
  }
  if (place === 'window-shop-back') return { x: SHOP_WINDOW[0], y: SHOP_WINDOW[1], width: ARCH_WINDOW_SIZE, height: ARCH_WINDOW_SIZE }
  if (place === 'window-back') return { x: ARCH_WINDOWS.left[0], y: ARCH_WINDOWS.left[1], width: ARCH_WINDOW_SIZE, height: ARCH_WINDOW_SIZE }
  if (place === 'window-shop') return { x: ARCH_WINDOWS.right[0], y: ARCH_WINDOWS.right[1], width: ARCH_WINDOW_SIZE, height: ARCH_WINDOW_SIZE }
  if (place === 'sign-shop') return SIGN
  if (place in NICHES) return NICHES[place as GarmentId]
  return cellBox(Number(place.slice('cell-'.length)))
}

/**
 * The stone wardrobe of the Inventory: a Gothic shrine with seven niches for what the
 * figure wears. It rises over the darkened main screen and fills the whole view. Like the cells, it
 * is drawn after the evening scene, with its own camera.
 *
 * A second window, for the things that are not worn, stands to the right of it: the same lower part, with
 * even cells, under one great Gothic arch with a rose window. A third one, the shop, stands to the right of
 * that: the same lower part with the same cells, and instead of the arch the merchant, who stands behind it.
 */
export type StoneWardrobe = Warmable & {
  /** Some of it is in the view. */
  readonly isInView: boolean
  /** Moves the wardrobe up into the view (`shown`) or back down out of it, and the view sideways to one of its windows. */
  update: (deltaSeconds: number, shown: boolean, view: InventoryView) => void
  /** Draws the wardrobe over the finished frame, or over the kept picture of it (see Backdrop). */
  draw: (renderer: ThreeModule.WebGLRenderer, width: number, height: number, backdrop: Backdrop) => void
  /** Hangs the picture of a garment in its niche, and a copy for the second window. */
  hang: (id: GarmentId) => Promise<void>
  /** What is on hangs in its lit niche; what is off lies in the second window, and its niche is empty. What is still for sale lies in the shop. */
  mark: (worn: readonly GarmentId[], wares: readonly Ware[]) => void
  /** A niche, a cell or a round window on the screen, in CSS pixels. */
  placeAt: (place: WardrobePlace, width: number, height: number) => { left: number; top: number; width: number; height: number }
  dispose: () => void
}

/**
 * What is behind the wardrobe: the frame just drawn (`live`), the same frame but kept as a picture too
 * (`keep`), or that picture (`kept`), so that the main screen need not be drawn again while the wardrobe moves or stands before it.
 */
export type Backdrop = 'live' | 'keep' | 'kept'

const WARDROBE_URL = '/models/scene/wardrobe.glb'

/** The size of the model in metres, with a little air at the sides and over the peak. */
const MODEL_WIDTH = 1.45
const MODEL_HEIGHT = 2.95
/** Middle of the height of the second window, from its foot to the peak of its arch. */
const STORAGE_MIDDLE = 1.34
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
/** Going down is quicker and moves most in the middle, where the sound of the stone is loudest. */
const SINK_SECONDS = 0.65
/** Seconds the view takes from one window to the other. */
const SLIDE_SECONDS = 0.7

/** A copy of a shape with only the triangles that lie wholly within a circle, seen from the front. */
function onlyWithin(geometry: ThreeModule.BufferGeometry, x: number, y: number, radius: number): ThreeModule.BufferGeometry {
  const position = geometry.attributes.position
  const index = geometry.index
  const corner = (k: number) => (index ? index.getX(k) : k)
  const kept: number[] = []
  const count = index ? index.count : position.count
  for (let k = 0; k < count; k += 3) {
    if ([0, 1, 2].every((j) => Math.hypot(position.getX(corner(k + j)) - x, position.getY(corner(k + j)) - y) <= radius)) kept.push(corner(k), corner(k + 1), corner(k + 2))
  }
  const part = geometry.clone()
  part.setIndex(kept)
  return part
}

export async function loadStoneWardrobe(THREE: Three, loader: GLTFLoader, wearer: 'woman' | 'man'): Promise<StoneWardrobe> {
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
      keepOnCardOnly(texture)
      disposables.push(texture)
    }
  })

  /** What only one of the two windows shows. */
  const views: Record<View, ThreeModule.Group> = { wardrobe: new THREE.Group(), storage: new THREE.Group(), shop: new THREE.Group() }
  const ivies = [createIvy(THREE, scene, model, 'wardrobe'), createIvy(THREE, views.wardrobe, model, 'wardrobeOwn')]
  for (const [view, name] of [['wardrobe', 'WardrobeNiches'], ['storage', 'StorageCells'], ['storage', 'StorageArch']] as const) {
    const stones = model.getObjectByName(name)
    if (stones) views[view].add(stones)
    scene.add(views[view])
  }
  scene.add(views.shop)
  // The shop has the same cells: a copy that shares their shape and paint. Of the arch it has only the ring of the arrow.
  const cells = views.storage.getObjectByName('StorageCells')
  if (cells) views.shop.add(cells.clone())
  views.storage.getObjectByName('StorageArch')?.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const [x, y] = ARCH_WINDOWS.left
    const shape = onlyWithin(object.geometry, x, y, ARCH_RING)
    disposables.push(shape)
    if (!shape.index?.count) return
    const ring = new THREE.Mesh(shape, object.material)
    ring.position.set(SHOP_WINDOW[0] - x, SHOP_WINDOW[1] - y, 0)
    ring.castShadow = true
    ring.receiveShadow = true
    views.shop.add(ring)
  })
  // The furniture has no back: behind the shelves of both windows is stained glass.
  const [mosaic, storageMosaic, shop] = await Promise.all([
    createMosaicGlass(THREE, views.wardrobe, 'wardrobe', GARMENT_IDS.map((id) => NICHES[id])),
    createMosaicGlass(THREE, views.storage, 'storage', SEEN_CELLS),
    createShop(THREE, loader, views.shop),
  ])
  const shineInShop = storageMosaic.repeatIn(views.shop)
  const glass = createStainedGlass(THREE)
  glass.add(views.wardrobe, 'arrowLeft', 'ruby', WINDOWS.left, { isButton: true })
  glass.add(views.wardrobe, 'trefoil', 'emerald', WINDOWS.middle)
  // The arrow that leads to where a garment has just gone flares up.
  const flareToStorage = glass.add(views.wardrobe, 'arrowRight', 'sapphire', WINDOWS.right, { isButton: true })
  const flareToWardrobe = glass.add(views.storage, 'arrowLeft', 'ruby', ARCH_WINDOWS.left, { isButton: true, scale: 1.18 })
  glass.add(views.storage, 'rose', 'emerald', ARCH_WINDOWS.rose)
  glass.add(views.storage, 'largeTrefoil', 'sapphire', ARCH_WINDOWS.right, { isButton: true })
  glass.add(views.shop, 'arrowLeft', 'ruby', SHOP_WINDOW, { isButton: true, scale: 1.18 })
  disposables.push(...ivies, mosaic, storageMosaic, glass, shop)
  const signMap = await new THREE.TextureLoader().loadAsync(signPicture)
  signMap.colorSpace = THREE.SRGBColorSpace
  signMap.anisotropy = 4
  const signShape = new THREE.PlaneGeometry(SIGN.width, SIGN.height)
  const signPaint = new THREE.MeshBasicMaterial({ map: signMap, transparent: true, alphaTest: 0.02, toneMapped: false })
  const sign = new THREE.Mesh(signShape, signPaint)
  sign.position.set(SIGN.x, SIGN.y, SIGN.depth)
  sign.rotation.z = SIGN.tilt
  sign.castShadow = true
  views.storage.add(sign)
  disposables.push(signMap, signShape, signPaint)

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
  keyLight.shadow.autoUpdate = false
  Object.assign(keyLight.shadow.camera, { left: -1, right: 1, top: 1.5, bottom: -1.5, near: 0.5, far: 7 })
  disposables.push(keyLight)
  const rimLight = new THREE.DirectionalLight(0xfff0dc, 1.3)
  rimLight.position.set(-1.8, 2, -1.8)
  const torchLight = new THREE.DirectionalLight(0xff9a4a, 0.45)
  torchLight.position.set(2.4, 1.6, 1.4)
  scene.add(new THREE.HemisphereLight(0xf2ece2, 0xa8947c, 1.7), keyLight, keyLight.target, rimLight, torchLight)

  const camera = new THREE.PerspectiveCamera()
  camera.position.set(0, CAMERA_HEIGHT, FRONT + CAMERA_DISTANCE)
  /** Fits the model to the view: the first window stands on the bottom edge, the second in the middle. Only the frame moves, so upright lines stay upright. */
  function fit(view: View, width: number, height: number) {
    const metre = Math.min(width / MODEL_WIDTH, height / MODEL_HEIGHT)
    const across = width / (metre * Math.min(width / MODEL_WIDTH / metre, STRETCH))
    const up = height / (metre * Math.min(height / MODEL_HEIGHT / metre, STRETCH))
    const floor = view === 'wardrobe' ? 0 : up / 2 - STORAGE_MIDDLE
    const near = 1
    const share = near / CAMERA_DISTANCE
    camera.projectionMatrix.makePerspective(
      (-across / 2) * share,
      (across / 2) * share,
      (up - floor - CAMERA_HEIGHT) * share,
      (-floor - CAMERA_HEIGHT) * share,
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

  // The kept picture holds finished colours, so it is laid down as it is, with the night over it.
  const picture = { value: null as ThreeModule.FramebufferTexture | null }
  const nightfall = { value: 0 }
  const picturePaint = new THREE.ShaderMaterial({
    uniforms: { picture, night: { value: new THREE.Vector3(...new THREE.Color(SHADE_COLOR).convertLinearToSRGB().toArray()) }, nightfall },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D picture; uniform vec3 night; uniform float nightfall; varying vec2 at; void main() { gl_FragColor = vec4(mix(texture2D(picture, at).rgb, night, nightfall), 1.0); }',
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  })
  const pictureScene = new THREE.Scene()
  const picturePlane = new THREE.Mesh(shadeShape, picturePaint)
  picturePlane.frustumCulled = false
  pictureScene.add(picturePlane)
  disposables.push(picturePaint)
  const bufferSize = new THREE.Vector2()

  function keepPicture(renderer: ThreeModule.WebGLRenderer) {
    renderer.getDrawingBufferSize(bufferSize)
    const { x, y } = bufferSize
    if (picture.value?.image.width !== x || picture.value.image.height !== y) {
      picture.value?.dispose()
      picture.value = new THREE.FramebufferTexture(x, y)
    }
    renderer.copyFramebufferToTexture(picture.value)
  }

  /** How dark the night behind the wardrobe is, 0 to 1. */
  let dusk = 0
  /** How far the wardrobe is below its place: 0 stands there, 1 is out of the view. */
  let sunk = 1
  /** The present move up or down: where it began, and how much of its time has passed. */
  let move = { up: false, from: 1, passed: 1 }
  /** Where the view is: at the first window (0), at the second (1) or at the shop (2), or between them. */
  let slid = 0
  let drawn: View | undefined
  // Only leaves stir here, too little to miss it in their shadows, so a shadow is worked out only when the
  // things in the niches change. Each window keeps its own, or both would be made in every frame of a slide.
  const shadowMaps: Record<View, ThreeModule.DirectionalLightShadow['map']> = { wardrobe: null, storage: null, shop: null }
  const staleShadows = new Set<View>(VIEWS)
  const refreshShadows = () => {
    for (const view of VIEWS) staleShadows.add(view)
  }
  type Lit = ThreeModule.Mesh<ThreeModule.PlaneGeometry, ThreeModule.ShaderMaterial>
  type Hung = {
    garment: ThreeModule.Mesh<ThreeModule.PlaneGeometry, ThreeModule.MeshBasicMaterial>
    stored: ThreeModule.Mesh
    light: Lit
    shadow: Lit
    /** The same sun and shadow in the cell of the second window. */
    storedLight: Lit
    storedShadow: Lit
    /** The same thing in the shop, while it is for sale. */
    ware: ThreeModule.Mesh
    wareLight: Lit
    wareShadow: Lit
    /** The cell it lies in while it is not worn. */
    cell?: number
    ratio: number
    /** Undefined until it is first known. */
    isOn?: boolean
    /** How far the niche is lit, 0 to 1. */
    lit: number
  }
  const hung = new Map<GarmentId, Hung>()
  const flicker = { value: 0 }

  function light(id: GarmentId, thing: Hung, lit: number) {
    thing.lit = lit
    const shown = THREE.MathUtils.smoothstep(lit, 0, 1)
    if (thing.garment.visible !== lit > 0) refreshShadows()
    thing.garment.visible = lit > 0
    thing.garment.material.opacity = shown
    mosaic.shine(GARMENT_IDS.indexOf(id), shown)
    for (const part of [thing.light, thing.shadow]) {
      part.visible = lit > 0
      part.material.uniforms.level.value = shown
    }
    shineInCells()
  }

  /**
   * The sun behind the cells of the second window: it shines behind what lies there, and comes up slowly when a
   * garment is taken off; what is put on is gone from its cell at once, and so is its light.
   */
  function shineInCells() {
    const levels = SEEN_CELLS.map(() => 0)
    for (const thing of hung.values()) {
      const level = thing.isOn === false && thing.cell !== undefined ? 1 - THREE.MathUtils.smoothstep(thing.lit, 0, 1) : 0
      if (thing.cell !== undefined) levels[thing.cell] = Math.max(levels[thing.cell], level)
      for (const part of [thing.storedLight, thing.storedShadow]) {
        part.visible = level > 0
        part.material.uniforms.level.value = level
      }
    }
    levels.forEach((level, cell) => storageMosaic.shine(cell, level))
  }

  let isDisposed = false
  const pictureLoader = new THREE.TextureLoader()
  const pictureShape = new THREE.PlaneGeometry(1, 1)
  disposables.push(pictureShape)

  /** Fits a picture into a niche or a cell, whole and in its own proportions, with the sun and the shadow behind it. */
  function fitInto(thing: ThreeModule.Mesh, ratio: number, box: Box, fill: number, glow: Lit, shadow: Lit) {
    const { x, y, width, height } = box
    const tall = Math.min(width / ratio, height) * fill
    thing.scale.set(tall * ratio, tall, 1)
    thing.position.set(x, y, PICTURE_DEPTH)
    glow.material.uniforms.opening.value.set(width, height)
    glow.position.set(x, y, LIGHT_DEPTH)
    glow.scale.set(width + 2 * LIGHT_SPILL, height + 2 * LIGHT_SPILL, 1)
    shadow.scale.set(width + 2 * SHADOW_SPARE, height + 2 * SHADOW_SPARE, 1)
    shadow.position.set(x, y, SHADOW_DEPTH)
    shadow.material.uniforms.room.value.set(shadow.scale.x / thing.scale.x, shadow.scale.y / thing.scale.y)
    shadow.material.uniforms.fall.value.set(-SHADOW_ASIDE / thing.scale.x, SHADOW_DOWN / thing.scale.y)
  }

  function drawView(renderer: ThreeModule.WebGLRenderer, view: View, x: number, y: number, width: number, height: number) {
    for (const name of VIEWS) views[name].visible = name === view
    if (drawn && drawn !== view) {
      shadowMaps[drawn] = keyLight.shadow.map
      keyLight.shadow.map = shadowMaps[view]
    }
    drawn = view
    keyLight.shadow.needsUpdate = staleShadows.delete(view)
    fit(view, width, height)
    renderer.setViewport(x, y, width, height)
    renderer.render(scene, camera)
  }

  return {
    scenes: [[scene, camera], [shadeScene, shadeCamera], [pictureScene, shadeCamera]],
    rehearsal(renderer) {
      const size = renderer.getSize(new THREE.Vector2())
      const inOnePixel = (draw: () => void) => () => {
        renderer.setViewport(0, 0, 1, 1)
        draw()
        renderer.setViewport(0, 0, size.x, size.y)
      }
      return [
        ...(['shop', 'storage', 'wardrobe'] as const).map((view) => inOnePixel(() => drawView(renderer, view, 0, 0, 1, 1))),
        inOnePixel(() => {
          renderer.render(shadeScene, shadeCamera)
          renderer.render(pictureScene, shadeCamera)
        }),
      ]
    },
    get isInView() {
      return sunk < 1
    },
    update(deltaSeconds, shown, view) {
      for (const [id, thing] of hung) {
        const goal = thing.isOn ? 1 : 0
        if (thing.lit === goal) continue
        const change = deltaSeconds / LIGHT_SECONDS
        light(id, thing, Number.isFinite(change) ? THREE.MathUtils.clamp(thing.lit + (thing.isOn ? change : -change), 0, 1) : goal)
      }
      if (move.up !== shown) move = { up: shown, from: sunk, passed: 0 }
      const step = deltaSeconds / (shown ? RISE_SECONDS : SINK_SECONDS)
      dusk = THREE.MathUtils.clamp(dusk + (shown ? step : -step), 0, 1)
      move.passed = Math.min(move.passed + step, 1)
      sunk = shown
        ? move.from * (1 - move.passed) ** 3
        : move.from + (1 - move.from) * THREE.MathUtils.smoothstep(move.passed, 0, 1)
      const slide = deltaSeconds / SLIDE_SECONDS
      const goal = VIEWS.indexOf(view)
      slid = sunk === 1 ? 0 : slid < goal ? Math.min(slid + slide, goal) : Math.max(slid - slide, goal)
      // With reduced motion the wardrobe is there at once, after endless seconds, and leaves and light stand still.
      if (sunk === 1 || !Number.isFinite(deltaSeconds)) return
      for (const ivy of ivies) ivy.update(deltaSeconds)
      storageMosaic.update(deltaSeconds)
      mosaic.update(deltaSeconds)
      glass.update(deltaSeconds)
      shop.update(deltaSeconds)
      flicker.value += deltaSeconds
    },
    draw(renderer, width, height, backdrop) {
      if (sunk === 1) return
      const below = sunk * height
      renderer.autoClear = false
      if (backdrop === 'kept') {
        nightfall.value = SHADE_OPACITY * dusk
        renderer.render(pictureScene, shadeCamera)
      } else {
        if (backdrop === 'keep') keepPicture(renderer)
        shadePaint.opacity = SHADE_OPACITY * dusk
        renderer.render(shadeScene, shadeCamera)
      }
      renderer.clearDepth()
      // Each slide from one window to the next eases in and out.
      const whole = Math.floor(slid)
      const at = whole + THREE.MathUtils.smootherstep(slid - whole, 0, 1)
      VIEWS.forEach((view, index) => {
        if (Math.abs(index - at) < 1) drawView(renderer, view, Math.round((index - at) * width), -below, width, height)
      })
      renderer.setViewport(0, 0, width, height)
      renderer.autoClear = true
    },
    async hang(id) {
      const map = await pictureLoader.loadAsync(PICTURES[wearer][id])
      if (isDisposed) return map.dispose()
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      // The colours stay as they were drawn, whatever the light; what is quite clear casts no shadow.
      const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false, toneMapped: false })
      const garment = new THREE.Mesh(pictureShape, material)
      const stored = new THREE.Mesh(pictureShape, material.clone())
      garment.castShadow = true
      stored.castShadow = true
      const ware = new THREE.Mesh(pictureShape, stored.material)
      ware.castShadow = true
      ware.visible = false
      const ratio = map.image.width / map.image.height
      /** The sun that falls through the glass on the stone of a niche or a cell, and the shadow of the garment on that glass. */
      const sunAndShadow = (): [Lit, Lit] => {
        const glow = new THREE.Mesh(
          pictureShape,
          new THREE.ShaderMaterial({
            uniforms: { 
              opening: { value: new THREE.Vector2() },
              level: { value: 0 },
              time: flicker,
              coreLight: { value: new THREE.Vector3(...SUN_LIGHT.core) },
              edgeLight: { value: new THREE.Vector3(...SUN_LIGHT.edge) },
              spillLight: { value: new THREE.Vector3(...SUN_LIGHT.spill) },
            },
            vertexShader: FLAT_VERTEX,
            fragmentShader: LIGHT_FRAGMENT,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.DstColorFactor,
            blendDst: THREE.SrcColorFactor,
          }),
        )
        // The light falls on the stone alone: the glass, drawn after it, has a sun of its own (mosaicGlass.ts).
        glow.renderOrder = -3.5
        const shadow = new THREE.Mesh(
          pictureShape,
          new THREE.ShaderMaterial({ uniforms: { map: { value: map }, level: { value: 0 }, room: { value: new THREE.Vector2() }, fall: { value: new THREE.Vector2() } }, vertexShader: FLAT_VERTEX, fragmentShader: SHADOW_FRAGMENT, transparent: true, depthWrite: false }),
        )
        shadow.renderOrder = -1
        glow.visible = false
        shadow.visible = false
        disposables.push(glow.material, shadow.material)
        return [glow, shadow]
      }
      const [glow, shadow] = sunAndShadow()
      const [storedLight, storedShadow] = sunAndShadow()
      const [wareLight, wareShadow] = sunAndShadow()
      disposables.push(map, material, stored.material)
      fitInto(garment, ratio, NICHES[id], NICHE_FILL, glow, shadow)
      views.wardrobe.add(glow, shadow, garment)
      views.storage.add(storedLight, storedShadow, stored)
      views.shop.add(wareLight, wareShadow, ware)
      const thing: Hung = { garment, stored, light: glow, shadow, storedLight, storedShadow, ware, wareLight, wareShadow, ratio, lit: 0 }
      hung.set(id, thing)
      refreshShadows()
    },
    mark(worn, wares) {
      const isForSale = (id: GarmentId) => wares.some((ware) => ware.id === id)
      for (const [id, thing] of hung) {
        const isOn = worn.includes(id)
        // Only a change that the player sees comes slowly.
        if (thing.isOn === undefined) light(id, thing, isOn ? 1 : 0)
        else if (thing.isOn !== isOn) (isOn ? flareToWardrobe : flareToStorage)()
        thing.isOn = isOn
        thing.stored.visible = !isOn && !isForSale(id)
      }
      // What is not worn fills the cells from the first one on; the page lists it the same way.
      for (const thing of hung.values()) thing.cell = undefined
      GARMENT_IDS.filter((id) => hung.has(id) && !worn.includes(id) && !isForSale(id)).forEach((id, index) => {
        const thing = hung.get(id)
        if (!thing) return
        thing.cell = index
        fitInto(thing.stored, thing.ratio, cellBox(index), CELL_FILL, thing.storedLight, thing.storedShadow)
      })
      shineInCells()
      SEEN_CELLS.forEach((_, cell) => shineInShop(cell, 0))
      for (const thing of hung.values()) for (const part of [thing.ware, thing.wareLight, thing.wareShadow]) part.visible = false
      wares.forEach(({ id, isAffordable }, cell) => {
        const thing = hung.get(id)
        if (!thing) return
        const { core, edge, spill, glass } = WARE_LIGHTS[isAffordable ? 'enough' : 'short']
        fitInto(thing.ware, thing.ratio, cellBox(cell), CELL_FILL, thing.wareLight, thing.wareShadow)
        for (const part of [thing.ware, thing.wareLight, thing.wareShadow]) part.visible = true
        for (const part of [thing.wareLight, thing.wareShadow]) part.material.uniforms.level.value = 1
        const { coreLight, edgeLight, spillLight } = thing.wareLight.material.uniforms
        coreLight.value.set(...core)
        edgeLight.value.set(...edge)
        spillLight.value.set(...spill)
        shineInShop(cell, 1, glass)
      })
      refreshShadows()
    },
    placeAt(place, width, height) {
      fit(place.startsWith('cell-') || place.startsWith('window-shop') || place === 'sign-shop' || place === 'window-back' ? 'storage' : 'wardrobe', width, height)
      camera.updateMatrixWorld()
      const niche = boxOf(place)
      const corner = (x: number, y: number) => {
        const point = new THREE.Vector3(niche.x + (x * niche.width) / 2, niche.y + (y * niche.height) / 2, 0).project(camera)
        return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height]
      }
      const [left, top] = corner(-1, 1)
      const [right, bottom] = corner(1, -1)
      return { left, top, width: right - left, height: bottom - top }
    },
    dispose() {
      isDisposed = true
      for (const item of disposables) item.dispose()
      picture.value?.dispose()
      for (const map of Object.values(shadowMaps)) if (map !== keyLight.shadow.map) map?.dispose()
    },
  }
}
