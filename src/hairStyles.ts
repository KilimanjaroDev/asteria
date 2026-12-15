import type { Gender } from './bodyShape'

/** Hairstyles of the MakeHuman library (CC0), in the order they are offered. */
export const HAIR_STYLE_IDS = {
  woman: ['long01', 'braid01', 'ponytail01', 'bob01', 'bob02', 'afro01', 'short03', 'short02', 'short01', 'short04'],
  man: ['short02', 'short01', 'short04', 'short03', 'afro01', 'bob01', 'bob02', 'long01', 'ponytail01', 'braid01'],
} as const satisfies Record<Gender, readonly string[]>
export type HairStyleId = (typeof HAIR_STYLE_IDS)[Gender][number]

/** The hairstyle that is part of each character's own model. */
const OWN_HAIR: Record<Gender, HairStyleId> = { woman: 'long01', man: 'short02' }

/** The file of a hairstyle fitted to this character; undefined for the model's own hair. */
export function hairUrl(gender: Gender, style: HairStyleId | null) {
  if (!style || style === OWN_HAIR[gender]) return undefined
  return `${import.meta.env.BASE_URL}models/hair/${gender === 'woman' ? 'female' : 'male'}-${style}.glb`
}
