import type { GarmentId } from './clothes'
import { START_OWNED } from './goods'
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
  /** The finished quests the player has already seen on the Finished tab; the others wait there like new letters. */
  seenFinished: readonly string[]
}

/** Every player starts with this. */
export const START_PROGRESS: Progress = { gold: 100, xp: 0, done: [], quests: [], statXp: {}, seenFinished: [] }

/** Experience a level takes: 100 XP lead from level 1 to level 2, and so on. */
export const XP_PER_LEVEL = 100

export const levelOf = (xp: number) => 1 + Math.floor(xp / XP_PER_LEVEL)
/** Experience gathered on the present level, out of XP_PER_LEVEL. */
export const xpInLevel = (xp: number) => xp % XP_PER_LEVEL

/** What the player knows when a quest is checked. */
type QuestState = {
  worn: readonly GarmentId[]
  owned: readonly GarmentId[]
}

/** The quests, in the order of the Quest Log. */
export const QUESTS = [
  {
    id: 'dress',
    /** A first lesson of the game, so a side quest. */
    kind: 'side',
    reward: { gold: 20, xp: 20 },
    /** Everything the player has from the start is on. */
    isMet: ({ worn }: QuestState) => START_OWNED.every((garment) => worn.includes(garment)),
  },
  {
    id: 'buyBoots',
    /** The boots cost what a new player has together with the reward of the first quest, so this one follows it. */
    kind: 'side',
    reward: { gold: 10, xp: 20 },
    isMet: ({ owned }: QuestState) => owned.includes('boots'),
  },
] as const

/** Main quests are the player's own great goals; side quests are everything else. */
export type QuestKind = 'main' | 'side'

export type QuestId = (typeof QUESTS)[number]['id']

/** The areas of life a quest of the player belongs to. */
export const AREAS = ['sport', 'career', 'material', 'mind', 'social', 'spirit'] as const
export type QuestArea = (typeof AREAS)[number]

/** The attributes an area trains, chosen first in the wizard; the player may change them. */
export const AREA_STATS: Record<QuestArea, readonly StatId[]> = {
  sport: ['strength', 'agility'],
  career: ['mastery', 'intelligence'],
  material: ['mastery'],
  mind: ['intelligence'],
  social: ['charisma'],
  spirit: ['wisdom'],
}

/** How often a quest of several steps is done. */
export const FREQUENCIES = ['daily', 'fewWeekly', 'weekly', 'monthly'] as const
export type Frequency = (typeof FREQUENCIES)[number]

/** Days of the week, Monday first, as ISO numbers them. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const
export type Weekday = (typeof WEEKDAYS)[number]

/**
 * When the steps of a quest fall: the days of the week (a few times a week, or the one day of a weekly quest),
 * the day of the month of a monthly one, and the time of day, if the player set one ("HH:MM").
 */
export type QuestSchedule = {
  weekdays: readonly Weekday[]
  monthDay: number | null
  time: string
}

/** The player counts a quest in days, weeks or months, by how often it is done. */
export const UNIT_OF: Record<Frequency, 'days' | 'weeks' | 'months'> = { daily: 'days', fewWeekly: 'weeks', weekly: 'weeks', monthly: 'months' }

/** A first guess at how long, for each frequency: about a month or two of it. */
export const SUGGESTED_COUNT: Record<Frequency, number> = { daily: 30, fewWeekly: 4, weekly: 8, monthly: 6 }

/** How long a quest of several steps may last, in its own unit: at most about a year, or two of months. */
export const MIN_COUNT: Record<Frequency, number> = { daily: 2, fewWeekly: 1, weekly: 2, monthly: 2 }
export const MAX_COUNT: Record<Frequency, number> = { daily: 365, fewWeekly: 52, weekly: 52, monthly: 24 }

/** A quest of several steps has at least two and at most a year of daily ones. */
export const MIN_STEPS = 2
export const MAX_STEPS = 365

/** A few times a week means two days or more; one day is a weekly quest. */
export const MIN_FEW_WEEKDAYS = 2

/** How many steps a quest has in all: one for each day, week or month, or for each chosen day of each week. */
export function stepsOf(frequency: Frequency, count: number, weekdays: readonly Weekday[]) {
  return frequency === 'fewWeekly' ? count * weekdays.length : count
}

/** At most this many attributes a quest raises, so that points are not handed out right and left. */
export const MAX_QUEST_STATS = 2

/**
 * Attributes a quest of the player cannot train: Discipline grows from doing the quests regularly,
 * and Endurance (health) follows Strength and Agility.
 */
export const LOCKED_QUEST_STATS: readonly StatId[] = ['selfDiscipline', 'endurance']

/** Experience an attribute gathers for one more point. */
export const STAT_XP_PER_POINT = 100

/** What the player says about a new quest; the game works out the reward. */
export type QuestDraft = {
  kind: QuestKind
  /** Only a great goal is asked for its area of life. */
  area: QuestArea | null
  name: string
  /** The first step towards the goal, if the player has named one. */
  firstStep: string
  /** How the player will know that the goal is reached, in their own words: "a used car for up to $10,000". */
  criteria: string
  /** The steps to be done again and again on the way, in the player's words, if they have named them. */
  regularSteps: string
  /** Null: done once. */
  frequency: Frequency | null
  steps: number
  /** None for a simple deed: it pays only experience and gold. */
  stats: readonly StatId[]
  /** When its steps fall; null for a quest done once. */
  schedule: QuestSchedule | null
}

