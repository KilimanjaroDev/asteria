import type { Frequency, QuestArea, QuestDraft, Weekday } from './progress'
import type { StatId } from './stats'

/** What the player wants to do: a simple deed done once, something done regularly, or a great goal. */
export const QUEST_TYPES = ['deed', 'habit', 'goal'] as const
export type QuestType = (typeof QUEST_TYPES)[number]

export type WizardStep = 'what' | 'area' | 'firstStep' | 'criteria' | 'regularSteps' | 'repeat' | 'stats' | 'summary'

/** The questions of a new quest, one to a screen: only as many as its type needs. All begin with the type and the name. */
export const WIZARD_STEPS: Record<QuestType, readonly WizardStep[]> = {
  deed: ['what'],
  habit: ['what', 'repeat', 'stats'],
  goal: ['what', 'area', 'firstStep', 'criteria', 'regularSteps', 'repeat', 'stats', 'summary'],
}

/** Short names of the days of the week, Monday first. */
export type WeekdayLabel = `weekday${Weekday}`

/** The names of the areas of life. */
export type AreaLabel = `${QuestArea}Area`

export type NoteLabels = Record<Frequency | StatId | WeekdayLabel | AreaLabel | 'once' | 'statsRaised' | 'questArea' | 'atTime' | 'onMonthDay', string>

/** When the steps of a quest fall, in words: "Every day at 12:00", "Mon, Fri at 18:00", "Every month, on day 20". */
export function questWhen(quest: Pick<QuestDraft, 'frequency' | 'schedule'>, labels: NoteLabels) {
  const { frequency, schedule } = quest
  if (!frequency) return labels.once
  const days = schedule?.weekdays.map((day) => labels[`weekday${day}`]).join(', ') ?? ''
  let when: string = labels[frequency]
  if (frequency === 'fewWeekly' && days) when = days
  else if (frequency === 'weekly' && days) when = `${labels.weekly}, ${days}`
  else if (frequency === 'monthly' && schedule?.monthDay) when = `${labels.monthly}, ${labels.onMonthDay.replace('{n}', String(schedule.monthDay))}`
  return schedule?.time ? `${when} ${labels.atTime} ${schedule.time}` : when
}

/** The goal and the way to it under the name of a quest: when it is reached, its first step and the regular ones. */
export function questPlan(
  quest: Pick<QuestDraft, 'firstStep' | 'criteria' | 'regularSteps'>,
  labels: Record<'firstStepShown' | 'criteriaShown' | 'regularStepsShown', string>,
) {
  const lines: [string, string][] = [
    [labels.criteriaShown, quest.criteria.trim()],
    [labels.firstStepShown, quest.firstStep.trim()],
    [labels.regularStepsShown, quest.regularSteps.trim()],
  ]
  return lines.filter(([, words]) => words).map(([label, words]) => `${label}: ${words}`)
}

/** Lines under a quest: when and how far, and what it trains, as far as the player was asked. */
export function questNotes(quest: Pick<QuestDraft, 'area' | 'frequency' | 'schedule' | 'steps' | 'stats'>, labels: NoteLabels, stepsDone?: number) {
  const when = questWhen(quest, labels)
  const often = quest.frequency ? `${when} · ${stepsDone === undefined ? '' : `${stepsDone} / `}${quest.steps}` : when
  return [
    ...(quest.area ? [`${labels.questArea}: ${labels[`${quest.area}Area`]}`] : []),
    often,
    ...(quest.stats.length ? [`${labels.statsRaised}: ${quest.stats.map((stat) => labels[stat]).join(', ')}`] : []),
  ]
}
