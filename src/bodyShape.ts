import { faceMorphs, type FaceSliderValues, type HeritageId } from './faceShape'

export type Gender = 'woman' | 'man'

/** One body slider. It runs from -1 to 1 and drives a pair of shape keys. */
export type BodySlider = {
  id: 'height' | 'weight' | 'muscle' | 'shoulders' | 'waist' | 'hips' | 'breast'
  /** Shape key used for values above 0, at full strength at 1. */
  up?: string
  /** Shape key used for values below 0, at full strength at -1. */
  down?: string
  /** Strength of the shape key at the end of the slider. */
  upLimit?: number
  downLimit?: number
  genders: readonly Gender[]
}

export const BODY_SLIDERS: readonly BodySlider[] = [
  { id: 'height', genders: ['woman', 'man'] },
  // The upper half goes on past weightUp: see heavyMorphs.
  { id: 'weight', down: 'body_weightDown', genders: ['woman', 'man'] },
  { id: 'muscle', up: 'body_muscleUp', down: 'body_muscleDown', genders: ['woman', 'man'] },
  { id: 'shoulders', up: 'body_shouldersWide', down: 'body_shouldersNarrow', genders: ['woman', 'man'] },
  { id: 'waist', up: 'body_waistWide', down: 'body_waistNarrow', genders: ['woman', 'man'] },
  { id: 'hips', up: 'body_hipsWide', down: 'body_hipsNarrow', genders: ['woman', 'man'] },
  { id: 'breast', up: 'body_breastBig', down: 'body_breastSmall', upLimit: 0.6, genders: ['woman'] },
]

export type BodySliderId = BodySlider['id']
/** `legs` has a slider of its own beside the figure: see legLength.ts. */
export type BodySliderValues = Record<BodySliderId | 'legs', number>

/** The furthest a random body moves a slider. */
const RANDOM_LIMIT = 0.9

/** A random build. Any weight is as likely as another; the rest stays nearer the middle. */
export function randomBody(): BodySliderValues {
  const near = () => Math.round((Math.random() + Math.random() - 1) * RANDOM_LIMIT * 50) / 50
  return {
    height: near(),
    weight: Math.round((Math.random() * 2 - 1) * 50) / 50,
    muscle: near(),
    shoulders: near(),
    waist: near(),
    hips: near(),
    breast: near(),
    legs: near(),
  }
}

export const DEFAULT_BODY_SLIDERS: BodySliderValues = {
  height: 0,
  weight: 0,
  muscle: 0,
  shoulders: 0,
  waist: 0,
  hips: 0,
  breast: 0,
  legs: 0,
}

/** Model scale at the ends of the height slider. */
const HEIGHT_RANGE = 0.07

/** Skin tones from light to dark. The third one is the default. */
export const SKIN_TONES = ['#f5d7c3', '#ebc2a3', '#e2b08c', '#c9906a', '#a8714e', '#87553a', '#663e2a', '#46291c'] as const
export const DEFAULT_SKIN_TONE = SKIN_TONES[2]

/**
 * Hair colours. `color` is the average colour the hair takes on, keeping the
 * strand detail of the texture; null keeps the model's own blonde texture.
 * `swatch` is what the colour button shows.
 */
export const HAIR_COLORS = [
  { id: 'blonde', color: null, swatch: '#d9b97c' },
  { id: 'platinum', color: '#e4d8c2', swatch: '#ece2cf' },
  { id: 'lightBrown', color: '#9a774f', swatch: '#9a774f' },
  { id: 'chestnut', color: '#5e3b25', swatch: '#5e3b25' },
  { id: 'darkBrown', color: '#38271c', swatch: '#38271c' },
  { id: 'black', color: '#1b1716', swatch: '#1b1716' },
  { id: 'red', color: '#a4502a', swatch: '#a4502a' },
  { id: 'auburn', color: '#6f2c1d', swatch: '#6f2c1d' },
] as const
export type HairColorId = (typeof HAIR_COLORS)[number]['id']

