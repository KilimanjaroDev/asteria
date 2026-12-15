import { useEffect, useRef } from 'react'
import { ShieldEmblem } from './ShieldEmblem'
import { STATS, STAT_START, freeStatPoints, type StatId, type StatPoints } from './stats'

const SIGNS: Record<StatId, string> = {
  // Flexed arm
  strength:
    'M14.2 9.9C15.5 8.5 17.3 8 19.5 8 22.1 8 23.7 9.3 24.9 11.7 26.4 14.9 28.5 17.3 30.3 19.4 32.4 21.8 32.6 25 31.8 27.3 31.4 28.1 30.1 28.3 29.3 29.2 27.9 30.8 26.6 31.9 24.8 32.4 22.6 32.5 20.5 32.4 19.5 32.1 16.3 31.6 13.6 31.3 10.5 31.3 8.6 31.1 7.5 29.2 7.9 27.1 8.3 25.2 9.3 23.9 9.9 22 10.7 19.9 13.2 19.8 14.4 22 16.8 19.6 19.5 19.6 23.7 22.3L20.5 13.4 19.7 14.9L15 14.9C13.9 14.6 13.5 11.2 14.2 9.9Z',
  // Winged boot
  agility:
    'M9.2 8C7.7 10.4 8.3 12.1 9.4 12.7 11.3 13.6 13.7 14.6 15.3 16.6 13.1 16.3 11 15.3 8.9 14.4 9.2 16.2 10.1 17 11.3 17.4L15.3 19.5C13.1 19.5 11.3 19 9.6 18.4 9.6 20 10.7 20.8 11.9 21.1 14.3 21.7 16.1 23.4 18.9 23.4 19.1 21.2 18.9 18.2 18 16.3 16.7 13.6 12.5 11 9.2 8ZM16.1 9.8C15.2 11 15.4 12.2 16.1 13 19.1 15.2 20.3 17.6 20.4 24.7 17.9 25.1 15.5 23.7 12.7 22.5L10.7 29.9 16.4 31.1 17.6 29.6C20.9 32 23.9 34.4 28.1 34.4 29.9 34.4 31.9 31.7 31.9 29.9 31.7 27.5 26.3 27.2 23.3 22.4 23.9 19.4 26.3 15.8 26.7 13.4 26.6 10.7 23.3 12.1 20.9 12.2 18.8 12.2 17.6 10.9 16.1 9.8Z',
  // Heart
  endurance: 'M20 34C17 30 8 24.5 8 17.3 8 13.3 10.9 10.5 14.3 10.5 16.9 10.5 19 12 20 14.5 21 12 23.1 10.5 25.7 10.5 29.1 10.5 32 13.3 32 17.3 32 24.5 23 30 20 34Z',
  // Sealed scroll
  intelligence:
    'M8.34 9.57L11.38 10.74 10.3 8.49C11.38 8.15 12.61 8.1 13.73 8.29 14.81 10.94 16.28 13.15 18.39 15.6 16.04 16.82 14.71 18.54 14.22 21.57 11.87 20.15 9.42 19.07 6.33 18.78 5.01 16.33 5.26 12.17 8.34 9.57ZM20.45 16.82L22.8 18.68C20.69 19.66 19.22 21.48 18.53 24.32L15.89 22.7C16.18 19.52 17.65 17.46 20.45 16.82ZM14.81 23.92L17.65 26.28C16.52 28.58 14.81 30.05 12.36 30.25L12.61 27.99 9.42 27.21C11.63 26.62 13.34 25.54 14.81 23.92ZM25.1 19.91C27.55 21.48 30.49 22.7 33.82 23.92 35.14 28.09 31.23 33.24 25.25 32.99L20.05 25.98C20.2 22.7 22.16 20.49 25.1 19.91ZM32.45 24.66C30 24.91 28.04 26.62 26.33 28.58L23.78 27.75 25.59 30.05 25.69 31.86C29.76 31.96 33.33 28.09 32.84 24.76ZM27.7 29.56C28.04 27.85 29.51 26.42 31.86 26.52L31.47 27.45C30 27.8 29.02 28.92 28.48 30.3Z',
  // Handshake
  charisma:
    'M9.4 11.1C11.05 11.65 12.15 12.37 14.35 11.93 16.55 10.55 18.75 10.44 20.95 10.99 23.7 11.65 23.98 13.85 24.8 16.33 24.53 17.15 23.7 17.26 23.15 16.88 21.78 15.78 21.5 13.47 19.3 13.47 16.55 13.47 14.35 15.5 11.33 17.98 10.23 18.69 9.4 18.8 8.03 18.97L9.57 20.18C9.4 21.28 8.85 21.99 8.03 21.94L5.55 20.62C4.45 18.25 5.55 13.85 8.3 11.49ZM21.78 9.83C23.15 9.18 24.25 10 25.63 11.1 27.28 12.09 28.65 11.93 30.85 11.1 33.33 13.03 35.25 17.7 34.7 20.62 33.05 21.72 31.4 22.65 30.3 22.76 29.2 22.49 28.1 22.65 27.33 24.08 25.9 22.65 23.43 22.93 23.15 24.85 21.5 24.3 19.74 25.13 19.85 27.05 19.96 28.15 19.19 28.43 19.08 29.8 19.02 31.73 16.83 31.62 16.72 29.8L16.88 28.59C15.45 29.53 14.08 29.25 14.13 28.15L16.99 25.13 16 24.3 12.98 27.33C11.88 27.88 11.05 27.05 11.49 25.95L14.35 22.93 13.42 22.1 10.5 25.02C9.29 25.13 8.85 23.2 9.68 22.1 11.05 19.9 14.9 16.6 17.38 15.39 19.3 14.13 20.4 14.68 21.5 16.6 22.88 18.8 25.35 18.52 26.07 17.15 26.45 15.5 25.63 11.93 23.43 10.66ZM20.95 28.43C20.4 26.78 21.23 25.79 22.88 26.12L23.87 26.78C23.7 24.58 26.18 23.75 27.17 25.68L27.99 25.95C28.1 23.64 29.48 23.48 30.58 24.14 32.23 25.68 31.4 27.88 29.75 27.77L28.82 27.6C28.93 29.25 27.55 29.97 26.18 29.8 25.9 31.18 25.08 31.56 23.87 31.45 23.43 32.83 22.33 32.83 20.95 31.73 19.85 30.35 19.85 29.53 21.17 28.81Z',
  // Burning staff of a sage
  wisdom:
    'M10.91 15.99L20.31 16.56Q21.53 16.7 21.49 17.78L20.78 26.24Q20.87 26.95 21.49 27.18 24.54 28.36 25.95 30.94L28.07 34.23Q28.54 35.17 27.83 36.02 26.8 36.82 25.95 35.88L23.84 32.82Q22.19 30.71 20.31 30.14L18.9 29.86Q18.05 29.53 18.05 28.59L17.96 20.6Q17.96 19.28 16.55 19.28L13.73 19.28Q12.7 19.28 12.65 20.6L12.51 21.78Q12.6 22.95 13.64 22.95 14.2 22.95 14.2 22.01 14.34 20.93 15.38 20.93 16.55 21.07 16.55 22.48L16.55 24.36Q16.55 25.77 15.38 25.77L10.91 25.77Q9.5 25.77 9.5 24.36L9.83 17.08Q9.97 15.99 10.91 15.99ZM21.25 8.38C21.25 10.26 19.84 11.67 18.9 13.08 20.78 12.85 24.07 11.43 25.95 10.5 27.6 9.56 28.54 7.91 28.77 6.5 29.48 8.85 28.77 11.67 26.89 15.43 28.07 15.43 28.77 14.49 28.91 13.08 30.42 14.49 30.42 16.37 29.24 18.25 27.83 20.6 24.54 20.6 22.66 21.54L22.8 19.42 25.95 18.02 22.66 17.31 23.6 14.82C22.19 14.82 21.25 15.34 19.37 15.1L15.14 14.87C15.61 12.14 19.84 11.2 21.25 8.38ZM27.83 20.84L29.24 22.95 27.83 25.07 26.42 22.95ZM24.31 23.42C24.96 23.42 25.53 23.98 25.53 24.69 25.53 25.39 24.96 25.91 24.31 25.91 23.65 25.91 23.08 25.39 23.08 24.69 23.08 23.98 23.65 23.42 24.31 23.42Z',
  // Crested helmet
  selfDiscipline:
    'M12.34 9.62L15.25 11.74 14.88 8.4C18.96 7.39 25.85 6.97 30.09 9.62L27.97 13.49C23.73 12.27 19.49 12.38 16.31 14.13 12.34 16.51 11.81 20.22 11.91 25.89L9.42 27C6.77 22.34 6.51 17.57 8.1 14.13 8.89 12.27 10.48 10.57 12.34 9.62ZM13.82 31.88L13.82 21.28C13.93 17.04 17.37 14.39 22.41 14.39 27.97 14.39 31.68 17.57 31.84 21.81 31.57 24.46 32.21 27.11 32.63 30.29 31.15 30.29 30.09 29.5 29.83 28.17L29.19 22.23 20.39 22.23C21.08 24.99 23.73 26.58 27.07 27.27L28.13 35.17Z',
  // Hammer over an anvil
  mastery:
    'M14.08 8.83L17.9 8 16.04 15.35 12.7 14.52ZM18.98 11.43L32.35 14.52 31.57 17.46 18.39 13.54ZM5.5 20.01L11.97 20.01 11.97 24.91C10.4 24.66 8.44 23.44 6.97 22.7 5.99 21.97 5.5 20.99 5.5 20.01ZM13.73 19.12L34.51 19.12 34.51 20.99 31.47 26.28 26.08 26.28C26.08 28.09 26.82 29.56 28.53 29.56L30.39 29.71 32.11 33.14 26.08 33.14 26.08 31.77 19.71 31.77 19.37 33.14 13.49 33.14 15.45 29.71 16.77 29.56C18.49 29.56 19.32 28.09 19.32 26.28L13.73 26.28Z',
}

