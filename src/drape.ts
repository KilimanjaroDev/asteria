import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * A red cloth with a gold hem, hung in the opening of the arch from its top to the right capital. Its folds run
 * from one end to the other and gather there. It is made in code to the measures of arch.glb, as one mesh of
 * under 1000 triangles; the wind that lifts it is worked out by the graphics chip alone.
 */
export type Drape = {
  /** Moves the wind on; without it the cloth hangs still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** Pieces along the folds and across them, two triangles each. */
const LENGTHS = 24
const WIDTHS = 20
/** The edge of the opening that the cloth is fixed to, a little inside the stone, from the top down (metres). */
const STONE_EDGE = [
  [-0.02, 2.29], [0.15, 2.215], [0.27, 2.155], [0.35, 2.09], [0.407, 2.025], [0.45, 1.963], [0.48, 1.9], [0.502, 1.84], [0.518, 1.78], [0.527, 1.72], [0.53, 1.66], [0.525, 1.6],
] as const
/** The free edge, which sags. */
const FREE_EDGE = [[-0.02, 2.29], [0.045, 2.11], [0.165, 1.9], [0.32, 1.72], [0.525, 1.6]] as const
/** Depth of the edge on the stone, and metres the middle of the cloth and its folds stand out from there. */
const DEPTH = -0.68
const BELLY = 0.07
const FOLD = 0.03
const FOLDS = 3

const RED = '#8c1a22'
const DARK_RED = '#650d17'
const GOLD = '#efbf5e'
const DARK_GOLD = '#9a6420'

/** From the stone (top) to the free edge (bottom), with a braid of gold along the hem. */
function paintCloth() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = RED
  context.fillRect(0, 0, 64, 512)
  // The threads.
  context.fillStyle = DARK_RED
  context.globalAlpha = 0.28
  for (let y = 0; y < 512; y += 4) context.fillRect(0, y, 64, 1.5)
  context.globalAlpha = 1
  context.fillStyle = GOLD
  context.fillRect(0, 462, 64, 4)
  context.fillRect(0, 474, 64, 38)
  context.strokeStyle = DARK_GOLD
  context.lineWidth = 4
  for (const side of [1, -1]) {
    context.beginPath()
    for (let x = 0; x <= 64; x += 2) context.lineTo(x, 493 + side * 11 * Math.sin((x / 64) * Math.PI * 2))
    context.stroke()
  }
  return canvas
}

const WIND = /* glsl */ `
uniform float windTime;
/** Which way the folds run, and how far the wind can move the point (metres). */
attribute vec3 along;
attribute float give;
/** The wind out of the opening, and how steeply it rises along the folds. */
vec2 breeze() {
  float far = dot(position.xy, vec2(5.0, -4.0));
  float strength = 0.6 + 0.4 * sin(windTime * 0.31) * sin(windTime * 0.19 + 1.0);
  float a = far - windTime * 1.15;
  float b = far * 1.9 - windTime * 1.9 + 2.0;
  return strength * vec2(sin(a) + 0.4 * sin(b), 5.0 * cos(a) + 3.8 * cos(b));
}`

export function createDrape(THREE: Three, scene: ThreeModule.Object3D): Drape {
  const curveOf = (points: readonly (readonly [number, number])[]) =>
    new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const stone = curveOf(STONE_EDGE)
  const free = curveOf(FREE_EDGE)

  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const gives: number[] = []
  const alongs: number[] = []
  const indices: number[] = []
  const point = new THREE.Vector3()
  const place = (u: number, v: number) => {
    // Gathered at both ends, so everything opens up towards the middle.
    const open = Math.sin(Math.PI * u) ** 0.8
    const phase = v * FOLDS * Math.PI * 2 + 0.5 * Math.sin(u * 4)
    stone.getPointAt(u, point).lerp(free.getPointAt(u), v)
    // Each fold hangs over the one below.
    point.y -= 0.35 * FOLD * open * Math.sin(phase) * Math.sin(Math.PI * v)
    const pinned = THREE.MathUtils.smoothstep(v, 0, 0.12)
    point.z = DEPTH + open * pinned * (BELLY * Math.sin((Math.PI * v) / 1.4) + FOLD * Math.cos(phase))
    return { open, light: 0.5 + 0.5 * Math.cos(phase) }
  }
  for (let i = 0; i <= LENGTHS; i += 1) {
    for (let j = 0; j <= WIDTHS; j += 1) {
      const u = i / LENGTHS
      const v = j / WIDTHS
      const ahead = (place(Math.min(u + 0.01, 1), v), point.clone())
      ahead.sub((place(Math.max(u - 0.01, 0), v), point)).normalize()
      const { open, light } = place(u, v)
      positions.push(point.x, point.y, point.z)
      alongs.push(ahead.x, ahead.y, ahead.z)
      uvs.push(u * 14, 1 - v)
      // Little light gets into the folds, and under the stone.
      const shade = (0.42 + 0.58 * light) * (0.6 + 0.4 * THREE.MathUtils.smoothstep(v, 0, 0.3))
      colors.push(shade, shade, shade)
      gives.push(0.038 * open * v ** 1.2)
      if (i === LENGTHS || j === WIDTHS) continue
      const a = i * (WIDTHS + 1) + j
      const b = a + WIDTHS + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('give', new THREE.Float32BufferAttribute(gives, 1))
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(alongs, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const texture = new THREE.CanvasTexture(paintCloth())
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 4
  const material = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })
  const windTime = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = windTime
    shader.vertexShader = `${WIND}\n${shader.vertexShader
      // The light moves over the cloth with the wind.
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal - along * breeze().y * give);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += vec3(-0.6, 0.45, 1.0) * breeze().x * give;')}`
  }

  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'Drape'
  mesh.receiveShadow = true
  scene.add(mesh)

  return {
    update: (deltaSeconds) => {
      windTime.value += deltaSeconds
    },
    dispose: () => {
      geometry.dispose()
      texture.dispose()
      material.dispose()
    },
  }
}
