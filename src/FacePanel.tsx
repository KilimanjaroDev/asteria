import { useState } from 'react'
import { FACE_PARTS, type FacePartId, type FaceSliderId, type FaceSliderValues } from './faceShape'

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
      <div className="choice-chips choice-chips--parts" role="radiogroup" aria-label={labels.faceParts}>
        {FACE_PARTS.map(({ id }) => (
          <label key={id} className="choice-chip">
            <input type="radio" name="facePart" value={id} checked={partId === id} onChange={() => setPartId(id)} />
            <span>{labels.face[id]}</span>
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
        <button type="button" className="text-link" onClick={onRandom}>{labels.randomFace}</button>
        <button type="button" className="text-link" onClick={onReset}>{labels.resetFace}</button>
      </div>
    </div>
  )
}
