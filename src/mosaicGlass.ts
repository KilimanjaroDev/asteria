import type * as ThreeModule from 'three'
import glowPicture from '../img/glass/glow.webp'
import mosaicPicture from '../img/glass/mosaic.webp'
import storageGlowPicture from '../img/glass/storage-glow.webp'
import storageMosaicPicture from '../img/glass/storage-mosaic.webp'

type Three = typeof ThreeModule

/** The back wall of a window of the Inventory: stained glass, softly lit in the depth of the niches or cells, and its light on the stone. */
export type MosaicGlass = {
  /** Moves the light behind the glass on; without it the light stands still. */
  update: (deltaSeconds: number) => void
  /** How far one of the niches or cells is changed by its thing, 0 (evening) to 1: the sun shines behind a niche, a cell gets a plain pane. */
  shine: (niche: number, level: number) => void
  /**
   * The same glass in another window with the same furniture. It shares the pictures, but has a sun of its own:
   * the returned function sets how strongly it shines behind a cell, and in what colour (white is the plain sun).
   */
  repeatIn: (parent: ThreeModule.Object3D) => (niche: number, level: number, hue?: readonly [number, number, number]) => void
  dispose: () => void
}

type Rectangle = { left: number; right: number; bottom: number; top: number }
/**
 * The two windows: the one for what is worn (Abundance) and the one with the even cells (the fox). Where their two pictures
 * lie (metres): the same numbers are in scripts/make-mosaic.mjs, which draws them.
 */
const WINDOWS: Record<'wardrobe' | 'storage', { glass: Rectangle; glow: Rectangle; pictures: [string, string] }> = {
  wardrobe: { glass: { left: -0.6, right: 0.6, bottom: 0.03, top: 2 }, glow: { left: -0.72, right: 0.72, bottom: 0, top: 2.2 }, pictures: [mosaicPicture, glowPicture] },
  storage: { glass: { left: -0.57, right: 0.57, bottom: 0.075, top: 1.45 }, glow: { left: -0.72, right: 0.72, bottom: 0, top: 1.62 }, pictures: [storageMosaicPicture, storageGlowPicture] },
}
/** What one sees of the glass through each cell of the second window (middle and size, metres), from the top left one on, row by row; measured in the game, as in the script. */
const CELL_COLUMNS = [[-0.542, -0.321], [-0.258, -0.027], [0.025, 0.258], [0.321, 0.542]] as const
const CELL_ROWS = [[1.206, 1.42], [0.931, 1.145], [0.654, 0.859], [0.379, 0.571], [0.103, 0.283]] as const
export const SEEN_CELLS = CELL_ROWS.flatMap(([bottom, top]) => CELL_COLUMNS.map(([left, right]) => ({ x: (left + right) / 2, y: (bottom + top) / 2, width: right - left, height: top - bottom })))
/** Just behind the shelves, which end at -0.17, and just before the stone. */
const GLASS_DEPTH = -0.2
const GLOW_DEPTH = 0.03

const VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
/** The light on the wall changes slowly. */
const CLOUDS = /* glsl */ `
uniform sampler2D map;
uniform float time;
varying vec2 at;
float cloud() { return sin(at.x * 3.1 + at.y * 2.3 - time * 0.42) * 0.6 + sin(at.x * 2.0 - at.y * 5.2 + time * 0.27) * 0.4; }`
/**
 * Behind an empty niche is a soft evening, amber below and cooler above; behind a worn garment the sun shines through
 * the glass, strongest round the garment. Behind a thing that only lies in its cell (`plain`) the drawing gives way to a matt
 * pane of one quiet colour that does not shine: cooler than the brown things, darker than the white and lighter than the dark ones. The picture is read a little sharper than usual, so that the thin leads stay clean.
 */
