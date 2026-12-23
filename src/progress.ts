import type { GarmentId } from './clothes'
import type { StatId } from './stats'

/** What the player has earned: gold to spend and experience that raises the level. */
export type Progress = {
  gold: number
  xp: number
  /** The quests that are done; each pays its reward once. */
  done: readonly QuestId[]
  /** The quests the player has made, active and finished. */
  quests: readonly PlayerQuest[]
  /** Experience gathered by each attribute; every STAT_XP_PER_POINT of it is one more point. */
  statXp: Partial<Record<StatId, number>>
}

/** Every player starts with this. */
export const START_PROGRESS: Progress = { gold: 100, xp: 0, done: [], quests: [], statXp: {} }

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

/** How often a quest of several steps is done. */
export const FREQUENCIES = ['daily', 'fewWeekly', 'weekly', 'monthly'] as const
export type Frequency = (typeof FREQUENCIES)[number]

/** A first guess at how many times in all, for each frequency: about a month or two of it. */
export const SUGGESTED_STEPS: Record<Frequency, number> = { daily: 30, fewWeekly: 12, weekly: 8, monthly: 6 }

/** A quest of several steps has at least two and at most a year of daily ones. */
export const MIN_STEPS = 2
export const MAX_STEPS = 365

/** At most this many attributes a quest raises, so that points are not handed out right and left. */
export const MAX_QUEST_STATS = 2

/** Experience an attribute gathers for one more point. */
export const STAT_XP_PER_POINT = 100

/** What the player says about a new quest; the game works out the reward. */
export type QuestDraft = {
  kind: QuestKind
  name: string
  text: string
  /** Null: done once. */
  frequency: Frequency | null
  steps: number
  stats: readonly StatId[]
}

/** A quest the player has made. */
export type PlayerQuest = QuestDraft & {
  id: string
  reward: { xp: number; gold: number }
  stepsDone: number
}

/** Experience and gold for the whole quest: more steps pay more, but less than in proportion, and a main quest thrice. */
export function questReward(kind: QuestKind, steps: number) {
  const xp = Math.round(10 * Math.sqrt(steps) * (kind === 'main' ? 3 : 1))
  return { xp, gold: Math.round(xp / 2) }
}

/** Share of the reward paid step by step; the rest comes when the quest is finished. */
const STEP_SHARE = 0.8

/** What the first `done` steps have paid of `total` in all. */
function paidAfter(total: number, done: number, steps: number) {
  return done >= steps ? total : Math.round((STEP_SHARE * total * done) / steps)
}

export const isFinished = (quest: PlayerQuest) => quest.stepsDone >= quest.steps

/** Earned attribute points, on top of those handed out at the start. */
export const earnedPoints = (progress: Progress, stat: StatId) => Math.floor((progress.statXp[stat] ?? 0) / STAT_XP_PER_POINT)

export function addQuest(progress: Progress, draft: QuestDraft): Progress {
  const steps = draft.frequency ? Math.min(MAX_STEPS, Math.max(MIN_STEPS, Math.round(draft.steps))) : 1
  const quest: PlayerQuest = {
    ...draft,
    name: draft.name.trim(),
    text: draft.text.trim(),
    steps,
    stats: draft.stats.slice(0, MAX_QUEST_STATS),
    id: `quest-${Date.now().toString(36)}-${progress.quests.length}`,
    reward: questReward(draft.kind, steps),
    stepsDone: 0,
  }
  return { ...progress, quests: [...progress.quests, quest] }
}

/** Pays one more step of a quest: its share of experience and gold, and the experience goes to its attributes too. */
export function completeStep(progress: Progress, id: string): Progress {
  const quest = progress.quests.find((one) => one.id === id)
  if (!quest || isFinished(quest)) return progress
  const done = quest.stepsDone + 1
  const xp = paidAfter(quest.reward.xp, done, quest.steps) - paidAfter(quest.reward.xp, quest.stepsDone, quest.steps)
  const gold = paidAfter(quest.reward.gold, done, quest.steps) - paidAfter(quest.reward.gold, quest.stepsDone, quest.steps)
  const statXp = { ...progress.statXp }
  for (const stat of quest.stats) statXp[stat] = (statXp[stat] ?? 0) + xp / quest.stats.length
  return {
    ...progress,
    xp: progress.xp + xp,
    gold: progress.gold + gold,
    statXp,
    quests: progress.quests.map((one) => (one === quest ? { ...one, stepsDone: done } : one)),
  }
}

/** Pays the quests that are met now and were not done before; returns the same object if none is. */
export function completeQuests(progress: Progress, state: QuestState): Progress {
  const met = QUESTS.filter((quest) => !progress.done.includes(quest.id) && quest.isMet(state))
  if (!met.length) return progress
  return met.reduce(
    (now, quest) => ({ ...now, gold: now.gold + quest.reward.gold, xp: now.xp + quest.reward.xp, done: [...now.done, quest.id] }),
    progress,
  )
}
