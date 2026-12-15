import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * A burning torch on the right-hand wall of the arch. It gives a faint, uneasy
 * light, and in the close-up its smouldering ash drifts past the face.
 */
export type Torch = {
  /** `closeUp`: how far the camera is from the full figure (0) to the face (1). */
  update: (deltaSeconds: number, camera: ThreeModule.PerspectiveCamera, closeUp: number) => void
  dispose: () => void
}

/** Middle of the rim of the basket, in metres; the wall is behind it at WALL_Z. */
const HEAD = [0.775, 1.36, -0.39] as const
const WALL_Z = -0.53
/** Radians the torch leans away from the wall. */
const LEAN = 0.16

const LIGHT_COLOR = 0xff9348
/** Kept low: the torch should be felt on the skin, not seen. */
const LIGHT_POWER = 0.42
const HALO_OPACITY = 0.3

const ASH_COUNT = 40

const FLAME_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const FLAME_FRAGMENT = /* glsl */ `
uniform float time;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float y = vUv.y;
  // Rising noise bends the flame, more towards the tip.
  float bend = noise(vec2(vUv.x * 2.5, y * 2.6 - time * 1.9)) - 0.5;
  float lick = noise(vec2(vUv.x * 6.0 + 9.0, y * 5.0 - time * 3.4)) - 0.5;
  float x = (vUv.x - 0.5) * 2.0 + (bend * 0.9 + lick * 0.45) * y;
  float width = 0.62 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.12, 0.2, y);
  float body = 1.0 - abs(x) / max(width, 0.001);
  body -= max(lick, 0.0) * y * 1.1;
  float alpha = smoothstep(0.0, 0.35, body) * smoothstep(0.0, 0.06, y);
  float heat = clamp(body * 1.25 - y * 0.55, 0.0, 1.0);
  vec3 color = mix(vec3(0.86, 0.24, 0.05), vec3(1.0, 0.62, 0.16), smoothstep(0.0, 0.45, heat));
  color = mix(color, vec3(1.0, 0.93, 0.66), smoothstep(0.4, 0.95, heat));
  gl_FragColor = vec4(color, alpha * 0.95);
}`

/** Each flake's whole path follows from its seed and the time. */
const ASH_VERTEX = /* glsl */ `
attribute vec4 seed;
uniform float time;
uniform float pixels;
uniform vec2 halfView;
varying float vShown;
varying float vHeat;
varying vec2 vTurn;
varying float vShape;

void main() {
  float life = mix(5.0, 10.0, seed.x);
  float run = time / life + seed.y;
  float age = fract(run);
  // A new path every time round.
  vec2 dice = fract(seed.zw + floor(run) * vec2(0.618, 0.381));
  float sway = time * mix(0.7, 1.6, dice.x) + seed.y * 40.0;
  // From beyond the right edge, where the torch is, up and to the left.
  vec2 view = vec2(mix(0.75, 1.5, dice.x), mix(-0.35, 0.45, dice.y));
  view += vec2(-mix(0.9, 2.5, seed.z) * pow(age, 1.2), mix(0.6, 1.3, seed.w) * age);
  view += vec2(sin(sway), cos(sway * 0.8)) * 0.07 * age;
  vec3 place = vec3(view * halfView, mix(-0.3, 0.35, seed.w));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  gl_PointSize = pixels * mix(5.0, 13.0, seed.x * seed.x) * (1.0 + place.z);
  vShown = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.65, 1.0, age));
  // It glows up now and then as the air reaches it, and slowly dies down.
  vHeat = (1.0 - smoothstep(0.35, 0.95, age)) * (0.65 + 0.35 * sin(sway * 3.1));
  vTurn = vec2(cos(sway), sin(sway));
  vShape = seed.x * 20.0;
}`

const ASH_FRAGMENT = /* glsl */ `
uniform float amount;
varying float vShown;
varying float vHeat;
varying vec2 vTurn;
varying float vShape;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  p = vec2(p.x * vTurn.x - p.y * vTurn.y, (p.x * vTurn.y + p.y * vTurn.x) * 1.5);
  float angle = atan(p.y, p.x);
  float edge = 0.55 + 0.13 * sin(angle * 3.0 + vShape) + 0.08 * sin(angle * 5.0 - vShape);
  float distance = length(p);
  float flake = 1.0 - smoothstep(edge * 0.75, edge, distance);
  float glow = (1.0 - smoothstep(0.0, 1.0, distance)) * vHeat * 0.75;
  vec3 ember = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.8, 0.45), vHeat * vHeat);
  vec3 color = mix(vec3(0.42, 0.39, 0.4), ember, smoothstep(0.05, 0.4, vHeat));
  float alpha = max(flake * mix(0.6, 1.0, vHeat), glow) * vShown * amount;
  gl_FragColor = vec4(color, alpha);
}`

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  return canvas
}

function paintWood(context: CanvasRenderingContext2D) {
  const { width, height } = context.canvas
  context.fillStyle = '#5b3b24'
  context.fillRect(0, 0, width, height)
  for (let x = 0; x < width; x += 1) {
    const shade = Math.sin(x * 1.7) + Math.sin(x * 0.63 + 2)
    context.fillStyle = shade > 0 ? `rgba(140, 98, 60, ${shade * 0.18})` : `rgba(24, 13, 8, ${-shade * 0.26})`
    context.fillRect(x, 0, 1, height)
  }
  // Charred towards the fire.
  const char = context.createLinearGradient(0, 0, 0, height * 0.4)
  char.addColorStop(0, 'rgba(14, 9, 8, 0.85)')
  char.addColorStop(1, 'rgba(14, 9, 8, 0)')
  context.fillStyle = char
  context.fillRect(0, 0, width, height)
}

