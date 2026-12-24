import type { ReactNode } from 'react'
import { Coin } from './PlayerProgress'

type QuestCardProps = {
  name: string
  /** What the quest is, one paragraph to a line. */
  text?: string | readonly string[]
  language: string
  reward: { xp: number; gold: number }
  /** How often and how far, or which attributes it trains: short lines under the text. */
  notes?: readonly string[]
  labels: Record<'reward' | 'gold' | 'questDone', string>
  done?: boolean
  /** A button of the card, such as the one that marks a step as done. */
  children?: ReactNode
}

/** A quest on the parchment of the cards, with its reward; a finished one is sealed. */
export function QuestCard({ name, text, language, reward, notes, labels, done, children }: QuestCardProps) {
  return (
    <li className={`quest-card${done ? ' quest-card--done' : ''}`}>
      <h3 className="quest-card__name" lang={language}>{name}</h3>
      {[text ?? []].flat().map((line) => (
        <p key={line} className="quest-card__text">{line}</p>
      ))}
      {notes?.map((note) => (
        <p key={note} className="quest-card__note">{note}</p>
      ))}
      <p className="quest-card__reward">
        <span className="visually-hidden">{labels.reward}: </span>
        <span className="quest-card__gold" aria-label={`+${reward.gold} ${labels.gold}`}>
          <Coin /> <span aria-hidden="true">+{reward.gold}</span>
        </span>
        <span className="quest-card__xp">+{reward.xp} XP</span>
        {done && <span className="quest-card__seal">{labels.questDone}</span>}
        {children}
      </p>
    </li>
  )
}
