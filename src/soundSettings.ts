import { audioContext } from './shortSounds'

/** What the player hears. Levels run from 0 to 1. */
export type SoundSettings = {
  music: number
  effects: number
  isMusicOn: boolean
  isEffectsOn: boolean
}

const STORED_AS = 'asteria-sound'
const DEFAULTS: SoundSettings = { music: 1, effects: 1, isMusicOn: true, isEffectsOn: true }

export function loadSoundSettings(): SoundSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORED_AS) ?? '{}') as Partial<Record<keyof SoundSettings, unknown>>
    const level = (value: unknown) => (typeof value === 'number' && value >= 0 && value <= 1 ? value : 1)
    return {
      music: level(stored.music),
      effects: level(stored.effects),
      isMusicOn: stored.isMusicOn !== false,
      isEffectsOn: stored.isEffectsOn !== false,
    }
  } catch {
    return DEFAULTS
  }
}

export function saveSoundSettings(settings: SoundSettings) {
  try {
    localStorage.setItem(STORED_AS, JSON.stringify(settings))
  } catch {
    // Without storage they last until the page is closed.
  }
}

/** Half way on the slider should sound half as loud, which takes much less than half the strength. */
export const strengthOf = (level: number, isOn: boolean) => (isOn ? level ** 2 : 0)

const routed = new WeakMap<HTMLAudioElement, GainNode>()

/**
 * Sets how loud an <audio> element plays. An iPhone leaves its volume alone, so there the sound is led through
 * Web Audio, where it can be turned down. Call it from a touch then.
 */
export function setMusicStrength(audio: HTMLAudioElement, strength: number) {
  let gain = routed.get(audio)
  if (!gain) {
    audio.volume = strength
    if (Math.abs(audio.volume - strength) < 0.01) return
    const speaker = audioContext()
    gain = speaker.createGain()
    speaker.createMediaElementSource(audio).connect(gain).connect(speaker.destination)
    routed.set(audio, gain)
  }
  gain.gain.value = strength
  void audioContext().resume()
}
