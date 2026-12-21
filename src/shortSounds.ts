import pickUrl from '../sounds/pick.mp3'
import stoneUrl from '../sounds/stone.mp3'

/** Seconds in which a sound fades when the same one begins again. */
const FADE = 0.06

/** All sounds share one, made at the first touch. */
let context: AudioContext | undefined
export const audioContext = () => (context ??= new AudioContext())

/** How loud the player wants the effects, 0 to 1. */
let strength = 1
export function setEffectsStrength(wanted: number) {
  strength = wanted
}

/** A short sound. It goes through Web Audio, because on phones an <audio> element often starts too late for one. */
function createSound(url: string, loudness: number) {
  let bytes: Promise<ArrayBuffer> | undefined
  let sound: Promise<AudioBuffer> | undefined
  let playing: { source: AudioBufferSourceNode; volume: GainNode } | undefined

  /** Loads the file ahead of time, so that the first sound is not late. */
  function prepare() {
    if (bytes) return
    const loading = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${response.status} for ${url}`)
      return response.arrayBuffer()
    })
    bytes = loading
    // A failed one is tried again next time.
    loading.catch(() => {
      bytes = undefined
    })
  }

  /** Call it straight from a touch: browsers allow sound only then. */
  async function play() {
    if (strength === 0) return
    try {
      const speaker = audioContext()
      const awake = speaker.state === 'running' ? undefined : speaker.resume()
      prepare()
      sound ??= bytes?.then((data) => speaker.decodeAudioData(data.slice(0)))
      const buffer = await sound
      await awake
      if (!buffer) return
      const now = speaker.currentTime
      if (playing) {
        playing.volume.gain.setTargetAtTime(0, now, FADE / 3)
        playing.source.stop(now + FADE)
      }
      const source = new AudioBufferSourceNode(speaker, { buffer })
      const volume = new GainNode(speaker, { gain: loudness * strength })
      source.connect(volume).connect(speaker.destination)
      source.start()
      const mine = { source, volume }
      playing = mine
      source.onended = () => {
        if (playing === mine) playing = undefined
      }
    } catch (error) {
      sound = undefined
      console.warn('A sound could not be played.', error)
    }
  }

  return { prepare, play }
}

/** Stone sliding on stone, for the moving windows of the Inventory. */
export const stoneSound = createSound(stoneUrl, 0.6)
/** A thing of the Inventory is taken: put on or taken off. */
export const pickSound = createSound(pickUrl, 0.6)
