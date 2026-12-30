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
  /** A short word at the end of the reward line, such as that today's step is done. */
  status?: string
  /** Set for a card that opens at a touch: whether it is open, and what a touch does. */
  open?: boolean
  onToggle?: () => void
  /** The lesson of a new player points at this card, and the rest of the screen is dark. */
  guided?: boolean
  /** What an open card shows under the reward: the button that marks the quest or its step as done. */
  children?: ReactNode
}

/** A quest on the parchment of the cards, with its reward; a finished one is sealed. */
export function QuestCard({ name, text, language, reward, notes, labels, done, status, open, onToggle, guided, children }: QuestCardProps) {
  return (
    <li className={`quest-card${done ? ' quest-card--done' : ''}${onToggle ? ' quest-card--touch' : ''}${guided ? ' is-guided' : ''}`}>
      {guided && <span className="guide-frame guide-frame--dark" aria-hidden="true" />}
      <h3 className="quest-card__name" lang={language}>
        {onToggle ? (
          <button type="button" className="quest-card__toggle" aria-expanded={open} onClick={onToggle}>{name}</button>
        ) : (
          name
        )}
      </h3>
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
        {status && <span className="quest-card__today">{status}</span>}
        {onToggle && <span className="quest-card__chevron" aria-hidden="true" />}
      </p>
      {open && children}
    </li>
  )
}
