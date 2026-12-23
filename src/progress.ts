import type { GarmentId } from './clothes'

/** What the player has earned: gold to spend and experience that raises the level. */
export type Progress = {
  gold: number
  xp: number
  /** The quests that are done; each pays its reward once. */
  done: readonly QuestId[]
}

/** Every player starts with this. */
export const START_PROGRESS: Progress = { gold: 100, xp: 0, done: [] }

/** Experience a level takes: 100 XP lead from level 1 to level 2, and so on. */
export const XP_PER_LEVEL = 100

export const levelOf = (xp: number) => 1 + Math.floor(xp / XP_PER_LEVEL)
/** Experience gathered on the present level, out of XP_PER_LEVEL. */
export const xpInLevel = (xp: number) => xp % XP_PER_LEVEL

/** What the player knows when a quest is checked. */
type QuestState = {
  worn: readonly GarmentId[]
  garments: readonly GarmentId[]
}

/** The quests, in the order of the Quest Log. */
export const QUESTS = [
  {
    id: 'dress',
    /** A first lesson of the game, so a side quest. */
    kind: 'side',
    reward: { gold: 20, xp: 20 },
    /** Every garment of the player is on. */
    isMet: ({ worn, garments }: QuestState) => garments.every((garment) => worn.includes(garment)),
  },
] as const

/** Main quests are the player's own great goals; side quests are everything else. */
export type QuestKind = 'main' | 'side'

export type QuestId = (typeof QUESTS)[number]['id']

/** Pays the quests that are met now and were not done before; returns the same object if none is. */
export function completeQuests(progress: Progress, state: QuestState): Progress {
  const met = QUESTS.filter((quest) => !progress.done.includes(quest.id) && quest.isMet(state))
  if (!met.length) return progress
  return met.reduce(
    (now, quest) => ({ gold: now.gold + quest.reward.gold, xp: now.xp + quest.reward.xp, done: [...now.done, quest.id] }),
    progress,
  )
}
