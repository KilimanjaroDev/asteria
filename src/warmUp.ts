import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/** A scene that is drawn over the figure's own, and how it is made ready. */
export type Warmable = {
  readonly scenes: readonly (readonly [ThreeModule.Object3D, ThreeModule.Camera])[]
  /** What is left for the first drawing (shapes, shadows), as steps for one frame each. They draw into one pixel, so run them before the frame itself. */
  rehearsal: (renderer: ThreeModule.WebGLRenderer) => (() => void)[]
}

/** Pictures that each graphics context has already. */
const handedOver = new WeakMap<ThreeModule.WebGLRenderer, WeakSet<ThreeModule.Texture>>()

/**
 * Throws the unpacked picture of a texture away once the graphics card has it; otherwise every picture lies in
 * the memory twice. It cannot be handed over again, so after a lost graphics context the models are loaded anew
 * (`CharacterPortrait3D`). Not for pictures that are read or shared later, such as those of the character.
 */
export function keepOnCardOnly(texture: ThreeModule.Texture) {
  texture.onUpdate = () => {
    const picture: unknown = texture.image
    if (typeof ImageBitmap !== 'undefined' && picture instanceof ImageBitmap) picture.close()
    // A compressed picture (KTX2) keeps its data here, one part for each size.
    if ('isCompressedTexture' in texture) texture.mipmaps = []
  }
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/**
 * Gets a scene ready for the graphics card before it is first drawn: the programs of its materials are
 * compiled aside, and its pictures are handed over one at a time. Left to the first frame, all this would
 * stop the picture for a good part of a second on a phone.
 *
 * `gap` is the time between two pictures in milliseconds: room for frames of what is already on the screen.
 * `isGone` tells that the view was closed meanwhile.
 */
export async function warmUp(
  THREE: Three,
  renderer: ThreeModule.WebGLRenderer,
  scene: ThreeModule.Object3D,
  camera: ThreeModule.Camera,
  gap: () => number,
  isGone: () => boolean,
) {
  await renderer.compileAsync(scene, camera)
  const known = handedOver.get(renderer) ?? new WeakSet()
  handedOver.set(renderer, known)
  const textures = new Set<ThreeModule.Texture>()
  scene.traverse((object) => {
    const { material } = object as Partial<ThreeModule.Mesh>
    for (const one of material ? [material].flat() : []) {
      const values = one instanceof THREE.ShaderMaterial ? Object.values(one.uniforms).map(({ value }) => value) : Object.values(one)
      for (const value of values) {
        if (value instanceof THREE.Texture && value.image && !value.isRenderTargetTexture && !known.has(value)) textures.add(value)
      }
    }
  })
  for (const texture of textures) {
    if (isGone()) return
    renderer.initTexture(texture)
    known.add(texture)
    await pause(gap())
  }
}
