import { useState } from 'react'
import { pulse } from './cardPulse'
import { FACE_PARTS, type FacePartId, type FaceSliderId, type FaceSliderValues } from './faceShape'
import { ResetButton } from './ResetButton'

type FacePanelProps = {
  values: FaceSliderValues
  labels: Record<'faceParts' | 'randomFace' | 'resetFace', string> & {
    face: Record<FacePartId | FaceSliderId, string>
  }
  language: string
  onChange: (slider: FaceSliderId, value: number) => void
  onRandom: () => void
  onReset: () => void
}

/** Pick a part of the face, then shape it with its sliders. */
export function FacePanel({ values, labels, language, onChange, onRandom, onReset }: FacePanelProps) {
  const [partId, setPartId] = useState<FacePartId>('shape')
  const part = FACE_PARTS.find(({ id }) => id === partId) ?? FACE_PARTS[0]

  return (
    <div className="face-panel look-step">
      <div className="magic-cards face-parts" role="radiogroup" aria-label={labels.faceParts}>
        {FACE_PARTS.map(({ id }) => (
          <label key={id} className="stat-card magic-card">
            <input
              type="radio"
              name="facePart"
              value={id}
              checked={partId === id}
              onChange={(event) => {
                setPartId(id)
                if (event.target.parentElement) pulse(event.target.parentElement)
              }}
            />
            <span className="magic-card__name" lang={language}>{labels.face[id]}</span>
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
        <button type="button" className="magic-reset" onClick={onRandom}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              fillRule="evenodd"
              d="M6 2H18Q22 2 22 6V18Q22 22 18 22H6Q2 22 2 18V6Q2 2 6 2ZM7.500 5.500A2 2 0 1 0 7.500 9.500 2 2 0 1 0 7.500 5.500ZM12 10A2 2 0 1 0 12 14 2 2 0 1 0 12 10ZM16.500 14.500A2 2 0 1 0 16.500 18.500 2 2 0 1 0 16.500 14.500Z"
            />
          </svg>
          <span>{labels.randomFace}</span>
        </button>
        <ResetButton label={labels.resetFace} disabled={Object.values(values).every((value) => value === 0)} onClick={onReset} />
      </div>
    </div>
  )
}
