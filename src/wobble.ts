/** Swings per second of soft flesh, and how fast a slim and a heavy body settle. */
const FREQUENCY = 2.3
const SLIM_DAMPING = 0.5
const HEAVY_DAMPING = 0.17
/** Below this distance and speed a spring is at rest. */
const REST = 0.0015
/** How far a key may swing past its own range, 0 to 1. */
const SWING = 0.22
/** Longest step of the simulation, in seconds. */
const STEP = 1 / 120

type Spring = { value: number; speed: number }

/**
 * Makes the body follow its sliders like something soft: every body shape key
 * hangs on a spring, so the figure overshoots and settles. The heavier it is,
 * the longer it wobbles. Face keys pass straight through.
 */
export function createWobble() {
  const springs = new Map<string, Spring>()
  /** Stretch of the whole figure, around 0. */
  const squash: Spring = { value: 0, speed: 0 }
  let source: Record<string, number> | undefined
  let shown: Record<string, number> = {}
  let moving = false

  function heaviness() {
    return Math.min(Math.max(source?.body_fat ?? 0, 0), 1)
  }

  return {
    /** Gives the figure a push: 1 is a firm poke. */
    push(strength: number) {
      if (!source) return
      const heavy = heaviness()
      squash.speed -= strength * 0.28
      const push = (name: string, speed: number) => {
        const spring = springs.get(name)
        if (spring) spring.speed += speed * strength * heavy
      }
      push('body_sag', 4.5)
      push('body_fat', -0.9)
      moving = true
    },

    /**
     * Moves on by this much time towards the wanted keys. Returns the keys to
     * show; the object is a new one only when the shape has changed.
     */
    follow(wanted: Record<string, number>, deltaSeconds: number, isInstant: boolean) {
      if (isInstant || !source) {
        if (source === wanted && !moving) return shown
        source = wanted
        springs.clear()
        for (const [name, value] of Object.entries(wanted)) {
          if (name.startsWith('body_')) springs.set(name, { value, speed: 0 })
        }
        squash.value = 0
        squash.speed = 0
        moving = false
        shown = wanted
        return shown
      }
      let hasChanged = source !== wanted
      if (hasChanged) {
        source = wanted
        moving = true
      }
      if (!moving) return shown

      const stiffness = (FREQUENCY * Math.PI * 2) ** 2
      const damping = 2 * Math.sqrt(stiffness) * (SLIM_DAMPING + (HEAVY_DAMPING - SLIM_DAMPING) * heaviness())
      moving = false
      const settle = (spring: Spring, target: number) => {
        for (let left = deltaSeconds; left > 0; left -= STEP) {
          const step = Math.min(left, STEP)
          spring.speed += ((target - spring.value) * stiffness - spring.speed * damping) * step
          spring.value += spring.speed * step
        }
        if (Math.abs(target - spring.value) > REST || Math.abs(spring.speed) > REST * 10) {
          moving = true
        } else {
          spring.value = target
          spring.speed = 0
        }
      }
      const next = { ...wanted }
      for (const [name, spring] of springs) {
        settle(spring, wanted[name] ?? 0)
        const within = Math.min(Math.max(spring.value, -SWING), 1 + SWING)
        if (within !== spring.value) {
          spring.value = within
          spring.speed = 0
        }
        next[name] = spring.value
        if (spring.value !== shown[name]) hasChanged = true
      }
      settle(squash, 0)
      // A slim body only stretches as a whole: its shape stays, and working it out again would cost a phone dearly.
      if (hasChanged) shown = next
      return shown
    },

    squash: () => squash.value,
  }
}
