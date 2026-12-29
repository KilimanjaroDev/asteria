import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Mesh, SkinnedMesh } from 'three'
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { muscleRelief, type BodyAppearance, type BodySliderId } from './bodyShape'
import { createEveningScene, loadArch } from './eveningScene'
import { CELLS_RATIO, loadStoneCells, type StoneCells } from './stoneCells'
import type { Ware } from './goods'
import { loadStoneWardrobe, type InventoryView, type StoneWardrobe, type WardrobePlace } from './stoneWardrobe'
import { createShaper } from './shapedMesh'
import { createLegLength } from './legLength'
import { createLegPress } from './legPress'
import { createStance } from './stance'
import { createUnderwear } from './underwear'
import { createClothes, type GarmentId } from './clothes'
import { createWobble, swayed } from './wobble'
import { warmUp, type Warmable } from './warmUp'

type ScreenSide = 'left' | 'right'

type CharacterPortrait3DProps = {
  modelUrl: string
  /** Hair to wear instead of the model's own, fitted to this model. */
  hairUrl?: string
  /**
   * Where the other character stands on screen. Portraits that have one
   * now and then turn to each other and smile, at the same moment.
   */
  partnerSide?: ScreenSide
  /**
   * 'portrait': head and shoulders. 'fullBody': the whole figure, which the
   * player can turn with a swipe.
   */
  framing?: 'portrait' | 'fullBody'
  /**
   * Full-body view only: the camera glides in to the face, and back out when
   * this is turned off. The figure faces the camera and cannot be turned.
   */
  closeUp?: boolean
  /**
   * Close-up only: the camera steps back to show the head and shoulders,
   * leaving the lower part of the view to a panel.
   */
  stepBack?: boolean
  /** Portrait only: a swipe turns the character all the way round. */
  turnable?: boolean
  /**
   * Portrait only: the camera moves in to the face, the character looks at the
   * player, and a swipe turns the head and shoulders.
   */
  faceEditing?: boolean
  /** Full-body view only: the part being shaped, which the camera moves in on. */
  focus?: BodySliderId
  /** Full-body view only: there are no controls below, so the figure stands lower. */
  resting?: boolean
  /** The Inventory is open: the stone wardrobe stands over the main screen. */
  wardrobeOpen?: boolean
  /** The window of the Inventory in the view: what is worn, the things that are not worn, or the shop. */
  inventoryView?: InventoryView
  /** Something waits in the Quest Log: its stone cell glows behind the scroll. */
  questNews?: boolean
  /** The figure is not drawn, only the scene round it (while the Quest Log is open). */
  figureHidden?: boolean
  /** The clothes that are on. */
  worn?: readonly GarmentId[]
  /** All clothes there are for this figure; they hang in the wardrobe. */
  garments?: readonly GarmentId[]
  /** Those of them that are still for sale: they lie in the shop, not in the wardrobe. */
  wares?: readonly Ware[]
  /** Holds elements with `data-place` (see WardrobePlace); the view lays them over those places of the wardrobe. */
  nichesRef?: RefObject<HTMLElement | null>
  /**
   * Full-body view only: an element of the page that is kept on a stone of the
   * arch, or on the steps, with which it also grows and shrinks, when `resting`.
   */
  stoneRef?: RefObject<HTMLElement | null>
  /** Full-body view only: an element of the page that is kept beside the legs of the figure, from the hips to the ground. */
  legsRef?: RefObject<HTMLElement | null>
  /** Colours, height, face and body shape. Changes apply without reloading. */
  appearance?: BodyAppearance
}

/** Clip that loops underneath everything else. */
const BASE_CLIP = 'Idle'
/** Seconds of calm between two random clips. */
const CLIP_GAP = [4, 10] as const
/** Seconds before the first random clip. */
const FIRST_CLIP_DELAY = [2, 4] as const
/** Seconds between random blinks. */
const BLINK_GAP = [2, 6] as const
const DOUBLE_BLINK_CHANCE = 0.15
const BLINK_CLOSE = 0.08
const BLINK_OPEN = 0.14

/**
 * Close head-and-shoulders shot (164 mm lens, 3:4), so the face reads larger
 * here than in the full-height character view later. The camera is placed
 * relative to the head bone, so every character gets the same framing
 * whatever their height. Matches the PortraitCam in the Blender working file.
 */
const CAMERA_FOV = 12.53
const HEAD_TO_CAMERA = [0, -0.021, 1.818] as const
const HEAD_TO_TARGET = [0, -0.01, 0] as const
const HEAD_BONE = 'head'
/** The same shot while the face is edited: closer, and a little higher. */
const FACE_FOV = 9.6
const FACE_RAISE = 0.012
const FACE_VIEW_SECONDS = 0.7
/** Metres from the head bone forward to the axis the portrait turns around. */
const HEAD_MIDDLE = 0.04

/**
 * Full-height shot: a longer lens from further back, framed so the tallest
 * body the height slider allows still fits, feet at the bottom.
 */
const FULL_BODY_FOV = 22
/** Tallest model scale the view leaves room for, plus a margin. */
const FULL_BODY_ROOM = 1.07 * 1.03
/**
 * CSS pixels of the full-body view that the heading and the controls cover:
 * the figure stands between them.
 */
const FULL_BODY_TOP = 96
const FULL_BODY_BOTTOM = 222
/** Metres across that the view shows: the widest body, between the columns of the arch. */
const FULL_BODY_WIDTH = 1.66
/**
 * Parts the camera moves in on: their height as a share of the figure, and the
 * share of the full view that stays visible. The others show the whole figure.
 */
const FOCUS: Partial<Record<BodySliderId, { at: number; zoom: number }>> = {
  shoulders: { at: 0.78, zoom: 0.68 },
  breast: { at: 0.74, zoom: 0.62 },
  waist: { at: 0.62, zoom: 0.62 },
  hips: { at: 0.5, zoom: 0.66 },
}
/** How fast the camera moves to another part (1/s). */
const FOCUS_RATE = 4.5
/** A touch shorter than this (ms, CSS pixels) is a poke, not a turn. */
const POKE_TIME = 260
const POKE_DISTANCE = 6
/** Push that a turn of one radian gives to soft flesh. */
const TURN_PUSH = 0.3
/** Middle of the square block at the foot of the left column, in metres. */
const STONE = [-0.72, 0.22, -0.32] as const
/** Middle of the front of the two steps, in metres. */
const STEPS = [0, -0.125, 0.7] as const
/** Metres the lower front edge of the steps is seen below the feet of the figure, at the figure's distance. */
const STEPS_DROP = 0.322
/** CSS pixels a metre of the steps takes where the element on them has its own size. */
const STEPS_SCALE = 260
/** CSS pixels the element on the stone keeps from the sides and the controls. */
const STONE_MARGIN = 34
/** Metres from the middle to the element beside the legs, for a slim and for the heaviest body, and how high it reaches. */
const LEGS_SIDE = [0.35, 0.45] as const
const LEGS_TOP = 0.74
/** Metres across the close-up, whatever the shape of the view. */
const CLOSE_UP_WIDTH = 0.36
/** Height of the head in the close-up, from the top (0) to the bottom (1). */
const CLOSE_UP_HEAD_AT = 0.36
/** The same two measures once the camera has stepped back. */
const STEP_BACK_WIDTH = 1.28
const STEP_BACK_HEAD_AT = 0.25
/** Radians of turn per CSS pixel of horizontal drag. */
const DRAG_TURN = 0.012
/** Radians the upper arms lift away from the heaviest body. */
const ARM_SPREAD = 0.26
/** Milliseconds between two pictures handed to the graphics card while the figure moves. */
const TEXTURE_GAP = 50
/** Seconds the main screen goes on behind the wardrobe after a garment is put on or taken off. */
const DRESSING_SECONDS = 1
const NO_GARMENTS: readonly GarmentId[] = []
const NO_WARES: readonly Ware[] = []
/** How fast the figure turns to face the camera for the close-up (1/s). */
const TURN_BACK_RATE = 3

