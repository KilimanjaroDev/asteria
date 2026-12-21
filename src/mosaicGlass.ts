import type * as ThreeModule from 'three'
import glowPicture from '../img/glass/glow.webp'
import mosaicPicture from '../img/glass/mosaic.webp'

type Three = typeof ThreeModule

/** The back wall of the first window of the Inventory: stained glass, softly lit in the depth of the niches, and its light on the stone. */
export type MosaicGlass = {
  /** Moves the light behind the glass on; without it the light stands still. */
  update: (deltaSeconds: number) => void
  dispose: () => void
}

/** Where the two pictures lie (metres): the same numbers are in scripts/make-mosaic.mjs, which draws them. */
const GLASS = { left: -0.6, right: 0.6, bottom: 0.03, top: 2 }
const GLOW = { left: -0.72, right: 0.72, bottom: 0, top: 2.2 }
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
/** A little sharper than usual, so that the thin leads stay clean. */
const GLASS_FRAGMENT = `${CLOUDS} void main() { gl_FragColor = vec4(texture2D(map, at, -0.6).rgb * (0.96 + 0.06 * cloud()), 1.0); }`
/** The blending multiplies the stone by twice this, so its grain stays. */
const GLOW_FRAGMENT = `${CLOUDS} void main() { gl_FragColor = vec4(0.5 + (texture2D(map, at).rgb - 0.5) * (0.9 + 0.2 * cloud()), 1.0); }`

/** Two rectangles with a picture each, and no lights or shadows: everything is painted beforehand. */
export async function createMosaicGlass(THREE: Three, parent: ThreeModule.Object3D): Promise<MosaicGlass> {
  const loader = new THREE.TextureLoader()
  const [mosaic, glow] = await Promise.all([loader.loadAsync(mosaicPicture), loader.loadAsync(glowPicture)])
  mosaic.anisotropy = 4
  const time = { value: 0 }
  const disposables: { dispose: () => void }[] = [mosaic, glow]
  const lay = (map: ThreeModule.Texture, { left, right, bottom, top }: typeof GLASS, depth: number, order: number, fragmentShader: string, blending: Partial<ThreeModule.ShaderMaterialParameters>) => {
    const shape = new THREE.PlaneGeometry(right - left, top - bottom)
    const paint = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, time }, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, ...blending })
    const mesh = new THREE.Mesh(shape, paint)
    mesh.position.set((left + right) / 2, (bottom + top) / 2, depth)
    mesh.renderOrder = order
    parent.add(mesh)
    disposables.push(shape, paint)
  }
  // The light falls on the stone alone; the glass comes after it, and then the candle light of a niche.
  lay(glow, GLOW, GLOW_DEPTH, -4, GLOW_FRAGMENT, { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor })
  lay(mosaic, GLASS, GLASS_DEPTH, -3, GLASS_FRAGMENT, { blending: THREE.NoBlending })
  return {
    update: (deltaSeconds) => {
      time.value += deltaSeconds
    },
    dispose: () => {
      for (const item of disposables) item.dispose()
    },
  }
}
