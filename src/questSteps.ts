import type { Frequency, QuestDraft } from './progress'
import type { StatId } from './stats'

/** The questions of a new quest, one to a screen. */
export const WIZARD_STEPS = ['kind', 'name', 'repeat', 'stats', 'summary'] as const
export type WizardStep = (typeof WIZARD_STEPS)[number]

/** Lines under a quest: how often and how far, and what it trains. */
export function questNotes(quest: Pick<QuestDraft, 'frequency' | 'steps' | 'stats'>, labels: Record<Frequency | StatId | 'once' | 'statsRaised', string>, stepsDone?: number) {
  const often = quest.frequency
    ? `${labels[quest.frequency]} · ${stepsDone === undefined ? '' : `${stepsDone} / `}${quest.steps}`
    : labels.once
  return [often, `${labels.statsRaised}: ${quest.stats.map((stat) => labels[stat]).join(', ')}`]
}
