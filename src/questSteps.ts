import type { Frequency, QuestArea, QuestDraft, Weekday } from './progress'
import type { StatId } from './stats'

/** The questions of a new quest, one to a screen. */
export const WIZARD_STEPS = ['kind', 'area', 'name', 'firstStep', 'repeat', 'stats', 'summary'] as const
export type WizardStep = (typeof WIZARD_STEPS)[number]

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

/** The first step under the name of a quest, or nothing if the player has named none. */
export const firstStepText = (quest: Pick<QuestDraft, 'firstStep'>, labels: Record<'firstStepShown', string>) =>
  quest.firstStep.trim() ? `${labels.firstStepShown}: ${quest.firstStep.trim()}` : ''

/** Lines under a quest: when and how far, and what it trains. */
export function questNotes(quest: Pick<QuestDraft, 'area' | 'frequency' | 'schedule' | 'steps' | 'stats'>, labels: NoteLabels, stepsDone?: number) {
  const when = questWhen(quest, labels)
  const often = quest.frequency ? `${when} · ${stepsDone === undefined ? '' : `${stepsDone} / `}${quest.steps}` : when
  return [
    `${labels.questArea}: ${labels[`${quest.area}Area`]}`,
    often,
    `${labels.statsRaised}: ${quest.stats.map((stat) => labels[stat]).join(', ')}`,
  ]
}
