import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * A long red curtain with a gold hem, hung behind the stone of the arch: the stone hides its top and its right
 * side, and the free edge falls from the crown of the arch down to the right column. It is made in code to the
 * measures of arch.glb, as one mesh of under 1000 triangles; the wind that lifts it is worked out by the
 * graphics chip alone.
 */
export type Drape = {
  /** Moves the wind on; without it the cloth hangs still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** Pieces down the folds and across them, two triangles each. */
const LENGTHS = 20
const WIDTHS = 24
/** The free edge, from the top down (metres), and the side that stays behind the stone. */
const FREE_EDGE = [[0.19, 2.5], [0.235, 2.2], [0.285, 1.84], [0.37, 1.11], [0.455, 0.59], [0.55, 0.12], [0.58, 0.01]] as const
const HIDDEN_EDGE = [[0.78, 2.5], [0.76, 1.6], [0.74, 0.8], [0.74, 0.01]] as const
/** Behind the arch, whose back is at -0.92. */
const DEPTH = -1.03
const FOLD = 0.035
const FOLDS = 5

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
  float far = dot(position.xy, vec2(2.0, -3.6));
  float strength = 0.6 + 0.4 * sin(windTime * 0.31) * sin(windTime * 0.19 + 1.0);
  float a = far - windTime * 1.15;
  float b = far * 1.9 - windTime * 1.9 + 2.0;
  return strength * vec2(sin(a) + 0.4 * sin(b), 3.6 * cos(a) + 2.7 * cos(b));
}`

export function createDrape(THREE: Three, scene: ThreeModule.Object3D): Drape {
  const curveOf = (points: readonly (readonly [number, number])[]) =>
    new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const hidden = curveOf(HIDDEN_EDGE)
  const free = curveOf(FREE_EDGE)

  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const gives: number[] = []
  const alongs: number[] = []
  const indices: number[] = []
  const point = new THREE.Vector3()
  const place = (u: number, v: number) => {
    // The folds wander a little on their way down, and are deeper where the cloth is drawn together.
    const phase = v * FOLDS * Math.PI * 2 + 0.7 * Math.sin(u * 5 + v * 3) * (1 - v)
    hidden.getPointAt(u, point).lerp(free.getPointAt(u), v)
    // Each fold turns a little over its neighbour, so they are not even waves.
    point.x += 0.3 * FOLD * Math.sin(phase) * (1 - v)
    point.z = DEPTH + FOLD * (0.7 + 0.3 * u) * (Math.cos(phase) + 0.3 * Math.cos(phase * 0.5 + 1))
    return 0.5 + 0.5 * Math.cos(phase)
  }
  for (let i = 0; i <= LENGTHS; i += 1) {
    for (let j = 0; j <= WIDTHS; j += 1) {
      const u = i / LENGTHS
      const v = j / WIDTHS
      const ahead = (place(Math.min(u + 0.01, 1), v), point.clone())
      ahead.sub((place(Math.max(u - 0.01, 0), v), point)).normalize()
      const light = place(u, v)
      positions.push(point.x, point.y, point.z)
      alongs.push(ahead.x, ahead.y, ahead.z)
      uvs.push(u * 44, 1 - v)
      // Little light gets into the folds.
      const shade = 0.4 + 0.6 * light
      colors.push(shade, shade, shade)
      // It hangs from the top, and the column holds it a little at the foot.
      gives.push(0.045 * v * Math.sin(Math.PI * Math.min(u, 1) * 0.85))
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
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += vec3(-0.6, 0.0, 0.8) * breeze().x * give;')}`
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
