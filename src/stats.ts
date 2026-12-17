/** Base attributes, in the order their cards are shown (row by row). */
export const STATS = [
  'strength',
  'agility',
  'endurance',
  'intelligence',
  'charisma',
  'wisdom',
  'selfDiscipline',
  'mastery',
] as const
export type StatId = (typeof STATS)[number]

/** Points the player has put into each attribute, on top of the start value. */
export type StatPoints = Record<StatId, number>

/** Every attribute starts here. */
export const STAT_START = 5
/** Points the player may hand out; all of them can go into one attribute. */
export const STAT_FREE_POINTS = 32

export const NO_STAT_POINTS: StatPoints = {
  strength: 0,
  agility: 0,
  endurance: 0,
  intelligence: 0,
  charisma: 0,
  wisdom: 0,
  selfDiscipline: 0,
  mastery: 0,
}

export function freeStatPoints(points: StatPoints) {
  return STAT_FREE_POINTS - STATS.reduce((sum, stat) => sum + points[stat], 0)
}

/** Deals out the free points one by one, round and round in the order of the cards. */
export function shareStatPoints(points: StatPoints): StatPoints {
  const shared = { ...points }
  const free = freeStatPoints(points)
  for (let i = 0; i < free; i++) shared[STATS[i % STATS.length]]++
  return shared
}

/** Adds (1) or takes back (-1) one point; returns the same object if it cannot. */
export function changeStat(points: StatPoints, stat: StatId, change: 1 | -1): StatPoints {
  const possible = change > 0 ? freeStatPoints(points) > 0 : points[stat] > 0
  return possible ? { ...points, [stat]: points[stat] + change } : points
}
