import type * as ThreeModule from 'three'

type Three = typeof ThreeModule
type Range = readonly [number, number]

/** The night sky's stars, some of them twinkling, and now and then a shooting star. */
export type NightStars = {
  /** A shooting star crosses the sky that this camera sees. */
  update: (deltaSeconds: number, camera: ThreeModule.PerspectiveCamera) => void
  dispose: () => void
}

/** Metres from the figure back to the stars, just in front of the sky. */
const DEPTH = -59
/**
 * Star groups: how many, their size in CSS pixels, and how fast they twinkle
 * (0: they shine steadily).
 */
const GROUPS = [
  { count: 190, size: 2.2, color: 0xc9d6ff, twinkle: 0 },
  { count: 60, size: 3.4, color: 0xffffff, twinkle: 0 },
  { count: 34, size: 3.8, color: 0xdfe8ff, twinkle: 1.3 },
  { count: 26, size: 4.6, color: 0xfff2d8, twinkle: 2.1 },
  { count: 14, size: 6, color: 0xffffff, twinkle: 0.8 },
] as const

/** Seconds between two shooting stars, and the flight of one. */
const COMET_GAP: Range = [10, 22]
const COMET_SECONDS = 1.2
/** Length and flight, as a share of the width of the view. */
const COMET_LENGTH = 0.32
const COMET_FLIGHT = 0.75
/** Radians below the horizontal. */
const COMET_FALL = 0.45

function between([min, max]: Range) {
  return min + Math.random() * (max - min)
}

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  return canvas
}

/** A crisp point of light with a narrow soft edge. */
function paintStar(context: CanvasRenderingContext2D) {
  const light = context.createRadialGradient(16, 16, 0, 16, 16, 16)
  light.addColorStop(0, 'rgba(255, 255, 255, 1)')
  light.addColorStop(0.45, 'rgba(255, 255, 255, 0.95)')
  light.addColorStop(0.7, 'rgba(255, 255, 255, 0.25)')
  light.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = light
  context.fillRect(0, 0, 32, 32)
}

function paintComet(context: CanvasRenderingContext2D) {
  const tail = context.createLinearGradient(0, 0, 256, 0)
  tail.addColorStop(0, 'rgba(255, 255, 255, 0)')
  tail.addColorStop(1, 'rgba(255, 255, 255, 1)')
  context.fillStyle = tail
  context.beginPath()
  context.moveTo(0, 8)
  context.lineTo(250, 3)
  context.arc(250, 8, 5, -Math.PI / 2, Math.PI / 2)
  context.fill()
}

export function createNightStars(THREE: Three, scene: ThreeModule.Scene): NightStars {
  const disposables: { dispose: () => void }[] = []
  function keep<T extends { dispose: () => void }>(item: T) {
    disposables.push(item)
    return item
  }
  const glow = { transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }

  const dot = keep(new THREE.CanvasTexture(paint(32, 32, paintStar)))
  const groups = GROUPS.map(({ count, size, color, twinkle }) => {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      positions.set([(Math.random() - 0.5) * 28, 1.8 + Math.random() ** 0.8 * 17, DEPTH], i * 3)
    }
    const geometry = keep(new THREE.BufferGeometry())
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = keep(new THREE.PointsMaterial({ ...glow, color, map: dot, size, sizeAttenuation: false }))
    const points = new THREE.Points(geometry, material)
    points.renderOrder = -9
    scene.add(points)
    return { material, twinkle }
  })

  const comet = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(1, 1)),
    keep(new THREE.MeshBasicMaterial({ ...glow, map: keep(new THREE.CanvasTexture(paint(256, 16, paintComet))) })),
  )
  comet.visible = false
  comet.renderOrder = -8
  scene.add(comet)
  const cometStart = new THREE.Vector3()
  let cometFlight = 0
  let cometAge = -between(COMET_GAP)

  const ray = new THREE.Vector3()
  /** The point of the star plane that the camera shows at these screen coordinates (-1 to 1). */
  function skyAt(camera: ThreeModule.PerspectiveCamera, x: number, y: number) {
    camera.updateMatrixWorld()
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position)
    return ray.multiplyScalar((DEPTH - camera.position.z) / ray.z).add(camera.position)
  }

  let time = 0
  return {
    update(deltaSeconds, camera) {
      time += deltaSeconds
      for (const { material, twinkle } of groups) {
        // Two waves out of step, so the flicker does not read as a steady pulse.
        if (twinkle) material.opacity = 0.65 + 0.2 * Math.sin(time * twinkle * 2) + 0.15 * Math.sin(time * twinkle * 5.3)
      }

      const wasWaiting = cometAge < 0
      cometAge += deltaSeconds
      if (cometAge < 0) return
      if (wasWaiting) {
        const isFlyingRight = Math.random() < 0.5
        const width = skyAt(camera, 1, 0).x - skyAt(camera, -1, 0).x
        cometStart.copy(skyAt(camera, (isFlyingRight ? -1 : 1) * between([0.3, 0.5]), between([0.55, 0.7])))
        cometFlight = width * COMET_FLIGHT
        comet.rotation.z = isFlyingRight ? -COMET_FALL : Math.PI + COMET_FALL
        comet.scale.set(width * COMET_LENGTH, width * 0.014, 1)
      }
      const flight = cometAge / COMET_SECONDS
      comet.visible = flight < 1
      if (!comet.visible) {
        cometAge = -between(COMET_GAP)
        return
      }
      comet.material.opacity = Math.sin(flight * Math.PI) ** 0.6
      comet.position.copy(cometStart)
      comet.position.x += Math.cos(comet.rotation.z) * flight * cometFlight
      comet.position.y += Math.sin(comet.rotation.z) * flight * cometFlight
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