/** Seconds the camera takes between the full figure and the face. */
const CLOSE_UP_SECONDS = 2.8
/** Seconds the camera takes between the face and the head and shoulders. */
const STEP_BACK_SECONDS = 1.8
/** Seconds a running random clip takes to fade when the close-up starts. */
const CLOSE_UP_CLIP_FADE = 0.6

const SKIN_COLOR = '#e2b08c'

/**
 * Turn-and-smile clips, named from the character's side: Greet_Left turns
 * to the character's left, which is the right of the screen.
 */
const GREET_PREFIX = 'Greet_'
const GREET_CLIP_BY_PARTNER_SIDE: Record<ScreenSide, string> = {
  right: 'Greet_Left',
  left: 'Greet_Right',
}
/**
 * Clip time (s) at which the turn and the smile are both fully held. Each
 * portrait pauses its greeting here for its own random extra time, so the
 * two smiles fade, and the heads turn back, at different moments.
 */
const GREET_HOLD_AT = 110 / 30
const GREET_EXTRA_HOLD = [0, 4] as const
/** Seconds between two greetings, and before the first one. */
const GREET_GAP = [15, 30] as const
const FIRST_GREET_DELAY = [8, 14] as const
/** How often a pending greeting checks whether every portrait is free. */
const GREET_POLL_MS = 250

function randomBetween([min, max]: readonly [number, number]) {
  return min + Math.random() * (max - min)
}

type GreetMember = {
  /** On screen, loaded and animating. */
  isActive: () => boolean
  /** Playing a clip that must not be cut short. */
  isBusy: () => boolean
  greet: () => void
}

/**
 * Shared by every portrait on the page: picks a random moment, waits until
 * each portrait has finished its current clip, then starts the greeting in
 * all of them in the same tick.
 */
const greeting = {
  members: new Set<GreetMember>(),
  pending: false,
  timer: undefined as ReturnType<typeof setTimeout> | undefined,

  join(member: GreetMember) {
    this.members.add(member)
    if (this.members.size === 2) this.schedule(FIRST_GREET_DELAY)
  },

  leave(member: GreetMember) {
    this.members.delete(member)
    if (this.members.size < 2) {
      clearTimeout(this.timer)
      this.timer = undefined
      this.pending = false
    }
  },

  schedule(delay: readonly [number, number]) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.begin(), randomBetween(delay) * 1000)
  },

  begin() {
    const members = [...this.members]
    if (members.length < 2 || !members.every((member) => member.isActive())) {
      this.pending = false
      this.schedule(GREET_GAP)
      return
    }
    // Hold back new random clips and wait for the running ones to end.
    this.pending = true
    if (members.some((member) => member.isBusy())) {
      this.timer = setTimeout(() => this.begin(), GREET_POLL_MS)
      return
    }
    this.pending = false
    for (const member of members) member.greet()
    this.schedule(GREET_GAP)
  },
}

/**
 * The two irises in the eye texture, in texture coordinates. The layout is
 * the same for every texture of this eye model.
 */
const IRISES = [
  { u: 0.706, v: 0.297 },
  { u: 0.289, v: 0.71 },
] as const
const IRIS_RADIUS = 0.116

/**
 * Average linear brightness of the texels that get recoloured, read from a
 * small copy of the texture: for hair its opaque texels, for an eye the irises
 * without the pupils. A typical value if the image cannot be read.
 */
function readMeanBrightness(texture: { image?: unknown } | null, kind: 'hair' | 'eyes'): number {
  const fallback = 0.3
  const image = texture?.image
  if (!(image instanceof ImageBitmap || image instanceof HTMLImageElement || image instanceof HTMLCanvasElement)) {
    return fallback
  }
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return fallback
  context.drawImage(image, 0, 0, size, size)
  const pixels = context.getImageData(0, 0, size, size).data
  const toLinear = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  let sum = 0
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue
    const luminance = 0.2126 * toLinear(pixels[i]) + 0.7152 * toLinear(pixels[i + 1]) + 0.0722 * toLinear(pixels[i + 2])
    if (kind === 'eyes') {
      // glTF textures are not flipped: v = 0 is the top row of the image.
      const texel = i / 4
      const u = ((texel % size) + 0.5) / size
      const v = (Math.floor(texel / size) + 0.5) / size
      const isIris = IRISES.some((iris) => Math.hypot(u - iris.u, v - iris.v) < IRIS_RADIUS)
      if (!isIris || luminance < 0.02) continue
    }
    sum += luminance
    count++
  }
  return sum > 0 ? sum / count : fallback
}

/** Slow start, slow end (0 to 1). */
function easeInOut(value: number) {
  return value * value * value * (value * (value * 6 - 15) + 10)
}

function blinkAmount(elapsed: number) {
  if (elapsed < 0) return 0
  if (elapsed < BLINK_CLOSE) return elapsed / BLINK_CLOSE
  const opening = (elapsed - BLINK_CLOSE) / BLINK_OPEN
  return opening < 1 ? 1 - opening : 0
}

/**
 * Returns how far apart the eyelids are, as a share of the model's own eye. A
 * blink moves the lids by a fixed distance, so a narrower eye needs less of it
 * to close. Both eyes have the same shape; the left one is measured.
 */
function createLidGap(THREE: typeof import('three'), body: Mesh) {
  const index = body.morphTargetDictionary?.eyeBlinkLeft
  const blink = index === undefined ? undefined : body.geometry.morphAttributes.position?.[index]
  if (!blink) return () => 1
  const position = body.geometry.attributes.position
  // The edge of the upper lid travels furthest down; the lower lid is what it meets.
  let upper = 0
  for (let vertex = 1; vertex < blink.count; vertex++) {
    if (blink.getY(vertex) < blink.getY(upper)) upper = vertex
  }
  const travel = blink.getY(upper)
  const closed = new THREE.Vector3().fromBufferAttribute(position, upper)
  closed.add(new THREE.Vector3().fromBufferAttribute(blink, upper))
  const point = new THREE.Vector3()
  let lower = -1
  let nearest = Infinity
  for (let vertex = 0; vertex < blink.count; vertex++) {
    if (blink.getY(vertex) < travel * 0.3) continue
    const distance = point.fromBufferAttribute(position, vertex).distanceTo(closed)
    if (distance < nearest) {
      nearest = distance
      lower = vertex
    }
  }
  if (lower < 0) return () => 1
  const ownGap = position.getY(upper) - position.getY(lower)
  if (ownGap <= 0) return () => 1
  return () => {
    const live = body.geometry.attributes.position
    return THREE.MathUtils.clamp((live.getY(upper) - live.getY(lower)) / ownGap, 0.2, 1.3)
  }
}

