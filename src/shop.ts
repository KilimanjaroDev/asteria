import type * as ThreeModule from 'three'
import crestUrl from '../img/logo_1.png'

type Three = typeof ThreeModule

/**
 * The shop, the third window of the Inventory: under the same stone as the second one, a wooden table
 * stands where its cells are, and the merchant sits behind it. Until the merchant is modelled, his
 * place shows the night sky with the crest shimmering in it, as wherever a figure is still to come.
 */
export type Shop = {
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** The table, in metres: the height of its top, its size, and the depth of its middle. */
const TABLE = { height: 0.72, width: 0.9, depth: 0.34, thickness: 0.035, middle: -0.08, leg: 0.045, apron: 0.08 } as const
const WOOD = '#6b4528'
/** The wall behind the merchant: wide and high enough to fill the opening of the stone. */
const WALL = { width: 1.3, height: 1.56, depth: -0.5, color: '#3a2618' } as const

/** The merchant's place: a pointed arch whose foot is hidden by the table. */
const SEAT = { halfWidth: 0.25, foot: 0.6, springing: 0.967, depth: -0.34 } as const
const SEAT_HEIGHT = SEAT.springing + Math.sqrt(3) * SEAT.halfWidth - SEAT.foot
const CREST = { middle: 1.06, size: 0.3 } as const
/** Texels across the crest, which is only a mask. */
const CREST_TEXELS = 256

const SEAT_FRAGMENT = /* glsl */ `
uniform sampler2D crest;
uniform float time;
varying vec2 at;

vec3 band(float t) {
  // The colours of the crest while a figure loads (.loading-sky__crest in App.css).
  vec3 colors[5] = vec3[5](vec3(0.957, 0.827, 0.58), vec3(0.906, 0.604, 0.545), vec3(0.663, 0.545, 0.878), vec3(0.435, 0.659, 0.933), vec3(0.498, 0.839, 0.784));
  float place = fract(t) * 5.0;
  int index = int(floor(place));
  return mix(colors[index], colors[(index + 1) % 5], fract(place));
}

void main() {
  vec2 p = vec2((at.x - 0.5) * ${(2 * SEAT.halfWidth).toFixed(3)}, ${SEAT.foot.toFixed(3)} + at.y * ${SEAT_HEIGHT.toFixed(3)});
  float halfWidth = ${SEAT.halfWidth.toFixed(3)};
  // Distance to the outline of an equilateral pointed arch; negative inside.
  float edge = p.y < ${SEAT.springing.toFixed(3)}
    ? abs(p.x) - halfWidth
    : length(p - vec2(p.x >= 0.0 ? -halfWidth : halfWidth, ${SEAT.springing.toFixed(3)})) - 2.0 * halfWidth;
  if (edge > 0.0) discard;
  vec3 sky = mix(vec3(0.071, 0.145, 0.298), vec3(0.016, 0.039, 0.125), smoothstep(${SEAT.foot.toFixed(3)}, 1.4, p.y));
  vec2 inCrest = (p - vec2(0.0, ${CREST.middle.toFixed(3)})) / ${CREST.size.toFixed(3)} + 0.5;
  float mask = all(greaterThan(inCrest, vec2(0.0))) && all(lessThan(inCrest, vec2(1.0))) ? texture2D(crest, inCrest).a : 0.0;
  vec3 color = mix(sky, band(inCrest.x * 0.6 - time / 7.0), mask);
  // A thin line of gold along the outline, like the edge of the cards.
  color = mix(color, vec3(0.85, 0.66, 0.33), 1.0 - smoothstep(0.003, 0.007, -edge));
  gl_FragColor = vec4(color, 1.0);
}`

function loadCrest(THREE: Three): ThreeModule.CanvasTexture {
  // The crest is a large picture; a small copy of it is enough for a mask.
  const canvas = document.createElement('canvas')
  canvas.width = CREST_TEXELS
  canvas.height = CREST_TEXELS
  const texture = new THREE.CanvasTexture(canvas)
  const image = new Image()
  image.onload = () => {
    canvas.getContext('2d')?.drawImage(image, 0, 0, CREST_TEXELS, CREST_TEXELS)
    texture.needsUpdate = true
  }
  image.src = crestUrl
  return texture
}

export function createShop(THREE: Three, parent: ThreeModule.Object3D): Shop {
  const disposables: { dispose: () => void }[] = []
  const box = new THREE.BoxGeometry(1, 1, 1)
  const wood = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.72, metalness: 0 })
  disposables.push(box, wood)

  const table = new THREE.Group()
  const part = (width: number, height: number, depth: number, x: number, y: number, z: number) => {
    const piece = new THREE.Mesh(box, wood)
    piece.scale.set(width, height, depth)
    piece.position.set(x, y, z)
    piece.castShadow = true
    piece.receiveShadow = true
    table.add(piece)
  }
  const { height, width, depth, thickness, middle, leg, apron } = TABLE
  part(width, thickness, depth, 0, height - thickness / 2, middle)
  const legX = width / 2 - leg / 2 - 0.02
  const legZ = depth / 2 - leg / 2 - 0.02
  for (const x of [-legX, legX]) for (const z of [-legZ, legZ]) part(leg, height - thickness, leg, x, (height - thickness) / 2, middle + z)
  part(2 * legX, apron, 0.02, 0, height - thickness - apron / 2, middle + legZ)
  for (const x of [-legX, legX]) part(0.02, apron, 2 * legZ, x, height - thickness - apron / 2, middle)
  parent.add(table)

  // The furniture has no back: behind the merchant is the dark wall of the shop, so the main screen does not show through.
  const wallShape = new THREE.PlaneGeometry(WALL.width, WALL.height)
  const wallPaint = new THREE.MeshStandardMaterial({ color: WALL.color, roughness: 0.9 })
  disposables.push(wallShape, wallPaint)
  const wall = new THREE.Mesh(wallShape, wallPaint)
  wall.position.set(0, WALL.height / 2, WALL.depth)
  wall.receiveShadow = true
  parent.add(wall)

  const crest = loadCrest(THREE)
  const time = { value: 0 }
  const seatShape = new THREE.PlaneGeometry(2 * SEAT.halfWidth, SEAT_HEIGHT)
  const seatPaint = new THREE.ShaderMaterial({
    uniforms: { crest: { value: crest }, time },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SEAT_FRAGMENT,
  })
  disposables.push(crest, seatShape, seatPaint)
  const seat = new THREE.Mesh(seatShape, seatPaint)
  seat.position.set(0, SEAT.foot + SEAT_HEIGHT / 2, SEAT.depth)
  parent.add(seat)

  return {
    update(deltaSeconds) {
      time.value += deltaSeconds
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
