import { useState } from 'react'
import browsImage from '../img/face/brows.webp'
import earsImage from '../img/face/ears.webp'
import eyesImage from '../img/face/eyes.webp'
import mouthImage from '../img/face/mouth.webp'
import noseImage from '../img/face/nose.webp'
import shapeImage from '../img/face/shape.webp'
import { pulse } from './cardPulse'
import { FACE_PARTS, type FacePartId, type FaceSliderId, type FaceSliderValues } from './faceShape'
import { RandomButton } from './RandomButton'
import { ResetButton } from './ResetButton'

const PART_IMAGES: Record<FacePartId, string> = {
  shape: shapeImage,
  eyes: eyesImage,
  brows: browsImage,
  nose: noseImage,
  mouth: mouthImage,
  ears: earsImage,
}

type FacePanelProps = {
  values: FaceSliderValues
  labels: Record<'faceParts' | 'randomFace' | 'resetFace', string> & {
    face: Record<FacePartId | FaceSliderId, string>
  }
  onChange: (slider: FaceSliderId, value: number) => void
  onRandom: () => void
  onReset: () => void
}

/** Pick a part of the face, then shape it with its sliders. */
export function FacePanel({ values, labels, onChange, onRandom, onReset }: FacePanelProps) {
  const [partId, setPartId] = useState<FacePartId>('shape')
  const part = FACE_PARTS.find(({ id }) => id === partId) ?? FACE_PARTS[0]

  return (
    <div className="face-panel look-step">
      <div className="magic-cards face-parts" role="radiogroup" aria-label={labels.faceParts}>
        {FACE_PARTS.map(({ id }) => (
          <label key={id} className="stat-card magic-card" title={labels.face[id]}>
            <input
              type="radio"
              name="facePart"
              value={id}
              checked={partId === id}
              aria-label={labels.face[id]}
              onChange={(event) => {
                setPartId(id)
                if (event.target.parentElement) pulse(event.target.parentElement)
              }}
            />
            <img className="face-part__image" src={PART_IMAGES[id]} alt="" draggable={false} />
          </label>
        ))}
      </div>
      <div className="body-sliders face-sliders" role="group" aria-label={labels.face[part.id]}>
        {part.sliders.map((id) => (
          <label key={id} className="body-slider">
            <span className="body-slider__label">{labels.face[id]}</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={values[id] ?? 0}
              onChange={(event) => onChange(id, Number(event.target.value))}
            />
          </label>
        ))}
      </div>
      <div className="face-panel__actions">
        <RandomButton label={labels.randomFace} onClick={onRandom} />
        <ResetButton label={labels.resetFace} disabled={Object.values(values).every((value) => value === 0)} onClick={onReset} />
      </div>
    </div>
  )
}
