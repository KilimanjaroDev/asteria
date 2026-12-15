import type * as ThreeModule from 'three'

type Three = typeof ThreeModule

/**
 * Presses the thighs of a heavy body together like soft flesh.
 *
 * The bones only turn the legs, so full thighs would cross each other or leave
 * a ragged slit. Here everything on the inside of a thigh that comes near the
 * line between the legs is laid against that line, and the skin around it gives
 * way evenly. Where they touch, both thighs are lit as one surface, with a soft
 * crease between them.
 */
export type LegPress = {
  /** Adds the press to a material that has the `restPoint` attribute. */
  patch: (shader: { uniforms: Record<string, ThreeModule.IUniform>; vertexShader: string; fragmentShader: string }) => void
  /**
   * The line between the legs, from the hips down to the knees, in the model's
   * space, and how heavy the body is (0 to 1).
   */
  set: (hips: ThreeModule.Vector3, knees: ThreeModule.Vector3, fat: number) => void
}

/** Metres on each side of the line that are closed for the heaviest body. */
const REACH = 0.027
/** How many times further the skin around still gives way. */
const GIVE = 3.2
/** Metres each thigh goes past the line, so no light comes through. */
const OVERLAP = 0.0015
/** Weight of the body at which the thighs begin to press, and press fully. */
const FAT_FROM = 0.15
const FAT_FULL = 0.7

export function createLegPress(THREE: Three): LegPress {
  const uniforms = {
    pressHips: { value: new THREE.Vector3(0, 1, 0) },
    pressKnees: { value: new THREE.Vector3() },
    pressReach: { value: 0 },
  }
  return {
    patch(shader) {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = `uniform vec3 pressHips;\nuniform vec3 pressKnees;\nuniform float pressReach;\nvarying float vCrease;\n${shader.vertexShader.replace(
        '#include <skinning_vertex>',
        /* glsl */ `#include <skinning_vertex>
        vCrease = 0.0;
        // Only the thighs: from above the knees (rest height) to the groin.
        float pressed = pressReach * smoothstep(0.42, 0.74, restPoint.y) * (1.0 - smoothstep(0.75, 0.81, restPoint.y));
        if (pressed > 0.0005) {
          float legSide = sign(restPoint.x);
          float down = (pressHips.y - transformed.y) / (pressHips.y - pressKnees.y);
          float middle = mix(pressHips.x, pressKnees.x, down);
          float away = legSide * (transformed.x - middle);
          float give = pressed * ${GIVE.toFixed(2)};
          if (away < give) {
            // Flat on the line at first, then back to the free shape with no edge.
            float t = clamp((away - pressed) / (give - pressed), 0.0, 1.0);
            transformed.x = middle + legSide * (give * t * t * (2.0 - t) - ${OVERLAP.toFixed(4)});
            float near = (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.01, pressed);
            vCrease = near;
            // Without its sideways part the light is the same on both thighs.
            vec3 across = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
            vNormal = normalize(vNormal - across * dot(vNormal, across) * near * 0.85);
          }
        }`,
      )}`
      shader.fragmentShader = `varying float vCrease;\n${shader.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.62, 0.58), smoothstep(0.35, 1.0, vCrease));`,
      )}`
    },
    set(hips, knees, fat) {
      uniforms.pressHips.value.copy(hips)
      uniforms.pressKnees.value.copy(knees)
      uniforms.pressReach.value = REACH * THREE.MathUtils.smoothstep(fat, FAT_FROM, FAT_FULL)
    },
  }
}
