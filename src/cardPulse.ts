/** Length of the pulse when a point is added (ms). */
export const PULSE_TIME = 480
/** While the button is held, a new pulse waits for this much of the last one. */
const PULSE_OVERLAP = 240

/**
 * Clears the way for a new animation with this id on the element. False when
 * the last one has only just begun, or the player prefers less motion.
 */
export function canAnimate(element: HTMLElement, id: string) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const running = element.getAnimations({ subtree: true }).filter((animation) => animation.id === id)
  if (running.some((animation) => Number(animation.currentTime ?? 0) < PULSE_OVERLAP)) return false
  for (const animation of running) animation.cancel()
  return true
}

/** The card answers like a magic button: it dips, swells, flashes and sends out a ring. */
export function pulse(card: HTMLElement) {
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