const glassFragment = (count: number, GLASS: Rectangle) => `${CLOUDS}
uniform vec4 niches[${count}];
uniform float sun[${count}];
uniform vec3 hues[${count}];
uniform float plain;
void main() {
  vec3 glass = texture2D(map, at, -0.6).rgb;
  vec3 evening = glass * mix(vec3(1.04, 0.83, 0.62), vec3(0.82, 0.79, 0.88), smoothstep(0.05, 0.95, at.y)) * (1.0 + 0.06 * cloud());
  vec2 place = vec2(${GLASS.left.toFixed(3)}, ${GLASS.bottom.toFixed(3)}) + at * vec2(${(GLASS.right - GLASS.left).toFixed(3)}, ${(GLASS.top - GLASS.bottom).toFixed(3)});
  float day = 0.0;
  float near = 0.0;
  vec3 hue = vec3(1.0);
  for (int i = 0; i < ${count}; i++) {
    vec2 off = (place - niches[i].xy) / niches[i].zw;
    float here = sun[i] * step(abs(off.x), 0.6) * step(abs(off.y), 0.53);
    day += here;
    hue = mix(hue, hues[i], step(0.001, here));
    near += here * exp(-dot(off * vec2(1.5, 2.0), off * vec2(1.5, 2.0)));
  }
  // Strong light lifts the shadows and shines a little over the leads.
  vec3 lifted = pow(glass, vec3(0.6, 0.66, 0.8));
  vec3 sunny = lifted * vec3(1.13, 1.0, 0.7) * (0.92 + 0.22 * near) + vec3(0.2, 0.13, 0.03) * near * (1.0 + 0.12 * cloud());
  float drawing = dot(glass, vec3(0.3, 0.59, 0.11)) - 0.4;
  vec3 pane = vec3(0.42, 0.545, 0.6) * (0.76 + 0.4 * near + 0.1 * drawing);
  gl_FragColor = vec4(mix(evening, mix(sunny * hue, pane, plain), day), 1.0);
}`
/** The blending multiplies the stone by twice this, so its grain stays. */
const GLOW_FRAGMENT = `${CLOUDS} void main() { gl_FragColor = vec4(0.5 + (texture2D(map, at).rgb - 0.5) * (0.9 + 0.2 * cloud()), 1.0); }`

/** Two rectangles with a picture each, and no lights or shadows: everything is painted beforehand. `niches` are where the sun can shine. */
export async function createMosaicGlass(THREE: Three, parent: ThreeModule.Object3D, which: keyof typeof WINDOWS, niches: readonly { x: number; y: number; width: number; height: number }[]): Promise<MosaicGlass> {
  const { glass: GLASS, glow: GLOW, pictures } = WINDOWS[which]
  const loader = new THREE.TextureLoader()
  const [mosaic, glow] = await Promise.all(pictures.map((picture) => loader.loadAsync(picture)))
  mosaic.anisotropy = 4
  const time = { value: 0 }
  const sun = { value: niches.map(() => 0), hues: niches.map(() => new THREE.Vector3(1, 1, 1)), plain: which === 'storage' ? 1 : 0 }
  const boxes = { value: niches.map(({ x, y, width, height }) => new THREE.Vector4(x, y, width, height)) }
  const disposables: { dispose: () => void }[] = [mosaic, glow]
  type Sun = { value: number[]; hues: ThreeModule.Vector3[]; plain: number }
  const lay = (into: ThreeModule.Object3D, itsSun: Sun, map: ThreeModule.Texture, { left, right, bottom, top }: Rectangle, depth: number, order: number, fragmentShader: string, blending: Partial<ThreeModule.ShaderMaterialParameters>) => {
    const shape = new THREE.PlaneGeometry(right - left, top - bottom)
    const paint = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, time, sun: itsSun, hues: { value: itsSun.hues }, plain: { value: itsSun.plain }, niches: boxes }, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, ...blending })
    const mesh = new THREE.Mesh(shape, paint)
    mesh.position.set((left + right) / 2, (bottom + top) / 2, depth)
    mesh.renderOrder = order
    into.add(mesh)
    disposables.push(shape, paint)
  }
  const layBoth = (into: ThreeModule.Object3D, itsSun: Sun) => {
    // The light falls on the stone alone, and so does the sun of a niche (stoneWardrobe.ts); the glass comes after them.
    lay(into, itsSun, glow, GLOW, GLOW_DEPTH, -4, GLOW_FRAGMENT, { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor })
    lay(into, itsSun, mosaic, GLASS, GLASS_DEPTH, -3, glassFragment(niches.length, GLASS), { blending: THREE.NoBlending })
  }
  layBoth(parent, sun)
  return {
    update: (deltaSeconds) => {
      time.value += deltaSeconds
    },
    shine: (niche, level) => {
      sun.value[niche] = level
    },
    repeatIn: (other) => {
      const otherSun: Sun = { value: niches.map(() => 0), hues: niches.map(() => new THREE.Vector3(1, 1, 1)), plain: 0 }
      layBoth(other, otherSun)
      return (niche, level, hue = [1, 1, 1]) => {
        otherSun.value[niche] = level
        otherSun.hues[niche].set(...hue)
      }
    },
    dispose: () => {
      for (const item of disposables) item.dispose()
    },
  }
}