function paintHalo(context: CanvasRenderingContext2D) {
  const halo = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  halo.addColorStop(0, 'rgba(255, 160, 80, 0.9)')
  halo.addColorStop(0.3, 'rgba(255, 130, 55, 0.35)')
  halo.addColorStop(1, 'rgba(255, 110, 40, 0)')
  context.fillStyle = halo
  context.fillRect(0, 0, 128, 128)
}

export function createTorch(THREE: Three, scene: ThreeModule.Scene): Torch {
  const disposables: { dispose: () => void }[] = []
  function keep<T extends { dispose: () => void }>(item: T) {
    disposables.push(item)
    return item
  }

  const torch = new THREE.Group()
  torch.position.set(...HEAD)
  scene.add(torch)
  const iron = keep(new THREE.MeshStandardMaterial({ color: 0x3a3436, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide }))
  const woodTexture = keep(new THREE.CanvasTexture(paint(64, 128, paintWood)))
  woodTexture.colorSpace = THREE.SRGBColorSpace
  const wood = keep(new THREE.MeshStandardMaterial({ map: woodTexture, roughness: 0.9 }))
  function addPart(parent: ThreeModule.Object3D, geometry: ThreeModule.BufferGeometry, material: ThreeModule.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(keep(geometry), material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  // The stick with its iron basket leans away from the wall.
  const stick = new THREE.Group()
  stick.rotation.x = LEAN
  torch.add(stick)
  addPart(stick, new THREE.CylinderGeometry(0.021, 0.013, 0.5, 8), wood, 0, -0.33, 0)
  addPart(stick, new THREE.CylinderGeometry(0.046, 0.024, 0.085, 8, 1, true), iron, 0, -0.06, 0)
  addPart(stick, new THREE.CylinderGeometry(0.034, 0.03, 0.06, 8), wood, 0, -0.045, 0)
  for (const [y, radius] of [[-0.018, 0.047], [-0.1, 0.026], [-0.3, 0.021]] as const) {
    const ring = addPart(stick, new THREE.TorusGeometry(radius, 0.005, 5, 10), iron, 0, y, 0)
    ring.rotation.x = Math.PI / 2
  }
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2
    const prong = addPart(stick, new THREE.ConeGeometry(0.006, 0.05, 4), iron, Math.cos(angle) * 0.047, 0.005, Math.sin(angle) * 0.047)
    prong.rotation.set(Math.sin(angle) * 0.2, 0, -Math.cos(angle) * 0.2)
  }
  // The bracket that holds it to the wall.
  const gripZ = -Math.sin(LEAN) * 0.3
  const reach = HEAD[2] + gripZ - WALL_Z
  addPart(torch, new THREE.BoxGeometry(0.014, 0.014, reach), iron, 0, -0.297, gripZ - reach / 2)
  addPart(torch, new THREE.BoxGeometry(0.042, 0.13, 0.012), iron, 0, -0.297, gripZ - reach + 0.006)

  const flameUniforms = { time: { value: 0 } }
  const flame = addPart(
    torch,
    new THREE.PlaneGeometry(0.17, 0.27),
    keep(
      new THREE.ShaderMaterial({
        uniforms: flameUniforms,
        vertexShader: FLAME_VERTEX,
        fragmentShader: FLAME_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    ),
    0,
    0.095,
    0.01,
  )
  flame.renderOrder = 3

  const haloMaterial = keep(
    new THREE.MeshBasicMaterial({
      map: keep(new THREE.CanvasTexture(paint(128, 128, paintHalo))),
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      opacity: HALO_OPACITY,
    }),
  )
  const halo = addPart(torch, new THREE.PlaneGeometry(0.75, 0.75), haloMaterial, 0, 0.08, 0.02)
  halo.renderOrder = 2

  const light = new THREE.PointLight(LIGHT_COLOR, LIGHT_POWER, 0, 1.5)
  light.position.set(-0.02, 0.12, 0.24)
  torch.add(light)

  const seeds = new Float32Array(ASH_COUNT * 4).map(() => Math.random())
  const ashGeometry = keep(new THREE.BufferGeometry())
  ashGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ASH_COUNT * 3), 3))
  ashGeometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
  const ashUniforms = {
    time: flameUniforms.time,
    amount: { value: 0 },
    pixels: { value: Math.min(window.devicePixelRatio, 2) },
    halfView: { value: new THREE.Vector2(1, 1) },
  }
  const ash = new THREE.Points(
    ashGeometry,
    keep(
      new THREE.ShaderMaterial({
        uniforms: ashUniforms,
        vertexShader: ASH_VERTEX,
        fragmentShader: ASH_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    ),
  )
  ash.frustumCulled = false
  ash.renderOrder = 4
  ash.visible = false
  scene.add(ash)

  const direction = new THREE.Vector3()
  return {
    update(deltaSeconds, camera, closeUp) {
      const time = (flameUniforms.time.value += deltaSeconds)
      const flicker = 1 + 0.1 * Math.sin(time * 9.1) * Math.sin(time * 3.7) + 0.06 * Math.sin(time * 17.3 + 1)
      light.intensity = LIGHT_POWER * flicker
      haloMaterial.opacity = HALO_OPACITY * flicker

      // The ash fills the view where the figure stands, at any distance.
      const amount = THREE.MathUtils.smoothstep(closeUp, 0.6, 1)
      ash.visible = amount > 0
      if (!ash.visible) return
      ashUniforms.amount.value = amount
      camera.getWorldDirection(direction)
      const distance = -camera.position.z / direction.z
      ash.position.copy(camera.position).addScaledVector(direction, distance)
      const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance
      ashUniforms.halfView.value.set(halfHeight * camera.aspect, halfHeight)
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
