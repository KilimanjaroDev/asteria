import { StatEmblem } from './StatEmblem'
import { STATS, STAT_START, type StatId, type StatPoints } from './stats'

type PlayerPanelProps = {
  points: StatPoints
  language: string
  labels: Record<StatId, string>
}

/** The attributes of the player, only to look at: they are handed out before the journey. */
export function PlayerPanel({ points, language, labels }: PlayerPanelProps) {
  return (
    <dl className="stats-panel stat-cards">
      {STATS.map((stat) => (
        <div key={stat} className={`stat-card stat-card--shown stat-card--${stat}`}>
          <dt className="stat-card__name" lang={language}>{labels[stat]}</dt>
          <dd className="stat-card__score">
            <StatEmblem stat={stat} />
            <span className="stat-card__value">{STAT_START + points[stat]}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
