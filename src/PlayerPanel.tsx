import { PlayerProgress } from './PlayerProgress'
import { earnedPoints, type Progress } from './progress'
import { StatEmblem } from './StatEmblem'
import { STATS, STAT_START, type StatId, type StatPoints } from './stats'

type PlayerPanelProps = {
  points: StatPoints
  progress: Progress
  language: string
  labels: Record<StatId | 'level' | 'experience' | 'gold', string>
}

/** The level, gold and attributes of the player, only to look at: handed out before the journey, then raised by quests. */
export function PlayerPanel({ points, progress, language, labels }: PlayerPanelProps) {
  return (
    <div className="stats-panel">
      <PlayerProgress progress={progress} language={language} labels={labels} />
      <dl className="stat-cards">
        {STATS.map((stat) => (
          <div key={stat} className={`stat-card stat-card--shown stat-card--${stat}`}>
            <dt className="stat-card__name" lang={language}>{labels[stat]}</dt>
            <dd className="stat-card__score">
              <StatEmblem stat={stat} />
              <span className="stat-card__value">{STAT_START + points[stat] + earnedPoints(progress, stat)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
