import type { EyeColorId, HairColorId } from './bodyShape'

/**
 * Face sliders by part of the face. Each runs from -1 to 1 and drives a pair
 * of shape keys in the model: `face_<id>Up` above 0, `face_<id>Down` below.
 */
export const FACE_PARTS = [
  { id: 'shape', sliders: ['width', 'length', 'forehead', 'cheekbones', 'cheeks', 'jaw', 'chinWidth', 'chinHeight', 'chinForward'] },
  { id: 'eyes', sliders: ['eyeSize', 'eyeSpacing', 'eyePosition', 'eyeTilt', 'eyeOpen', 'eyeFold', 'eyelid'] },
  { id: 'brows', sliders: ['browHeight', 'browTilt', 'browDepth'] },
  { id: 'nose', sliders: ['noseWidth', 'noseLength', 'noseDepth', 'noseHump', 'noseBridge', 'noseTip', 'noseTipWidth', 'nostrils'] },
  { id: 'mouth', sliders: ['mouthWidth', 'mouthPosition', 'upperLip', 'lowerLip', 'mouthCorners'] },
  { id: 'ears', sliders: ['earSize', 'earWing'] },
] as const
export type FacePartId = (typeof FACE_PARTS)[number]['id']
export type FaceSliderId = (typeof FACE_PARTS)[number]['sliders'][number]
/** Sliders that have been moved; the others are at 0. */
export type FaceSliderValues = Partial<Record<FaceSliderId, number>>

export const FACE_SLIDERS: readonly FaceSliderId[] = FACE_PARTS.flatMap((part): FaceSliderId[] => [...part.sliders])

/**
 * A type of appearance by ancestry: the starting point that the face sliders
 * then change. The model's own face is an even mix of its three base faces.
 */
type Heritage = {
  /** Shares of the model's base faces. */
  base: { african: number; asian: number; caucasian: number }
  /** Features on top of the mix, in slider units. */
  features: FaceSliderValues
  /** Colours shown until the player picks their own; the skin by its index. */
  skinTone: number
  hair: HairColorId
  eyes: EyeColorId
}

export const HERITAGES = {
  european: {
    base: { african: 0, asian: 0, caucasian: 1 },
    features: {},
    skinTone: 1,
    hair: 'lightBrown',
    eyes: 'blueEyes',
  },
  african: {
    base: { african: 1, asian: 0, caucasian: 0 },
    features: { noseWidth: 0.2 },
    skinTone: 6,
    hair: 'black',
    eyes: 'darkBrownEyes',
  },
  eastAsian: {
    base: { african: 0, asian: 1, caucasian: 0 },
    features: { eyeFold: 0.4, eyeTilt: 0.2 },
    skinTone: 1,
    hair: 'black',
    eyes: 'darkBrownEyes',
  },
  southAsian: {
    base: { african: 0.25, asian: 0.15, caucasian: 0.6 },
    features: { eyeSize: 0.35, noseTipWidth: 0.2, lowerLip: 0.15 },
    skinTone: 4,
    hair: 'black',
    eyes: 'darkBrownEyes',
  },
  middleEastern: {
    base: { african: 0.1, asian: 0, caucasian: 0.9 },
    features: { noseHump: 0.45, noseLength: 0.2, eyeSize: 0.2, browDepth: 0.15 },
    skinTone: 3,
    hair: 'darkBrown',
    eyes: 'brownEyes',
  },
  latin: {
    base: { african: 0.15, asian: 0.4, caucasian: 0.45 },
    features: { cheekbones: 0.2, upperLip: 0.15, lowerLip: 0.15 },
    skinTone: 3,
    hair: 'darkBrown',
    eyes: 'brownEyes',
  },
} satisfies Record<string, Heritage>
export type HeritageId = keyof typeof HERITAGES
export const HERITAGE_IDS = Object.keys(HERITAGES) as HeritageId[]

/** How far the features of a type and the sliders may add up. */
const FEATURE_LIMIT = 1.25
/** The furthest a random face moves a slider; most stay near the middle. */
const RANDOM_LIMIT = 0.85

/** Strength of each face shape key for this type and these slider values. */
export function faceMorphs(heritageId: HeritageId | null, values: FaceSliderValues): Record<string, number> {
  const morphs: Record<string, number> = {}
  const heritage: Heritage | undefined = heritageId ? HERITAGES[heritageId] : undefined
  if (heritage) {
    for (const [name, share] of Object.entries(heritage.base)) morphs[`face_${name}`] = share
  }
  for (const id of FACE_SLIDERS) {
    const sum = (heritage?.features[id] ?? 0) + (values[id] ?? 0)
    const value = Math.min(Math.max(sum, -FEATURE_LIMIT), FEATURE_LIMIT)
    morphs[`face_${id}Up`] = Math.max(value, 0)
    morphs[`face_${id}Down`] = Math.max(-value, 0)
  }
  return morphs
}

/** A believable random face, in the steps of the sliders. */
export function randomFace(): FaceSliderValues {
  const values: FaceSliderValues = {}
  for (const id of FACE_SLIDERS) {
    values[id] = Math.round((Math.random() + Math.random() - 1) * RANDOM_LIMIT * 20) / 20
  }
  return values
}