/** A quest the player has made. */
export type PlayerQuest = QuestDraft & {
  id: string
  reward: { xp: number; gold: number }
  stepsDone: number
  /** The day it was made and the day its last step was marked, as dayKey writes them. */
  created: string
  lastDone: string | null
  /** Steps done on their day one after another, with no day of the schedule missed between them. */
  streak: number
}

/** A day of the player's own calendar, "YYYY-MM-DD". */
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function dayOf(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Whether a step of the quest falls on this day: a monthly one on its day, or the last of a shorter month. */
export function isQuestDay(quest: Pick<QuestDraft, 'frequency' | 'schedule'>, date: Date) {
  const { frequency, schedule } = quest
  if (!frequency || frequency === 'daily' || !schedule) return true
  if (frequency === 'monthly') {
    if (!schedule.monthDay) return true
    const monthLength = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
    return date.getDate() === Math.min(schedule.monthDay, monthLength)
  }
  const weekday = ((date.getDay() + 6) % 7) + 1
  return !schedule.weekdays.length || schedule.weekdays.includes(weekday as Weekday)
}

/** Whether a day of the schedule went by without its step, after `from` and before `to` (both left out). */
function missedBetween(quest: PlayerQuest, from: string, to: string) {
  const day = dayOf(from)
  for (day.setDate(day.getDate() + 1); dayKey(day) < to; day.setDate(day.getDate() + 1)) {
    if (isQuestDay(quest, day)) return true
  }
  return false
}

/**
 * Discipline grows from regularity alone, never from a quest's choice: a step done on its own day gives it a share
 * of what the step pays, a quarter for the first in a row and growing to the whole from the fourth on; a step done
 * late, or after a missed day of the schedule, starts the row again. A quest done once has no row.
 */
const FULL_STREAK = 4

/** Whether the player has already marked a step of this quest today: one step a day at most. */
export const doneToday = (quest: PlayerQuest, now = new Date()) => quest.lastDone === dayKey(now)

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

/** The finished quests, those of the game and the player's own. */
export const finishedIds = (progress: Progress): string[] => [
  ...progress.done,
  ...progress.quests.filter(isFinished).map((quest) => quest.id),
]

/** How many quests were finished since the Finished tab was last opened. */
export const unseenFinished = (progress: Progress) => finishedIds(progress).filter((id) => !progress.seenFinished.includes(id)).length

/** The player has opened the Finished tab and seen everything on it; returns the same object if nothing was new. */
export const seeFinished = (progress: Progress): Progress =>
  unseenFinished(progress) ? { ...progress, seenFinished: finishedIds(progress) } : progress

/** Earned attribute points, on top of those handed out at the start. */
export const earnedPoints = (progress: Progress, stat: StatId) => Math.floor((progress.statXp[stat] ?? 0) / STAT_XP_PER_POINT)

export function addQuest(progress: Progress, draft: QuestDraft): Progress {
  const steps = draft.frequency ? Math.min(MAX_STEPS, Math.max(MIN_STEPS, Math.round(draft.steps))) : 1
  const quest: PlayerQuest = {
    ...draft,
    name: draft.name.trim(),
    firstStep: draft.firstStep.trim(),
    criteria: draft.criteria.trim(),
    regularSteps: draft.regularSteps.trim(),
    steps,
    stats: draft.stats.filter((stat) => !LOCKED_QUEST_STATS.includes(stat)).slice(0, MAX_QUEST_STATS),
    schedule: draft.frequency ? draft.schedule : null,
    id: `quest-${Date.now().toString(36)}-${progress.quests.length}`,
    reward: questReward(draft.kind, steps),
    stepsDone: 0,
    created: dayKey(new Date()),
    lastDone: null,
    streak: 0,
  }
  return { ...progress, quests: [...progress.quests, quest] }
}

/** Pays one more step of a quest: its share of experience and gold, and the experience goes to its attributes too. */
export function completeStep(progress: Progress, id: string, now = new Date()): Progress {
  const quest = progress.quests.find((one) => one.id === id)
  if (!quest || isFinished(quest) || doneToday(quest, now)) return progress
  const today = dayKey(now)
  const done = quest.stepsDone + 1
  const xp = paidAfter(quest.reward.xp, done, quest.steps) - paidAfter(quest.reward.xp, quest.stepsDone, quest.steps)
  const gold = paidAfter(quest.reward.gold, done, quest.steps) - paidAfter(quest.reward.gold, quest.stepsDone, quest.steps)
  const statXp = { ...progress.statXp }
  for (const stat of quest.stats) statXp[stat] = (statXp[stat] ?? 0) + xp / quest.stats.length
  let streak = 0
  if (quest.frequency && isQuestDay(quest, now)) {
    streak = missedBetween(quest, quest.lastDone ?? quest.created, today) ? 1 : quest.streak + 1
    statXp.selfDiscipline = (statXp.selfDiscipline ?? 0) + (xp * Math.min(streak, FULL_STREAK)) / FULL_STREAK
  }
  return {
    ...progress,
    xp: progress.xp + xp,
    gold: progress.gold + gold,
    statXp,
    quests: progress.quests.map((one) => (one === quest ? { ...one, stepsDone: done, lastDone: today, streak } : one)),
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