/** Iris colours, same idea as the hair: null keeps the model's own blue iris. */
export const EYE_COLORS = [
  { id: 'blueEyes', color: null, swatch: '#6f8fae' },
  { id: 'greyEyes', color: '#8b959c', swatch: '#8b959c' },
  { id: 'greenEyes', color: '#5f7d4c', swatch: '#5f7d4c' },
  { id: 'hazelEyes', color: '#7f6a3c', swatch: '#7f6a3c' },
  { id: 'amberEyes', color: '#8c6430', swatch: '#8c6430' },
  { id: 'brownEyes', color: '#5c3a22', swatch: '#5c3a22' },
  { id: 'darkBrownEyes', color: '#2f1f16', swatch: '#2f1f16' },
] as const
export type EyeColorId = (typeof EYE_COLORS)[number]['id']

/**
 * Upper half of the weight slider, in three overlapping stages: plump, then
 * fat (belly, chest, limbs, double chin), then the fat begins to hang. The
 * far end is a person of about 125-150 kg.
 */
function heavyMorphs(weight: number) {
  const stage = (from: number, to: number) => Math.min(Math.max((weight - from) / (to - from), 0), 1)
  return { body_weightUp: stage(0, 0.4), body_fat: stage(0.25, 1), body_sag: stage(0.5, 1) }
}

/**
 * How clearly the lines between the muscles show, 0 to 1. An ordinary body has a trace of them, or it looks like
 * a doll; fat covers them, and a thin body shows a little more.
 */
export function muscleRelief(morphs: Record<string, number>) {
  const of = (name: string) => morphs[`body_${name}`] ?? 0
  const strength = 0.22 + 0.78 * of('muscleUp') - 0.2 * of('muscleDown')
  const lean = 1 + 0.15 * of('weightDown') - 0.6 * of('weightUp') - 1.5 * of('fat')
  return Math.min(Math.max(strength, 0) * Math.max(lean, 0), 1)
}

/** What the 3D view needs to draw a body. */
export type BodyAppearance = {
  skinColor: string
  /** Average hair colour, or null for the model's own hair texture. */
  hairColor: string | null
  /** Average eyebrow colour, or null for the model's own eyebrow texture. */
  browColor: string | null
  /** Average iris colour, or null for the model's own eye texture. */
  eyeColor: string | null
  /** Uniform model scale, 1 is the default height. */
  scale: number
  /** Length of the legs at the same height, -1 to 1: see legLength.ts. */
  legs: number
  /** How far the arms make room for a wide body, 0 to 1. */
  armSpread: number
  /** Shape key name to strength (0 to 1). */
  morphs: Record<string, number>
}

export function bodyAppearance(
  skinColor: string,
  hairColorId: HairColorId,
  /** Null: the eyebrows follow the hair. */
  browColorId: HairColorId | null,
  eyeColorId: EyeColorId,
  values: BodySliderValues,
  heritageId: HeritageId | null,
  face: FaceSliderValues,
): BodyAppearance {
  const morphs = faceMorphs(heritageId, face)
  for (const slider of BODY_SLIDERS) {
    const value = values[slider.id]
    if (slider.up) morphs[slider.up] = Math.max(value, 0) * (slider.upLimit ?? 1)
    if (slider.down) morphs[slider.down] = Math.max(-value, 0) * (slider.downLimit ?? 1)
  }
  const heavy = heavyMorphs(values.weight)
  Object.assign(morphs, heavy)
  // Fat and muscle both swell the limbs; together at full strength they would be too much.
  morphs.body_muscleUp *= 1 - 0.6 * heavy.body_fat
  const hairColor = HAIR_COLORS.find((hair) => hair.id === hairColorId)?.color ?? null
  const brows = HAIR_COLORS.find((hair) => hair.id === browColorId)
  const browColor = brows ? (brows.color ?? brows.swatch) : hairColor
  const eyeColor = EYE_COLORS.find((eyes) => eyes.id === eyeColorId)?.color ?? null
  return { skinColor, hairColor, browColor, eyeColor, scale: 1 + values.height * HEIGHT_RANGE, legs: values.legs, armSpread: heavy.body_fat, morphs }
}
