import stoneUrl from '../sounds/stone.mp3'

/**
 * The sound of stone sliding on stone, for the moving windows of the Inventory. It goes through
 * Web Audio, because on phones an <audio> element often starts too late for a short sound.
 */
const VOLUME = 0.6
/** Seconds in which a sound fades when the next one begins. */
const FADE = 0.06

let bytes: Promise<ArrayBuffer> | undefined
let context: AudioContext | undefined
let sound: Promise<AudioBuffer> | undefined
let playing: { source: AudioBufferSourceNode; volume: GainNode } | undefined

/** Loads the file ahead of time, so that the first sound is not late. */
export function prepareStoneSound() {
  if (bytes) return
  const loading = fetch(stoneUrl).then((response) => {
    if (!response.ok) throw new Error(`${response.status} for the stone sound`)
    return response.arrayBuffer()
  })
  bytes = loading
  // A failed one is tried again next time.
  loading.catch(() => {
    bytes = undefined
  })
}

/** Call it straight from a touch: browsers allow sound only then. */
export async function playStoneSound() {
  try {
    const speaker = (context ??= new AudioContext())
    const awake = speaker.state === 'running' ? undefined : speaker.resume()
    prepareStoneSound()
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
    const volume = new GainNode(speaker, { gain: VOLUME })
    source.connect(volume).connect(speaker.destination)
    source.start()
    const mine = { source, volume }
    playing = mine
    source.onended = () => {
      if (playing === mine) playing = undefined
    }
  } catch (error) {
    sound = undefined
    console.warn('The stone sound could not be played.', error)
  }
}