/** Holding a button down repeats it: first pause, then the pace (ms). */
const HOLD_DELAY = 350
const HOLD_PACE = 70

/** Length of the pulse when a point is added (ms). */
const PULSE_TIME = 480
/** While the button is held, a new pulse waits for this much of the last one. */
const PULSE_OVERLAP = 240

/**
 * Clears the way for a new animation with this id on the element. False when
 * the last one has only just begun, or the player prefers less motion.
 */
function canAnimate(element: HTMLElement, id: string) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const running = element.getAnimations({ subtree: true }).filter((animation) => animation.id === id)
  if (running.some((animation) => Number(animation.currentTime ?? 0) < PULSE_OVERLAP)) return false
  for (const animation of running) animation.cancel()
  return true
}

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

/** The card answers like a magic button: it dips, swells, flashes and sends out a ring. */
function pulse(card: HTMLElement) {
  if (!canAnimate(card, 'stat-pulse')) return
  const timing = { id: 'stat-pulse', duration: PULSE_TIME, easing: 'ease-out' }
  card.animate(
    [
      { transform: 'scale(1)', zIndex: 1 },
      { transform: 'scale(0.96)', zIndex: 1, offset: 0.14 },
      { transform: 'scale(1.06)', zIndex: 1, offset: 0.42 },
      { transform: 'scale(0.99)', zIndex: 1, offset: 0.74 },
      { transform: 'scale(1)', zIndex: 1 },
    ],
    timing,
  )
  // Light inside the card, spreading from the emblem.
  card.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { ...timing, pseudoElement: '::before' })
  // Ring that leaves the card.
  card.animate(
    [
      { opacity: 0, transform: 'scale(0.98)' },
      { opacity: 1, transform: 'scale(1)', offset: 0.25 },
      { opacity: 0, transform: 'scale(1.09, 1.2)' },
    ],
    { ...timing, pseudoElement: '::after' },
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
  labels: Record<StatId | 'freePoints' | 'resetStats' | 'addPoint' | 'removePoint', string>
  onChange: (stat: StatId, change: 1 | -1) => void
  onReset: () => void
}

export function StatsPanel({ points, language, labels, onChange, onReset }: StatsPanelProps) {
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
        <button type="button" className="text-link stats-summary__reset" onClick={onReset}>
          {labels.resetStats}
        </button>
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
                <ShieldEmblem sign={SIGNS[stat]} />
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
