import { useState } from 'react'
import { pulse } from './cardPulse'
import { Coin, PlayerProgress } from './PlayerProgress'
import { QUESTS, type Progress, type QuestId, type QuestKind } from './progress'

type Labels = Record<
  | 'level'
  | 'experience'
  | 'gold'
  | 'questDone'
  | 'reward'
  | 'questsActive'
  | 'questsFinished'
  | 'questsMain'
  | 'questsSide'
  | 'questsKinds'
  | 'questsShown'
  | 'noMainQuests'
  | 'noSideQuests'
  | 'noFinishedQuests',
  string
> &
  Record<`${QuestId}Quest` | `${QuestId}QuestText`, string>

type QuestPanelProps = {
  progress: Progress
  language: string
  labels: Labels
}

type Shelf = 'active' | 'finished'

type Tab<Id extends string> = { id: Id; label: string; modifier: string }

type QuestTabsProps<Id extends string> = {
  name: string
  label: string
  tabs: readonly Tab<Id>[]
  value: Id
  language: string
  small?: boolean
  onSelect: (id: Id) => void
}

/** A row of magic buttons that picks which quests are shown. */
function QuestTabs<Id extends string>({ name, label, tabs, value, language, small, onSelect }: QuestTabsProps<Id>) {
  return (
    <div className={`magic-cards quest-tabs${small ? ' quest-tabs--small' : ''}`} role="radiogroup" aria-label={label}>
      {tabs.map((tab) => (
        <label key={tab.id} className={`stat-card magic-card quest-tab quest-tab--${tab.modifier}`}>
          <input
            type="radio"
            name={name}
            value={tab.id}
            checked={value === tab.id}
            onChange={(event) => {
              onSelect(tab.id)
              if (event.target.parentElement) pulse(event.target.parentElement)
            }}
          />
          <span className="magic-card__name" lang={language}>{tab.label}</span>
        </label>
      ))}
    </div>
  )
}

/**
 * The Quest Log: what waits for the player and what it pays. Active quests, main or side, and the finished ones
 * are on tabs of their own. A quest is done by doing it, not here.
 */
export function QuestPanel({ progress, language, labels }: QuestPanelProps) {
  const [shelf, setShelf] = useState<Shelf>('active')
  const isDone = (id: QuestId) => progress.done.includes(id)
  const activeOf = (of: QuestKind) => QUESTS.filter((quest) => !isDone(quest.id) && (quest.kind as QuestKind) === of)
  // Main quests come first, unless there is none and a side quest waits.
  const [kind, setKind] = useState<QuestKind>(() => (activeOf('main').length || !activeOf('side').length ? 'main' : 'side'))

  const shown =
    shelf === 'finished'
      ? QUESTS.filter((quest) => isDone(quest.id))
      : activeOf(kind)
  const empty = shelf === 'finished' ? labels.noFinishedQuests : kind === 'main' ? labels.noMainQuests : labels.noSideQuests

  return (
    <div className="stats-panel quest-panel">
      <PlayerProgress progress={progress} language={language} labels={labels} />
      <QuestTabs
        name="quest-shelf"
        label={labels.questsShown}
        tabs={[
          { id: 'active', label: labels.questsActive, modifier: 'active' },
          { id: 'finished', label: labels.questsFinished, modifier: 'finished' },
        ]}
        value={shelf}
        language={language}
        onSelect={setShelf}
      />
      {shelf === 'active' && (
        <QuestTabs
          name="quest-kind"
          label={labels.questsKinds}
          tabs={[
            { id: 'main', label: labels.questsMain, modifier: 'main' },
            { id: 'side', label: labels.questsSide, modifier: 'side' },
          ]}
          value={kind}
          language={language}
          small
          onSelect={setKind}
        />
      )}
      {shown.length ? (
        <ul className="quest-list">
          {shown.map((quest) => {
            const done = isDone(quest.id)
            return (
              <li key={quest.id} className={`quest-card${done ? ' quest-card--done' : ''}`}>
                <h3 className="quest-card__name" lang={language}>{labels[`${quest.id}Quest`]}</h3>
                <p className="quest-card__text">{labels[`${quest.id}QuestText`]}</p>
                <p className="quest-card__reward">
                  <span className="visually-hidden">{labels.reward}: </span>
                  <span className="quest-card__gold" aria-label={`+${quest.reward.gold} ${labels.gold}`}>
                    <Coin /> <span aria-hidden="true">+{quest.reward.gold}</span>
                  </span>
                  <span className="quest-card__xp">+{quest.reward.xp} XP</span>
                  {done && <span className="quest-card__seal">{labels.questDone}</span>}
                </p>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="quest-empty">{empty}</p>
      )}
    </div>
  )
}
