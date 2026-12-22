import { Coin, PlayerProgress } from './PlayerProgress'
import { QUESTS, type Progress, type QuestId } from './progress'

type Labels = Record<'level' | 'experience' | 'gold' | 'questDone' | 'reward', string> &
  Record<`${QuestId}Quest` | `${QuestId}QuestText`, string>

type QuestPanelProps = {
  progress: Progress
  language: string
  labels: Labels
}

/** The Quest Log: what waits for the player and what it pays. A quest is done by doing it, not here. */
export function QuestPanel({ progress, language, labels }: QuestPanelProps) {
  return (
    <div className="stats-panel quest-panel">
      <PlayerProgress progress={progress} language={language} labels={labels} />
      <ul className="quest-list">
        {QUESTS.map((quest) => {
          const isDone = progress.done.includes(quest.id)
          return (
            <li key={quest.id} className={`quest-card${isDone ? ' quest-card--done' : ''}`}>
              <h3 className="quest-card__name" lang={language}>{labels[`${quest.id}Quest`]}</h3>
              <p className="quest-card__text">{labels[`${quest.id}QuestText`]}</p>
              <p className="quest-card__reward">
                <span className="visually-hidden">{labels.reward}: </span>
                <span className="quest-card__gold" aria-label={`+${quest.reward.gold} ${labels.gold}`}>
                  <Coin /> <span aria-hidden="true">+{quest.reward.gold}</span>
                </span>
                <span className="quest-card__xp">+{quest.reward.xp} XP</span>
                {isDone && <span className="quest-card__seal">{labels.questDone}</span>}
              </p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
