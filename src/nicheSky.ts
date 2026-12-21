import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/** The night seen through the shelves of the Inventory: the sky, its stars, and now and then a shooting star. */
export type NicheSky = {
  /** Moves the twinkle and the shooting star on; without it the sky stands still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** The openings of the furniture, with a little to spare behind the stone (metres): the niches, and the small pointed one over them. */
const HALF = 0.69
const FOOT = 0.02
const TOP = 1.575
const UPPER_HALF = 0.2
const UPPER_TOP = 2
/** Behind the shelves, which end at -0.17, with room for the curtain between. */
const DEPTH = -0.3

/** From the height of the zenith down to the horizon: a little lighter than over the main screen, so that brown things stand out. */
const SKY = [[UPPER_TOP, '#070f30'], [TOP, '#0a1540'], [0.8, '#112557'], [FOOT, '#213b70']] as const

const STARS = 170
const UPPER_STARS = 16

/** Seconds between two shooting stars, and the flight of one. */
const COMET_GAP = [10, 22] as const
const COMET_SECONDS = 1.2
/** Metres: its length, and how far it flies. */
const COMET_LENGTH = 0.4
const COMET_FLIGHT = 0.8
/** Radians below the horizontal. */
const COMET_FALL = 0.45

const STAR_VERTEX = /* glsl */ `
attribute vec3 tint;
/** Size in CSS pixels, speed of the twinkle (0: it shines steadily) and where in it the star begins. */
attribute vec3 shine;
uniform float time;
uniform float pixelRatio;
varying vec4 light;
void main() {
  // Two waves out of step, so the flicker does not read as a steady pulse.
  float at = time * shine.y + shine.z;
  float flicker = shine.y > 0.0 ? 0.65 + 0.2 * sin(at * 2.0) + 0.15 * sin(at * 5.3) : 0.9;
  light = vec4(tint, flicker);
  gl_PointSize = shine.x * pixelRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const STAR_FRAGMENT = 'varying vec4 light; void main() { gl_FragColor = vec4(light.rgb, light.a * (1.0 - smoothstep(0.4, 1.0, length(gl_PointCoord - 0.5) * 2.0))); }'

const COMET_FRAGMENT = /* glsl */ `
uniform float level;
varying vec2 at;
void main() {
  // Thin at the end of the tail, round and bright at the head.
  float width = 0.15 + 0.85 * at.x;
  float body = 1.0 - smoothstep(0.3, 1.0, abs(at.y - 0.5) * 2.0 / width);
  gl_FragColor = vec4(1.0, 1.0, 1.0, level * at.x * at.x * body * (1.0 - smoothstep(0.985, 1.0, at.x)));
}`

const between = (min: number, max: number) => min + Math.random() * (max - min)

export function createNicheSky(THREE: Three, parent: ThreeModule.Object3D): NicheSky {
  // The colours lie in the corners of a few triangles, so there is no picture at all.
  const skyShape = new THREE.BufferGeometry()
  const corners: number[] = []
  const colors: number[] = []
  const color = new THREE.Color()
  SKY.slice(1).forEach(([low, lowColor], index) => {
    const [high, highColor] = SKY[index]
    const half = low >= TOP ? UPPER_HALF : HALF
    for (const [x, y, paint] of [[-half, low, lowColor], [half, low, lowColor], [half, high, highColor], [-half, low, lowColor], [half, high, highColor], [-half, high, highColor]] as const) {
      corners.push(x, y, DEPTH)
      colors.push(...color.set(paint).convertLinearToSRGB().toArray())
    }
  })
  skyShape.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3))
  skyShape.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3))
  const skyPaint = new THREE.ShaderMaterial({
    vertexShader: 'attribute vec3 tint; varying vec3 light; void main() { light = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // A grain too fine to see keeps the slow change of colour free of steps.
    fragmentShader: 'varying vec3 light; void main() { gl_FragColor = vec4(light + (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - 0.5) / 255.0, 1.0); }',
  })
  const sky = new THREE.Mesh(skyShape, skyPaint)

  const places: number[] = []
  const tints: number[] = []
  const shines: number[] = []
  for (let i = 0; i < STARS + UPPER_STARS; i += 1) {
    const isUpper = i >= STARS
    const half = (isUpper ? UPPER_HALF : HALF) - 0.02
    places.push(between(-half, half), isUpper ? between(TOP, UPPER_TOP - 0.02) : between(FOOT + 0.02, TOP), DEPTH + 0.003)
    // Most are small and steady, some larger, and about every fourth twinkles.
    const kind = Math.random()
    if (kind < 0.55) {
      tints.push(0.79, 0.84, 1)
      shines.push(2.2, 0, 0)
    } else if (kind < 0.75) {
      tints.push(1, 1, 1)
      shines.push(3.2, 0, 0)
    } else {
      tints.push(...(kind < 0.9 ? [0.87, 0.91, 1] : [1, 0.95, 0.85]))
      shines.push(between(3.6, 5.6), between(0.8, 2.1), between(0, 20))
    }
  }
  const starShape = new THREE.BufferGeometry()
  starShape.setAttribute('position', new THREE.Float32BufferAttribute(places, 3))
  starShape.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3))
  starShape.setAttribute('shine', new THREE.Float32BufferAttribute(shines, 3))
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
  const time = { value: 0 }
  const pixelRatio = { value: 1 }
  const starPaint = new THREE.ShaderMaterial({ ...glow, uniforms: { time, pixelRatio }, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT })
  const stars = new THREE.Points(starShape, starPaint)
  stars.onBeforeRender = (renderer) => {
    pixelRatio.value = renderer.getPixelRatio()
  }

  // Always drawn, though mostly unseen, so that its first flight finds everything ready.
  const cometShape = new THREE.PlaneGeometry(COMET_LENGTH, 0.014).translate(-COMET_LENGTH / 2, 0, 0)
  const level = { value: 0 }
  const cometPaint = new THREE.ShaderMaterial({
    ...glow,
    uniforms: { level },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: COMET_FRAGMENT,
  })
  const comet = new THREE.Mesh(cometShape, cometPaint)
  comet.position.set(0, 1, DEPTH + 0.004)
  const cometStart = new THREE.Vector2()
  let cometAge = -between(...COMET_GAP)

  // Behind the things and the light of the niches.
  sky.renderOrder = -6
  stars.renderOrder = -5
  comet.renderOrder = -4
  parent.add(sky, stars, comet)

  return {
    update(deltaSeconds) {
      time.value += deltaSeconds
      const wasWaiting = cometAge < 0
      cometAge += deltaSeconds
      if (cometAge < 0) return
      if (wasWaiting) {
        const isFlyingRight = Math.random() < 0.5
        // The whole flight, tail and all, stays inside the sky.
        cometStart.set((isFlyingRight ? -1 : 1) * between(0.2, 0.28), between(1.1, 1.35))
        comet.rotation.z = isFlyingRight ? -COMET_FALL : Math.PI + COMET_FALL
      }
      const flight = cometAge / COMET_SECONDS
      if (flight >= 1) {
        level.value = 0
        cometAge = -between(...COMET_GAP)
        return
      }
      level.value = Math.sin(flight * Math.PI) ** 0.6
      comet.position.x = cometStart.x + Math.cos(comet.rotation.z) * flight * COMET_FLIGHT
      comet.position.y = cometStart.y + Math.sin(comet.rotation.z) * flight * COMET_FLIGHT
    },
    dispose() {
      for (const item of [skyShape, skyPaint, starShape, starPaint, cometShape, cometPaint]) item.dispose()
    },
  }
}