export function CharacterPortrait3D({
  modelUrl,
  hairUrl,
  partnerSide,
  framing = 'portrait',
  closeUp = false,
  stepBack = false,
  turnable = false,
  faceEditing = false,
  focus,
  resting = false,
  wardrobeOpen = false,
  inventoryView = 'wardrobe',
  questNews = false,
  figureHidden = false,
  worn = NO_GARMENTS,
  garments = NO_GARMENTS,
  wares = NO_WARES,
  nichesRef,
  stoneRef,
  legsRef,
  appearance,
}: CharacterPortrait3DProps) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const [isReady, setIsReady] = useState(false)
  /** Grows when the phone took the graphics away and gave it back: everything is then loaded anew. */
  const [restarts, setRestarts] = useState(0)
  const appearanceRef = useRef(appearance)
  const hairUrlRef = useRef(hairUrl)
  /** Puts on the wanted hair; set once the model is loaded. */
  const wearHairRef = useRef<(() => void) | undefined>(undefined)
  const closeUpRef = useRef(closeUp)
  const stepBackRef = useRef(stepBack)
  const turnableRef = useRef(turnable)
  const faceEditingRef = useRef(faceEditing)
  const focusRef = useRef(focus)
  const restingRef = useRef(resting)
  const wardrobeOpenRef = useRef(wardrobeOpen)
  const inventoryViewRef = useRef(inventoryView)
  const questNewsRef = useRef(questNews)
  const figureHiddenRef = useRef(figureHidden)
  const wornRef = useRef(worn)
  const garmentsRef = useRef(garments)
  const waresRef = useRef(wares)
  const markWaresRef = useRef<() => void>(undefined)
  /** Puts on the wanted clothes; set once the model is loaded. */
  const wearClothesRef = useRef<(() => void) | undefined>(undefined)
  /** Draws a frame now; set while the animation loop is not running. */
  const redrawRef = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    appearanceRef.current = appearance
    redrawRef.current?.()
  }, [appearance])

  useEffect(() => {
    hairUrlRef.current = hairUrl
    wearHairRef.current?.()
  }, [hairUrl])

  useEffect(() => {
    wornRef.current = worn
    garmentsRef.current = garments
    wearClothesRef.current?.()
  }, [worn, garments])

  useEffect(() => {
    waresRef.current = wares
    markWaresRef.current?.()
  }, [wares])

  useEffect(() => {
    closeUpRef.current = closeUp
    stepBackRef.current = stepBack
    turnableRef.current = turnable
    faceEditingRef.current = faceEditing
    focusRef.current = focus
    restingRef.current = resting
    wardrobeOpenRef.current = wardrobeOpen
    inventoryViewRef.current = inventoryView
    questNewsRef.current = questNews
    figureHiddenRef.current = figureHidden
    redrawRef.current?.()
  }, [closeUp, stepBack, turnable, faceEditing, focus, resting, wardrobeOpen, inventoryView, questNews, figureHidden])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let disposed = false
    let cleanup = () => {}
    /** Unpacks the pictures of the scene. Its helpers hold a good deal of memory, so it goes as soon as it can. */
    let pictureLoader: KTX2Loader | undefined

    async function start(container: HTMLSpanElement) {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      if (disposed) return

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.NeutralToneMapping
      // Asking for errors makes the page wait for every program, so only while developing.
      renderer.debug.checkShaderErrors = import.meta.env.DEV
      const canvas = renderer.domElement
      canvas.className = 'character-portrait-3d__canvas'
      canvas.setAttribute('aria-hidden', 'true')
      // A phone may take the graphics memory back, and with it the pictures that only the card has (`keepOnCardOnly`).
      canvas.addEventListener('webglcontextrestored', () => {
        if (disposed) return
        renderer.setAnimationLoop(null)
        setIsReady(false)
        setRestarts((count) => count + 1)
      })

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const isFullBody = framing === 'fullBody'
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(isFullBody ? FULL_BODY_FOV : CAMERA_FOV, 3 / 4, 0.1, 100)

      // The full figure stands in the evening landscape, which has its own light.
      if (!isFullBody) {
        scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6b4a3a, 1.3))
        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
        keyLight.position.set(1.2, 2.2, 2.5)
        const rimLight = new THREE.DirectionalLight(0xffd9b0, 1.1)
        rimLight.position.set(-1.5, 1.8, -1)
        scene.add(keyLight, rimLight)
      }

      const loader = new GLTFLoader()
      if (isFullBody) {
        // The pictures of the scene stay compressed on the graphics card (scripts/compress-textures.mjs).
        const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js')
        pictureLoader = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}models/basis/`).setWorkerLimit(2).detectSupport(renderer)
        loader.setKTX2Loader(pictureLoader)
      }
      const [gltf, arch] = await Promise.all([loader.loadAsync(modelUrl), isFullBody ? loadArch(loader) : undefined])
      if (disposed) {
        renderer.dispose()
        renderer.forceContextLoss()
        return
      }

      const evening = isFullBody ? createEveningScene(THREE, scene, arch) : undefined
      /** First drawings of what has been loaded, one for each coming frame. */
      const rehearsals: (() => void)[] = []
      async function prepare({ scenes, rehearsal }: Warmable) {
        // Who opens the Inventory at once should not wait for the sake of a smooth picture behind it.
        const gap = () => (wardrobeOpenRef.current ? 0 : TEXTURE_GAP)
        for (const [scene, camera] of scenes) {
          if (disposed) return
          await warmUp(THREE, renderer, scene, camera, gap, () => disposed)
        }
        if (disposed || prefersReducedMotion) return
        rehearsals.push(...rehearsal(renderer))
        while (rehearsals.length > 0 && !disposed && renderer.domElement.isConnected && !document.hidden) await new Promise((resolve) => setTimeout(resolve, 30))
      }

      // The cells are needed a few screens later, so the figure does not wait for them.
      let cells: StoneCells | undefined
      if (isFullBody) {
        loadStoneCells(THREE, loader)
          .then(async (loaded) => {
            await prepare(loaded)
            if (disposed) return loaded.dispose()
            cells = loaded
            redrawRef.current?.()
          })
          .catch((error: unknown) => console.warn('The stone cells could not be loaded.', error))
      }
      // The wardrobe is loaded once the player is on the main screen.
      let wardrobe: StoneWardrobe | undefined
      let wardrobeAsked = false
      // While the wardrobe is in the view, the main screen behind it is a picture of its last frame, and waits.
      let backdropKept = false
      /** Seconds until that picture may be taken. */
      let backdropWait = 0
      function askForWardrobe() {
        if (wardrobeAsked || !restingRef.current) return
        wardrobeAsked = true
        // The wardrobe is the last model with such pictures.
        loadStoneWardrobe(THREE, loader, isWoman ? 'woman' : 'man')
          .finally(() => pictureLoader?.dispose())
          .then(async (loaded) => {
            await prepare(loaded)
            if (disposed) return loaded.dispose()
            wardrobe = loaded
            for (const id of garmentsRef.current) {
              Promise.all([loaded.hang(id), clothes?.fetch(id)])
                .then(async () => {
                  if (disposed) return
                  loaded.mark(wornRef.current, waresRef.current)
                  redrawRef.current?.()
                  await prepare({ ...loaded, rehearsal: () => [] })
                  // The garment itself, for when it is put on.
                  if (!disposed) await warmUp(THREE, renderer, scene, camera, () => TEXTURE_GAP, () => disposed)
                })
                .catch((error: unknown) => console.warn('A garment could not be loaded.', error))
            }
            redrawRef.current?.()
          })
          .catch((error: unknown) => console.warn('The stone wardrobe could not be loaded.', error))
      }
      const model = gltf.scene
      scene.add(model)

      model.updateMatrixWorld(true)
      const head = model.getObjectByName(HEAD_BONE)
      if (!head) throw new Error(`Model has no "${HEAD_BONE}" bone`)
      // Taken in the rest pose, so the camera does not sway with the head.
      const headPosition = head.getWorldPosition(new THREE.Vector3())
      /** Height kept free for the figure, tallest size included. */
      let figureRoom = 0
      if (isFullBody) {
        // The model stands on the origin facing +Z; scaling keeps the feet down.
        figureRoom = new THREE.Box3().setFromObject(model).max.y * FULL_BODY_ROOM
      }

      /** Places the portrait camera between head and shoulders (0) and the face (1). */
      function placePortraitCamera(amount: number) {
        const raise = new THREE.Vector3(0, FACE_RAISE * amount, 0)
        camera.position.copy(headPosition).add(new THREE.Vector3(...HEAD_TO_CAMERA)).add(raise)
        camera.lookAt(headPosition.clone().add(new THREE.Vector3(...HEAD_TO_TARGET)).add(raise))
        camera.fov = THREE.MathUtils.lerp(CAMERA_FOV, FACE_FOV, amount)
        camera.updateProjectionMatrix()
      }

      /**
       * CSS pixels kept free under the figure. On the main screen the foot of
       * the steps meets the top of the stone cells.
       */
      function bottomRoom() {
        if (!restingRef.current) return FULL_BODY_BOTTOM
        const height = container.clientHeight
        const cellsHeight = container.clientWidth * CELLS_RATIO
        // The scale of the view comes from its width or from its height.
        const metre = container.clientWidth / FULL_BODY_WIDTH
        const byWidth = 2 * (cellsHeight - height / 2 + (figureRoom / 2 + STEPS_DROP) * metre) + FULL_BODY_TOP
        const drop = STEPS_DROP / figureRoom
        const byHeight = (cellsHeight + drop * (height - FULL_BODY_TOP)) / (1 + drop)
        return Math.min(byWidth, byHeight)
      }

      /** Where the full-body camera is between the whole figure (amount 0) and a part (1). */
      const focusView = { amount: 0, at: 0.6, zoom: 1, bottom: bottomRoom() }
      function moveFocus(share: number) {
        const part = closeUpRef.current || !focusRef.current ? undefined : FOCUS[focusRef.current]
        focusView.amount += ((part ? 1 : 0) - focusView.amount) * share
        focusView.zoom += ((part?.zoom ?? 1) - focusView.zoom) * share
        focusView.bottom += (bottomRoom() - focusView.bottom) * share
        if (part) focusView.at += (part.at - focusView.at) * share
      }

      /** Metres the relaxed stance raises the body, which the close-up follows. */
      let bodyLift = 0

      /**
       * Places the full-body camera between the whole figure (0) and the face
       * (1), which sits in the upper part to leave room for the answers.
       * `back` moves the close end from the face (0) to the shoulders (1).
       */
      function placeFullBodyCamera(amount: number, back: number, modelScale: number) {
        // The figure stands in the part of the view that the controls leave free.
        const viewPixels = Math.max(container.clientHeight, 1)
        const freePixels = Math.max(viewPixels - FULL_BODY_TOP - focusView.bottom, 120)
        const wholeHeight = Math.max((figureRoom * viewPixels) / freePixels, FULL_BODY_WIDTH / camera.aspect)
        const fullViewHeight = wholeHeight * focusView.zoom
        const aimHeight = THREE.MathUtils.lerp(figureRoom / 2, (focusView.at * figureRoom * modelScale) / FULL_BODY_ROOM, focusView.amount)
        const fullTargetY = aimHeight - ((focusView.bottom - FULL_BODY_TOP) / 2 / viewPixels) * fullViewHeight
        const closeCamera = headPosition.clone().multiplyScalar(modelScale).add(new THREE.Vector3(...HEAD_TO_CAMERA))
        const closeTarget = headPosition.clone().multiplyScalar(modelScale).add(new THREE.Vector3(...HEAD_TO_TARGET))
        const closeDirection = closeCamera.sub(closeTarget).normalize()
        closeTarget.y += bodyLift * modelScale
        const closeWidth = CLOSE_UP_WIDTH * (STEP_BACK_WIDTH / CLOSE_UP_WIDTH) ** back
        const closeHeight = closeWidth / camera.aspect
        closeTarget.y -= (0.5 - THREE.MathUtils.lerp(CLOSE_UP_HEAD_AT, STEP_BACK_HEAD_AT, back)) * closeHeight
        // Shrink the visible height by a constant ratio, which reads as an even
        // approach, and move the aim with it, so the face slides steadily to
        // the middle instead of leaving the frame.
        const viewHeight = fullViewHeight * (closeHeight / fullViewHeight) ** amount
        const aim = (fullViewHeight - viewHeight) / (fullViewHeight - closeHeight)
        const target = new THREE.Vector3(0, fullTargetY, 0).lerp(closeTarget, aim)
        const direction = new THREE.Vector3(0, 0, 1).lerp(closeDirection, aim).normalize()
        camera.fov = THREE.MathUtils.lerp(FULL_BODY_FOV, CAMERA_FOV, amount)
        const distance = viewHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        camera.position.copy(target).addScaledVector(direction, distance)
        camera.lookAt(target)
        camera.updateProjectionMatrix()
      }

      const stonePoint = new THREE.Vector3()
      /** Moves the page's element along with the stone, but never out of reach. */
      function placeOnStone() {
        const element = stoneRef?.current
        if (!element) return
        const { clientWidth: width, clientHeight: height } = container
        if (restingRef.current) {
          stonePoint.set(STEPS[0] + 1, STEPS[1], STEPS[2]).project(camera)
          const metre = (stonePoint.x / 2) * width
          stonePoint.set(...STEPS).project(camera)
          element.style.left = `${(((stonePoint.x + 1) / 2) * width).toFixed(1)}px`
          element.style.top = `${(((1 - stonePoint.y) / 2) * height).toFixed(1)}px`
          element.style.scale = (metre / STEPS_SCALE).toFixed(3)
          // The names wait until the cells stand in their place.
          element.parentElement?.toggleAttribute('data-cells', cells?.inPlace ?? false)
          return
        }
        stonePoint.set(...STONE).project(camera)
        const x = Math.max(((stonePoint.x + 1) / 2) * width, STONE_MARGIN)
        const y = Math.min(((1 - stonePoint.y) / 2) * height, height - FULL_BODY_BOTTOM - STONE_MARGIN)
        element.style.left = `${x.toFixed(1)}px`
        element.style.top = `${y.toFixed(1)}px`
      }

      /** Keeps the page's element beside the legs: a little further out beside a heavy body. */
      function placeBesideLegs() {
        const element = legsRef?.current
        if (!element) return
        const { clientWidth: width, clientHeight: height } = container
        const x = THREE.MathUtils.lerp(LEGS_SIDE[0], LEGS_SIDE[1], appearanceRef.current?.morphs.body_fat ?? 0)
        const top = ((1 - stonePoint.set(x, LEGS_TOP, 0).project(camera).y) / 2) * height
        stonePoint.set(x, 0, 0).project(camera)
        element.style.left = `${(((stonePoint.x + 1) / 2) * width).toFixed(1)}px`
        element.style.top = `${top.toFixed(1)}px`
        element.style.height = `${(((1 - stonePoint.y) / 2) * height - top).toFixed(1)}px`
      }

      // Meshes with face shape keys: the body carries the animation, the
      // eyelashes and eyebrows copy its values by shape key name.
      const morphMeshes: InstanceType<typeof THREE.Mesh>[] = []
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        if (object.morphTargetDictionary && object.morphTargetInfluences) morphMeshes.push(object)
      })
      const vertexCount = (mesh: InstanceType<typeof THREE.Mesh>) => mesh.geometry.attributes.position.count
      const body = morphMeshes.reduce<InstanceType<typeof THREE.Mesh> | undefined>(
        (largest, mesh) => (!largest || vertexCount(mesh) > vertexCount(largest) ? mesh : largest),
        undefined,
      )
      if (!body) throw new Error('Model has no body mesh')
      const skinMesh = body
      const isWoman = body.morphTargetDictionary?.body_breastBig !== undefined
      const applyShape = createShaper(THREE, morphMeshes, gltf.animations, body)
      let shape: BodyAppearance['morphs'] | undefined
      /** The arms have not seen the present shape yet, and whether they were shown one in the last frame. */
      let isMeasureDue = false
      let wasMeasured = false
      /** What is left to make ready before the body can sway cheaply, one step for a frame; undefined: all of it. */
      let swaySteps: (() => void)[] | undefined
      /** Frames since the shadow on the stones was worked out. */
      let shadowAge = 0
      const wobble = createWobble()
      let shownMorphs: BodyAppearance['morphs'] | undefined
      if (!body.morphTargetDictionary || !body.morphTargetInfluences) throw new Error('Body mesh has no shape keys')
      const bodyDictionary = body.morphTargetDictionary
      const bodyInfluences = body.morphTargetInfluences
      const followers = morphMeshes.filter((mesh) => mesh !== body)
      const blinkIndices = ['eyeBlinkLeft', 'eyeBlinkRight']
        .map((name) => bodyDictionary[name])
        .filter((index): index is number => index !== undefined)

      const lidGap = createLidGap(THREE, body)
      const legLength = isFullBody ? createLegLength(THREE, model) : undefined
      const stance = isFullBody && body instanceof THREE.SkinnedMesh ? createStance(THREE, model, body, legLength) : undefined

      // Upper arms, with the direction (about the depth axis) that lifts each one.
      const arms = [
        { bone: model.getObjectByName('upperarm_l'), lift: 1 },
        { bone: model.getObjectByName('upperarm_r'), lift: -1 },
      ].flatMap(({ bone, lift }) => (bone?.parent ? [{ bone, parent: bone.parent, lift, animated: bone.quaternion.clone() }] : []))
      const modelTurn = new THREE.Quaternion()
      const parentTurn = new THREE.Quaternion()
      const armLift = new THREE.Quaternion()
      const depthAxis = new THREE.Vector3(0, 0, 1)
      /** Lifts the arms on top of the animated pose; the pose is kept in `animated`. */
      function spreadArms(amount: number) {
        model.updateMatrixWorld(true)
        model.getWorldQuaternion(modelTurn).invert()
        for (const { bone, parent, lift, animated } of arms) {
          animated.copy(bone.quaternion)
          // The lift is about the model's axis; bring it into the parent bone's space.
          parent.getWorldQuaternion(parentTurn).premultiply(modelTurn)
          armLift.setFromAxisAngle(depthAxis, lift * amount * ARM_SPREAD)
          bone.quaternion.premultiply(parentTurn).premultiply(armLift).premultiply(parentTurn.invert())
        }
      }

      // The draft has no skin material yet.
      const skin = new THREE.MeshStandardMaterial({ color: SKIN_COLOR, roughness: 0.6 })
      body.material = skin
      const legPress = stance ? createLegPress(THREE) : undefined
      const underwear = body instanceof THREE.SkinnedMesh ? createUnderwear(THREE, body, skin, isWoman ? 'woman' : 'man', legPress) : undefined
      const clothes =
        stance && underwear && body instanceof THREE.SkinnedMesh
          ? createClothes(THREE, loader, model, body, isWoman ? 'woman' : 'man', underwear, legPress)
          : undefined
      if (isFullBody) {
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = THREE.PCFShadowMap
        // The shadow falls on the stones only: on bare skin it looks like a bruise.
        body.castShadow = true
      }
      let skinColor = SKIN_COLOR

      // The lines between the muscles are a picture: the slope in red and green, the shade of the grooves in blue.
      // Only the whole figure has them; a portrait shows little more than the face.
      const cutSkin = skin.onBeforeCompile
      skin.onBeforeCompile = (shader, shaderRenderer) => {
        cutSkin.call(skin, shader, shaderRenderer)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
            vec3 relief = texture2D(normalMap, vNormalMapUv).xyz;
            vec2 slope = relief.xy * 2.0 - 1.0;
            normal = normalize(tbn * vec3(slope * normalScale, sqrt(max(1.0 - dot(slope, slope), 0.05))));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.3, 0.26), (1.0 - relief.z) * normalScale.x);
          #endif`,
        )
      }
      async function loadRelief() {
        if (!isFullBody) return
        try {
          const picture = await new THREE.TextureLoader().loadAsync(
            `${import.meta.env.BASE_URL}models/characters/relief-${isWoman ? 'female' : 'male'}.webp`,
          )
          // Laid out as in the model's file, where the picture starts at the top.
          picture.flipY = false
          picture.anisotropy = 4
          skin.normalMap = picture
          skin.needsUpdate = true
        } catch (error) {
          console.warn('The relief of the muscles could not be loaded.', error)
        }
      }
      function showRelief(morphs: BodyAppearance['morphs']) {
        const amount = muscleRelief(morphs)
        skin.normalScale.set(amount, -amount)
      }

      // Hair cards overlap, so sorted alpha blending flickers. Cut them out
      // with an alpha test and write depth instead.
      function cutOutHair(root: InstanceType<typeof THREE.Object3D>) {
        root.traverse((object) => {
          if (!(object instanceof THREE.Mesh) || !/hair/i.test(object.name)) return
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          for (const material of materials) {
            material.transparent = false
            material.alphaTest = 0.5
            material.depthWrite = true
            material.alphaToCoverage = true
            // The soft edge must not thin out the picture itself, or the page
            // behind it shines through between hair and skin.
            material.blending = THREE.CustomBlending
            material.blendSrc = THREE.OneFactor
            material.blendDst = THREE.ZeroFactor
            material.blendSrcAlpha = THREE.OneFactor
            material.blendDstAlpha = THREE.OneFactor
          }
        })
      }
      cutOutHair(model)

      // Hair, eyebrow and iris recolouring: the shader keeps each texel's
      // brightness (strands, iris fibres) and gives it the new colour, scaled
      // so the average brightness lands on the chosen colour. For the eyes
      // the whole iris circle changes (its dark ring too); the white stays.
      // (The loader drops dots from names: "Woman.eyes" arrives as "Womaneyes".)
      type Dye = { tint: { value: InstanceType<typeof THREE.Color> }; amount: { value: number }; mean: number }
      type DyeKind = 'hair' | 'brows' | 'eyes'
      const dyes: Record<DyeKind, Dye[]> = { hair: [], brows: [], eyes: [] }
      // Long hair is fitted to the skin, so over a shirt it steps towards the eye: only its depth changes.
      const HAIR_OVER_SHIRT = 0.06
      const hairOverShirt = { value: 0 }
      const makeDyeable = (object: InstanceType<typeof THREE.Object3D>) => {
        if (!(object instanceof THREE.Mesh)) return
        const kind: DyeKind | undefined = /eyebrow/i.test(object.name)
          ? 'brows'
          : /hair/i.test(object.name)
            ? 'hair'
            : /eyes$/i.test(object.name)
              ? 'eyes'
              : undefined
        if (!kind) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          if (!(material instanceof THREE.MeshStandardMaterial) || !material.map) continue
          const mean = readMeanBrightness(material.map, kind === 'eyes' ? 'eyes' : 'hair')
          const dye: Dye = { tint: { value: new THREE.Color(1, 1, 1) }, amount: { value: 0 }, mean }
          dyes[kind].push(dye)
          const toIris = IRISES.map(({ u, v }) => `distance(vMapUv, vec2(${u.toFixed(4)}, ${v.toFixed(4)}))`)
          const mask = kind === 'eyes'
            ? `(1.0 - smoothstep(${(IRIS_RADIUS * 0.97).toFixed(4)}, ${(IRIS_RADIUS * 1.05).toFixed(4)}, min(${toIris.join(', ')})))`
            : '1.0'
          material.onBeforeCompile = (shader) => {
            shader.uniforms.dyeTint = dye.tint
            shader.uniforms.dyeAmount = dye.amount
            if (kind === 'hair') {
              shader.uniforms.hairOverShirt = hairOverShirt
              shader.vertexShader = `uniform float hairOverShirt;\n${shader.vertexShader.replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                float closer = hairOverShirt * (1.0 - smoothstep(1.1, 1.25, position.y));
                if (closer > 0.0) {
                  vec4 over = projectionMatrix * vec4(mvPosition.xyz * (1.0 + closer / mvPosition.z), 1.0);
                  gl_Position.z = over.z / over.w * gl_Position.w;
                }`,
              )}`
            }
            shader.fragmentShader = `uniform vec3 dyeTint;\nuniform float dyeAmount;\n${shader.fragmentShader.replace(
              '#include <map_fragment>',
              `#include <map_fragment>
              diffuseColor.rgb = mix(
                diffuseColor.rgb,
                dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * dyeTint,
                dyeAmount * ${mask}
              );`,
            )}`
          }
          material.customProgramCacheKey = () => `dye-${kind}-${mask}`
        }
      }
      model.traverse(makeDyeable)
      const dyedColor: Record<DyeKind, string | null> = { hair: null, brows: null, eyes: null }
      function applyDye(kind: DyeKind, color: string | null) {
        dyedColor[kind] = color
        for (const dye of dyes[kind]) {
          dye.amount.value = color ? 1 : 0
          dye.tint.value.set(color ?? '#ffffff').multiplyScalar(1 / dye.mean)
        }
      }

      // Hairstyles come in files of their own and are loaded when first worn.
      // They stay on the model, hidden, so going back to one is instant.
      type Hair = { meshes: InstanceType<typeof THREE.Mesh>[]; applyShape?: ReturnType<typeof createShaper> }
      const ownHair: Hair = { meshes: morphMeshes.filter((mesh) => /hair/i.test(mesh.name)) }
      const hairs = new Map<string | undefined, Promise<Hair>>([[undefined, Promise.resolve(ownHair)]])
      let wornHair = ownHair

      async function loadHair(url: string): Promise<Hair> {
        const { scene: file } = await loader.loadAsync(url)
        const meshes: InstanceType<typeof THREE.SkinnedMesh>[] = []
        file.traverse((object) => {
          if (object instanceof THREE.SkinnedMesh) meshes.push(object)
        })
        cutOutHair(file)
        const applyHairShape = createShaper(THREE, meshes, [], skinMesh)
        for (const mesh of meshes) {
          // The file has a copy of the skeleton; follow the living one instead.
          const bones = mesh.skeleton.bones.map((bone) => model.getObjectByName(bone.name) as InstanceType<typeof THREE.Bone>)
          if (bones.some((bone) => !bone)) throw new Error(`Hair ${url} does not fit this skeleton`)
          const skeleton = new THREE.Skeleton(bones, mesh.skeleton.boneInverses)
          mesh.visible = false
          skinMesh.parent?.add(mesh)
          mesh.bind(skeleton, mesh.bindMatrix)
          makeDyeable(mesh)
        }
        // The new hair takes on the present colour.
        applyDye('hair', dyedColor.hair)
        return { meshes, applyShape: applyHairShape }
      }

      async function wearHair() {
        const url = hairUrlRef.current
        const loading = hairs.get(url) ?? loadHair(url ?? '')
        hairs.set(url, loading)
        let hair: Hair
        try {
          hair = await loading
          if (!disposed) await warmUp(THREE, renderer, scene, camera, () => 0, () => disposed)
        } catch (error) {
          // Keep the hair that is on; the next choice tries again.
          console.warn('Hairstyle unavailable.', error)
          hairs.delete(url)
          return
        }
        // Another style may have been chosen while this one was loading.
        if (disposed || url !== hairUrlRef.current || hair === wornHair) return
        if (shape) hair.applyShape?.(shape)
        legLength?.adopt()
        for (const mesh of wornHair.meshes) mesh.visible = false
        for (const mesh of hair.meshes) mesh.visible = true
        wornHair = hair
        redrawRef.current?.()
      }

      const mixer = new THREE.AnimationMixer(model)
      const baseClip = gltf.animations.find((clip) => clip.name === BASE_CLIP)
      if (baseClip) mixer.clipAction(baseClip).play()

      // Random clips start and end in the neutral pose and play on top of the base loop.
      function onceAdditiveAction(clip: InstanceType<typeof THREE.AnimationClip>) {
        THREE.AnimationUtils.makeClipAdditive(clip)
        const action = mixer.clipAction(clip)
        action.setLoop(THREE.LoopOnce, 1)
        return action
      }
      const randomActions = gltf.animations
        .filter((clip) => clip.name !== BASE_CLIP && !clip.name.startsWith(GREET_PREFIX))
        .map(onceAdditiveAction)
      const greetClip = partnerSide
        ? gltf.animations.find((clip) => clip.name === GREET_CLIP_BY_PARTNER_SIDE[partnerSide])
        : undefined
      const greetAction = greetClip ? onceAdditiveAction(greetClip) : undefined

      let time = 0
      let lastFrame = performance.now()
      let nextClipAt = randomBetween(FIRST_CLIP_DELAY)
      let clipPlaying = false
      let lastClipIndex = -1
      let greetExtraHold = 0
      let greetHoldEndsAt: number | undefined
      let blinkStartedAt = -1
      let nextBlinkAt = randomBetween(BLINK_GAP)
      /** Turn of the figure around its vertical axis, in radians. */
      let turn = 0
      let dragPointer: number | undefined
      let dragLastX = 0
      /** Progress of the camera from the full figure (0) to the face (1). */
      let closeUpProgress = 0
      /** Progress of the camera from the face (0) to the shoulders (1). */
      let stepBackProgress = 0
      /** Progress of the portrait camera to the face (1). */
      let faceProgress = 0

      mixer.addEventListener('finished', () => {
        clipPlaying = false
        nextClipAt = time + randomBetween(CLIP_GAP)
      })

      function startRandomClip() {
        if (randomActions.length === 0) return
        let index = Math.floor(Math.random() * randomActions.length)
        if (randomActions.length > 1 && index === lastClipIndex) {
          index = (index + 1 + Math.floor(Math.random() * (randomActions.length - 1))) % randomActions.length
        }
        lastClipIndex = index
        clipPlaying = true
        randomActions[index].reset().play()
      }

      /** The player may turn the whole figure, and the portrait while choosing the hair or editing the face. */
      function canTurn() {
        return isFullBody ? !closeUpRef.current : turnableRef.current || faceEditingRef.current
      }

      /** Nothing but the figure's idle life moves on the main screen, and the wardrobe comes before it. */
      function canKeepBackdrop() {
        if (prefersReducedMotion || !wardrobe?.isInView || !wardrobeOpenRef.current || backdropWait > 0) return false
        return closeUpProgress % 1 === 0 && stepBackProgress % 1 === 0 && (!cells || cells.inPlace)
      }

      function update(deltaSeconds: number) {
        time += deltaSeconds
        backdropWait = Math.max(backdropWait - deltaSeconds, 0)

        const isCloseUp = isFullBody && closeUpRef.current
        const isFaceEditing = !isFullBody && faceEditingRef.current
        if (!canTurn()) dragPointer = undefined
        if (isCloseUp || isFaceEditing) {
          // Face the player: no clips that look away.
          if (clipPlaying) {
            randomActions[lastClipIndex]?.fadeOut(CLOSE_UP_CLIP_FADE)
            clipPlaying = false
          }
          nextClipAt = time + randomBetween(FIRST_CLIP_DELAY)
        }
        const closeUpStep = deltaSeconds / CLOSE_UP_SECONDS
        closeUpProgress = THREE.MathUtils.clamp(closeUpProgress + (isCloseUp ? closeUpStep : -closeUpStep), 0, 1)
        const stepBackStep = deltaSeconds / STEP_BACK_SECONDS
        stepBackProgress = THREE.MathUtils.clamp(stepBackProgress + (stepBackRef.current ? stepBackStep : -stepBackStep), 0, 1)

        const faceStep = deltaSeconds / FACE_VIEW_SECONDS
        faceProgress = THREE.MathUtils.clamp(faceProgress + (isFaceEditing ? faceStep : -faceStep), 0, 1)

        if (!clipPlaying && !greeting.pending && time >= nextClipAt) startRandomClip()

        if (greetAction?.isRunning() && greetHoldEndsAt === undefined && greetAction.time >= GREET_HOLD_AT) {
          greetAction.time = GREET_HOLD_AT
          greetAction.paused = true
          greetHoldEndsAt = time + greetExtraHold
        }
        if (greetAction?.paused && greetHoldEndsAt !== undefined && time >= greetHoldEndsAt) {
          greetAction.paused = false
        }

        if (time >= nextBlinkAt) {
          blinkStartedAt = time
          nextBlinkAt = time + (Math.random() < DOUBLE_BLINK_CHANCE ? 0.3 : randomBetween(BLINK_GAP))
        }

        if (!canTurn() && turn !== 0) {
          // Turn to the player the short way round.
          turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.exp(-TURN_BACK_RATE * deltaSeconds)
          if (Math.abs(turn) < 0.001) turn = 0
        }

        if (isFullBody) moveFocus(1 - Math.exp(-FOCUS_RATE * deltaSeconds))
        const morphs = appearanceRef.current?.morphs
        if (morphs) shownMorphs = wobble.follow(morphs, deltaSeconds, !isFullBody)

        evening?.update(deltaSeconds, camera, closeUpProgress)
        cells?.update(deltaSeconds, restingRef.current, questNewsRef.current)
        wardrobe?.update(deltaSeconds, wardrobeOpenRef.current, inventoryViewRef.current)
        mixer.update(deltaSeconds)
        stance?.update(deltaSeconds)
      }

      /** The steps that make the resting body ready to sway: the skin, each garment, then the room for the arms. */
      function planSway(resting: BodyAppearance['morphs']) {
        const aside = swayed(resting)
        const places = new Map<SkinnedMesh, ArrayLike<number>>()
        const meshes = [
          { mesh: body as SkinnedMesh, prepare: () => applyShape.prepareSway(aside) },
          ...(clothes?.prepareSway(aside) ?? []),
        ]
        return [
          ...meshes.map(({ mesh, prepare }) => () => {
            const place = prepare()
            if (place) places.set(mesh, place)
          }),
          () => stance?.prepareSway(clothes?.worn() ?? [], places),
        ]
      }

      /**
       * Draws one frame with the blink laid over the animated shape keys, then
       * takes the blink off again. Outside this call the body's shape keys
       * hold only what the mixer wrote: the mixer writes a key only when its
       * value changes, and remembers a key's current value as its rest value
       * whenever a clip starts, so a leftover blink would stick.
       */
      function draw() {
        const looks = appearanceRef.current
        // Without the animation loop nothing wobbles: the shape is shown at once.
        const wanted = prefersReducedMotion ? looks?.morphs : (shownMorphs ?? looks?.morphs)
        if (wanted && wanted !== shape) {
          shape = wanted
          const sway = swaySteps?.length === 0 ? wobble.sway() : undefined
          applyShape(shape, sway)
          wornHair.applyShape?.(shape)
          underwear?.fit(!prefersReducedMotion)
          showRelief(shape)
          clothes?.applyShape(shape, sway)
          if (sway === undefined) {
            isMeasureDue = true
            swaySteps = undefined
          } else {
            stance?.sway(sway)
          }
        } else {
          underwear?.settle()
          if (shape?.body_fat && stance && !prefersReducedMotion && !isMeasureDue && !wobble.isMoving()) {
            swaySteps ??= planSway(shape)
            swaySteps.shift()?.()
          }
        }
        // While the body wobbles, every other frame is enough for the arms.
        if (isMeasureDue && (prefersReducedMotion || !wasMeasured)) {
          stance?.measure(clothes?.worn())
          isMeasureDue = false
          wasMeasured = true
        } else {
          wasMeasured = false
        }
        // The shadow draws the whole figure once more, so it follows in every other frame, and not in those that
        // work out the arms. With reduced motion each drawing is the last one for a while.
        shadowAge += 1
        if (prefersReducedMotion || shadowAge > 2 || (shadowAge === 2 && !wasMeasured)) {
          evening?.refreshShadow()
          shadowAge = 0
        }

        // The portrait camera is fixed to the head, so only the full view scales.
        const modelScale = isFullBody ? (looks?.scale ?? 1) : 1
        const squash = wobble.squash()
        model.scale.set(modelScale * (1 - squash / 2), modelScale * (1 + squash), modelScale * (1 - squash / 2))
        if (isFullBody) {
          if (prefersReducedMotion) moveFocus(1)
          // With reduced motion the camera cuts instead of gliding.
          const progress = prefersReducedMotion ? Number(closeUpRef.current) : closeUpProgress
          const fat = shownMorphs?.body_fat ?? looks?.morphs.body_fat ?? 0
          const strength = shownMorphs?.body_muscleUp ?? looks?.morphs.body_muscleUp ?? 0
          legLength?.set(looks?.legs ?? 0)
          legLength?.place()
          bodyLift = stance?.apply(easeInOut(progress), fat, strength) ?? 0
          if (stance) legPress?.set(stance.hipsMiddle, stance.kneesMiddle, fat)
          const back = prefersReducedMotion ? Number(stepBackRef.current) : stepBackProgress
          placeFullBodyCamera(easeInOut(progress), easeInOut(back), modelScale)
        } else {
          placePortraitCamera(easeInOut(prefersReducedMotion ? Number(faceEditingRef.current) : faceProgress))
        }
        if (prefersReducedMotion && !canTurn()) turn = 0
        model.rotation.y = turn
        if (!isFullBody) {
          // Turn the portrait around the middle of the head, so it stays in view.
          const depth = headPosition.z + HEAD_MIDDLE
          model.position.set(-Math.sin(turn) * depth, 0, (1 - Math.cos(turn)) * depth)
        }
        const wantedSkin = looks?.skinColor ?? SKIN_COLOR
        if (wantedSkin !== skinColor) {
          skinColor = wantedSkin
          skin.color.set(wantedSkin)
        }
        const wantedHair = looks?.hairColor ?? null
        if (wantedHair !== dyedColor.hair) applyDye('hair', wantedHair)
        const wantedBrows = looks?.browColor ?? null
        if (wantedBrows !== dyedColor.brows) applyDye('brows', wantedBrows)
        const wantedEyes = looks?.eyeColor ?? null
        if (wantedEyes !== dyedColor.eyes) applyDye('eyes', wantedEyes)

        // The blink goes on top of what the mixer wrote, and comes off again
        // after the frame.
        const overlay = new Map<number, number>()
        const blink = blinkAmount(time - blinkStartedAt)
        for (const index of blinkIndices) overlay.set(index, Math.max(bodyInfluences[index], blink * lidGap()))
        const animated = new Map<number, number>()
        for (const [index, value] of overlay) {
          animated.set(index, bodyInfluences[index])
          bodyInfluences[index] = value
        }

        for (const mesh of followers) {
          const dictionary = mesh.morphTargetDictionary
          const influences = mesh.morphTargetInfluences
          if (!dictionary || !influences) continue
          for (const [name, index] of Object.entries(dictionary)) {
            const bodyIndex = bodyDictionary[name]
            influences[index] = bodyIndex === undefined ? 0 : bodyInfluences[bodyIndex]
          }
        }

        // The stance places the arms itself.
        spreadArms(stance ? 0 : (looks?.armSpread ?? 0))
        rehearsals.shift()?.()
        model.visible = !figureHiddenRef.current
        renderer.render(scene, camera)
        // With reduced motion the cells and the wardrobe are there at once.
        if (prefersReducedMotion) {
          cells?.update(Infinity, restingRef.current, questNewsRef.current, true)
          wardrobe?.update(Infinity, wardrobeOpenRef.current, inventoryViewRef.current)
        }
        cells?.draw(renderer, container.clientWidth)
        askForWardrobe()
        backdropKept = canKeepBackdrop()
        wardrobe?.draw(renderer, container.clientWidth, container.clientHeight, backdropKept ? 'keep' : 'live')
        if (isFullBody) placeOnStone()
        placeBesideLegs()
        placeNiches()
        // Like the blink, the lift must not be there when the mixer runs again.
        for (const { bone, animated } of arms) bone.quaternion.copy(animated)
        stance?.restore()
        legLength?.restore()
        for (const [index, value] of animated) bodyInfluences[index] = value
      }

      /** Lays the page's elements over the niches of the wardrobe. */
      function placeNiches() {
        if (!wardrobe || !wardrobeOpenRef.current) return
        for (const element of nichesRef?.current?.querySelectorAll<HTMLElement>('[data-place]') ?? []) {
          const place = wardrobe.placeAt(element.dataset.place as WardrobePlace, container.clientWidth, container.clientHeight)
          for (const [side, value] of Object.entries(place)) element.style.setProperty(side, `${value.toFixed(1)}px`)
        }
      }

      async function wearClothes() {
        if (!clothes) return
        wardrobe?.mark(wornRef.current, waresRef.current)
        try {
          await clothes.wear(wornRef.current)
        } catch (error) {
          console.warn('A garment could not be put on.', error)
        }
        if (disposed) return
        legLength?.adopt()
        hairOverShirt.value = wornRef.current.includes('shirt') ? HAIR_OVER_SHIRT : 0
        stance?.measure(clothes.worn())
        swaySteps = undefined
        // The figure behind the wardrobe is dressed too, and its arms need a moment to settle.
        backdropKept = false
        backdropWait = DRESSING_SECONDS
        redrawRef.current?.()
      }

      /** The usual time between two frames, in seconds. */
      let frameSeconds = 1 / 60
      /**
       * `now` is when the browser began the frame, not when it got to this function. Frames are shown at even
       * times even if they are worked out a little early or late, so steps of nearly the usual length are
       * taken as even: otherwise the camera would jerk at a full 60 frames a second.
       */
      function renderFrame(now: number) {
        const passed = THREE.MathUtils.clamp((now - lastFrame) / 1000, 0, 0.1)
        lastFrame = now
        const isUsual = Math.abs(passed - frameSeconds) < frameSeconds * 0.45
        frameSeconds = THREE.MathUtils.clamp(frameSeconds + (passed - frameSeconds) * (isUsual ? 0.05 : 0.2), 1 / 130, 1 / 20)
        const deltaSeconds = isUsual ? frameSeconds : passed
        // The main screen wakes as soon as the wardrobe is gone, or the figure is touched.
        if (backdropKept && wardrobe?.isInView && restingRef.current && dragPointer === undefined) {
          wardrobe.update(deltaSeconds, wardrobeOpenRef.current, inventoryViewRef.current)
          if (wardrobe.isInView) {
            wardrobe.draw(renderer, container.clientWidth, container.clientHeight, 'kept')
            placeNiches()
            return
          }
        }
        backdropKept = false
        update(deltaSeconds)
        draw()
      }

      function resize() {
        const width = container.clientWidth
        const height = container.clientHeight
        if (width === 0 || height === 0) return
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        // Resizing clears the canvas, so fill it again before it is shown.
        draw()
      }

      wearHairRef.current = () => void wearHair()
      wearClothesRef.current = () => void wearClothes()
      markWaresRef.current = () => {
        wardrobe?.mark(wornRef.current, waresRef.current)
        redrawRef.current?.()
      }
      // The chosen hair is on before the figure is first shown.
      await Promise.all([wearHair(), wearClothes(), loadRelief()])
      await warmUp(THREE, renderer, scene, camera, () => 0, () => disposed)
      if (disposed) {
        renderer.dispose()
        renderer.forceContextLoss()
        return
      }

      container.appendChild(canvas)
      const resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(container)
      resize()

      let visibilityObserver: IntersectionObserver | undefined
      let isOnScreen = false
      if (prefersReducedMotion) {
        update(0)
        draw()
      } else {
        // Only animate while the portrait is on screen.
        visibilityObserver = new IntersectionObserver(([entry]) => {
          isOnScreen = entry?.isIntersecting ?? false
          if (isOnScreen) {
            lastFrame = performance.now()
            renderer.setAnimationLoop(renderFrame)
          } else {
            renderer.setAnimationLoop(null)
          }
        })
        visibilityObserver.observe(container)
      }

      // Without the animation loop, changes are drawn when they happen.
      if (prefersReducedMotion) redrawRef.current = draw

      // Swipe sideways to turn the figure; it stays the way it was left. A
      // short touch pokes it.
      let pokeFrom = { x: 0, y: 0, at: 0 }
      function onPointerDown(event: PointerEvent) {
        if (!canTurn() || dragPointer !== undefined || (event.pointerType === 'mouse' && event.button !== 0)) return
        dragPointer = event.pointerId
        dragLastX = event.clientX
        pokeFrom = { x: event.clientX, y: event.clientY, at: event.timeStamp }
        container.setPointerCapture(event.pointerId)
      }
      function onPointerMove(event: PointerEvent) {
        if (event.pointerId !== dragPointer) return
        const turned = (event.clientX - dragLastX) * DRAG_TURN
        turn += turned
        if (isFullBody) wobble.push(Math.min(Math.abs(turned), 0.5) * TURN_PUSH)
        dragLastX = event.clientX
        if (prefersReducedMotion) draw()
      }
      function onPointerUp(event: PointerEvent) {
        if (event.pointerId !== dragPointer) return
        dragPointer = undefined
        const moved = Math.hypot(event.clientX - pokeFrom.x, event.clientY - pokeFrom.y)
        const isPoke = event.type === 'pointerup' && moved < POKE_DISTANCE && event.timeStamp - pokeFrom.at < POKE_TIME
        if (isPoke && isFullBody && !prefersReducedMotion) wobble.push(1)
      }
      container.addEventListener('pointerdown', onPointerDown)
      container.addEventListener('pointermove', onPointerMove)
      container.addEventListener('pointerup', onPointerUp)
      container.addEventListener('pointercancel', onPointerUp)

      let greetMember: GreetMember | undefined
      if (greetAction && !prefersReducedMotion) {
        greetMember = {
          isActive: () => isOnScreen,
          isBusy: () => clipPlaying,
          greet: () => {
            clipPlaying = true
            greetHoldEndsAt = undefined
            greetExtraHold = randomBetween(GREET_EXTRA_HOLD)
            greetAction.reset().play()
          },
        }
        greeting.join(greetMember)
      }

      setIsReady(true)

      cleanup = () => {
        if (greetMember) greeting.leave(greetMember)
        redrawRef.current = undefined
        container.removeEventListener('pointerdown', onPointerDown)
        container.removeEventListener('pointermove', onPointerMove)
        container.removeEventListener('pointerup', onPointerUp)
        container.removeEventListener('pointercancel', onPointerUp)
        renderer.setAnimationLoop(null)
        visibilityObserver?.disconnect()
        resizeObserver.disconnect()
        mixer.stopAllAction()
        evening?.dispose()
        cells?.dispose()
        wardrobe?.dispose()
        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          for (const material of materials) {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) value.dispose()
            }
            material.dispose()
          }
        })
        renderer.dispose()
        // The graphics context goes at once, not whenever the page cleans up: each screen makes a new one, and those
        // left waiting hold the memory of the graphics card, which a laptop chip may lose, and Chrome then bars 3D.
        renderer.forceContextLoss()
        canvas.remove()
      }
    }

    start(host).catch((error: unknown) => {
      // The sky with the crest stays when WebGL or the model is unavailable.
      console.warn('3D portrait unavailable, showing the crest instead.', error)
    })

    return () => {
      disposed = true
      cleanup()
      pictureLoader?.dispose()
      setIsReady(false)
    }
  }, [modelUrl, partnerSide, framing, stoneRef, legsRef, nichesRef, restarts])

  return (
    <span
      ref={hostRef}
      className={`character-portrait-3d${framing === 'fullBody' || turnable || faceEditing ? ' character-portrait-3d--turnable' : ''}${closeUp ? ' character-portrait-3d--close-up' : ''}${isReady ? ' is-ready' : ''}`}
    >
      {/* Shown until the figure is ready: the night sky with the shimmering crest. */}
      <span className="loading-sky" aria-hidden="true">
        <span className="loading-sky__crest" />
      </span>
    </span>
  )
}
