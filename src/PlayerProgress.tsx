import { XP_PER_LEVEL, levelOf, xpInLevel, type Progress } from './progress'

type Labels = Record<'level' | 'experience' | 'gold', string>

/** A gold coin, struck with a star. */
export function Coin() {
  return (
    <svg className="coin" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10.5" fill="#c9922c" stroke="#6b4512" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="7.6" fill="#f1c45a" stroke="#a8731d" strokeWidth="1" />
      <path d="M12 7.4l1.35 2.9 3.15.35-2.35 2.15.65 3.1L12 14.3l-2.8 1.6.65-3.1L7.5 10.65l3.15-.35Z" fill="#a8731d" />
    </svg>
  )
}

type PlayerProgressProps = {
  progress: Progress
  language: string
  labels: Labels
}

/** The level with its experience on the way to the next one, and the gold. */
export function PlayerProgress({ progress, language, labels }: PlayerProgressProps) {
  const level = levelOf(progress.xp)
  const xp = xpInLevel(progress.xp)
  return (
    <div className="player-progress">
      <p className="player-progress__level">
        <span lang={language}>{labels.level}</span> <strong>{level}</strong>
      </p>
      <div
        className="player-progress__xp"
        role="meter"
        aria-label={labels.experience}
        aria-valuemin={0}
        aria-valuemax={XP_PER_LEVEL}
        aria-valuenow={xp}
        aria-valuetext={`${xp} / ${XP_PER_LEVEL} XP`}
      >
        <span className="player-progress__bar" style={{ width: `${(100 * xp) / XP_PER_LEVEL}%` }} />
        <span className="player-progress__xp-text" aria-hidden="true">{xp} / {XP_PER_LEVEL} XP</span>
      </div>
      <p className="player-progress__gold" aria-label={`${labels.gold}: ${progress.gold}`}>
        <Coin />
        <strong aria-hidden="true">{progress.gold}</strong>
      </p>
    </div>
  )
}
