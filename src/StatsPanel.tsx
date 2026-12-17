import { useEffect, useRef } from 'react'
import { PULSE_TIME, canAnimate, pulse } from './cardPulse'
import { ResetButton } from './ResetButton'
import { ShareButton } from './ShareButton'
import { StatEmblem } from './StatEmblem'
import { STATS, STAT_START, freeStatPoints, type StatId, type StatPoints } from './stats'

/** Holding a button down repeats it: first pause, then the pace (ms). */
const HOLD_DELAY = 350
const HOLD_PACE = 70

/** A little magic jump: crouch, leap with a flash of light, land. */
function hop(element: HTMLElement, height: number, size: number) {
  if (!canAnimate(element, 'stat-hop')) return
  element.animate(
    [
      { transform: 'none', filter: 'none' },
      { transform: 'scale(1.12, 0.8)', filter: 'none', offset: 0.14 },
      {
        transform: `translateY(${-height}px) scale(${size})`,
        filter: 'brightness(1.35) drop-shadow(0 0 6px #ffdf94)',
        offset: 0.44,
      },
      { transform: 'scale(1.1, 0.9)', filter: 'none', offset: 0.76 },
      { transform: 'none', filter: 'none' },
    ],
    { id: 'stat-hop', duration: PULSE_TIME, easing: 'ease-out' },
  )
}

type StepButtonProps = {
  label: string
  symbol: string
  disabled: boolean
  onStep: () => void
}

/** One press is one step; holding it down keeps stepping. */
function StepButton({ label, symbol, disabled, onStep }: StepButtonProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const heldRef = useRef(false)

  function stop() {
    clearTimeout(timerRef.current)
    timerRef.current = undefined
    // The button may be disabled by now and get no events, so listen wider.
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }

  function start() {
    heldRef.current = false
    const repeat = () => {
      heldRef.current = true
      onStep()
      timerRef.current = setTimeout(repeat, HOLD_PACE)
    }
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(repeat, HOLD_DELAY)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  useEffect(() => () => clearTimeout(timerRef.current), [])

  return (
    <button
      type="button"
      className="stat-step"
      aria-label={label}
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.button === 0) start()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        // The click that ends a hold is not one more step.
        if (!heldRef.current) onStep()
        heldRef.current = false
      }}
    >
      <span className="stat-step__symbol" aria-hidden="true">{symbol}</span>
    </button>
  )
}

type StatsPanelProps = {
  points: StatPoints
  language: string
  labels: Record<StatId | 'freePoints' | 'shareStats' | 'resetStats' | 'addPoint' | 'removePoint', string>
  onChange: (stat: StatId, change: 1 | -1) => void
  onShare: () => void
  onReset: () => void
}

export function StatsPanel({ points, language, labels, onChange, onShare, onReset }: StatsPanelProps) {
  const free = freeStatPoints(points)
  const cardsRef = useRef<Partial<Record<StatId, HTMLDivElement | null>>>({})
  const freeRef = useRef<HTMLElement>(null)
  const lastPointsRef = useRef(points)

  useEffect(() => {
    const last = lastPointsRef.current
    lastPointsRef.current = points
    const changed = STATS.filter((stat) => points[stat] !== last[stat])
    for (const stat of changed) {
      const card = cardsRef.current[stat]
      if (card && points[stat] > last[stat]) pulse(card)
    }
    if (changed.length > 0 && freeRef.current) hop(freeRef.current, 7, 1.45)
    // One stat changed by one point: its − or + was pressed. A reset changes more.
    if (changed.length === 1 && Math.abs(points[changed[0]] - last[changed[0]]) === 1) {
      const [stat] = changed
      const symbols = cardsRef.current[stat]?.querySelectorAll<HTMLElement>('.stat-step__symbol')
      const symbol = symbols?.[points[stat] > last[stat] ? 1 : 0]
      if (symbol) hop(symbol, 4, 1.3)
    }
  }, [points])

  return (
    <div className="stats-panel">
      <div className="stats-summary">
        <p className="stats-summary__free" role="status">
          {labels.freePoints} <strong ref={freeRef} className={free > 0 ? 'is-glowing' : undefined}>{free}</strong>
        </p>
        <div className="stats-summary__buttons">
          <ShareButton label={labels.shareStats} disabled={free === 0} onClick={onShare} />
          <ResetButton label={labels.resetStats} disabled={Object.values(points).every((added) => added === 0)} onClick={onReset} />
        </div>
      </div>
      <div className="stat-cards">
        {STATS.map((stat) => {
          const added = points[stat]
          return (
            <div
              key={stat}
              ref={(card) => {
                cardsRef.current[stat] = card
              }}
              className={`stat-card stat-card--${stat}${added > 0 ? ' is-raised' : ''}`}
              role="group"
              aria-label={labels[stat]}
            >
              <span className="stat-card__name" lang={language}>{labels[stat]}</span>
              <StepButton
                label={`${labels[stat]}: ${labels.removePoint}`}
                symbol="−"
                disabled={added === 0}
                onStep={() => onChange(stat, -1)}
              />
              <span className="stat-card__score">
                <StatEmblem stat={stat} />
                <span className="stat-card__value">{STAT_START + added}</span>
              </span>
              <StepButton
                label={`${labels[stat]}: ${labels.addPoint}`}
                symbol="+"
                disabled={free === 0}
                onStep={() => onChange(stat, 1)}
              />
              {/* A new key replays the pop each time the number changes. */}
              {added > 0 && <span key={added} className="stat-card__added">+{added}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
