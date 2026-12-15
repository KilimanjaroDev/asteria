import type { ReactNode } from 'react'
import type { BodySlider, BodySliderId, BodySliderValues } from './bodyShape'

/** A torso with a double arrow across the part that the slider changes. */
function torsoIcon(y: number, halfWidth: number): ReactNode {
  return (
    <>
      <path className="body-icon__figure" d="M8 3.5c-2 .6-3 1.6-2.9 3.4.2 2.400 2 4 1.800 6.100-.2 2.200-1.700 3.700-1.700 7.500h13.600c0-3.800-1.500-5.300-1.700-7.500-.2-2.100 1.600-3.700 1.800-6.100.1-1.800-.9-2.800-2.900-3.400" />
      <path d={`M${12 - halfWidth} ${y}h${halfWidth * 2}M${14.2 - halfWidth} ${y - 2.2}l-2.200 2.200 2.200 2.200M${9.8 + halfWidth} ${y - 2.2}l2.200 2.200-2.200 2.200`} />
    </>
  )
}

const ICONS: Record<BodySliderId, ReactNode> = {
  height: <path d="M7 3h10M7 21h10M12 5.500v13M9 8.500l3-3 3 3M9 15.500l3 3 3-3" />,
  weight: <path d="M8.800 9.200a3.700 3.700 0 1 1 6.400 0M6.500 9.200h11l2.500 11.300H4ZM9 15h6" />,
  muscle: <path d="M3 8v8M6 5.500v13M18 5.500v13M21 8v8M6 12h12" />,
  shoulders: torsoIcon(6.5, 10),
  breast: torsoIcon(9, 8.5),
  waist: torsoIcon(13, 8.5),
  hips: torsoIcon(18.5, 10),
}

type BodyPanelProps = {
  sliders: readonly BodySlider[]
  /** The slider that is out on the panel. */
  current: BodySliderId
  values: BodySliderValues
  language: string
  labels: Record<BodySliderId | 'bodyBuild' | 'resetBody' | 'randomBody', string>
  onSelect: (slider: BodySliderId) => void
  onChange: (slider: BodySliderId, value: number) => void
  onRandom: () => void
  onReset: () => void
}

/**
 * Body controls that lie over the full-screen figure: a row of parts and one
 * slider for the chosen part, so the figure stays in view.
 */
export function BodyPanel({ sliders, current, values, language, labels, onSelect, onChange, onRandom, onReset }: BodyPanelProps) {
  return (
    <div className="body-panel">
      <div className="body-panel__title">
        <button type="button" className="text-link" onClick={onReset}>{labels.resetBody}</button>
        <span key={current} className="body-panel__name" lang={language}>{labels[current]}</span>
        <button type="button" className="text-link" onClick={onRandom}>{labels.randomBody}</button>
      </div>
      <input
        className="body-panel__slider"
        type="range"
        min={-1}
        max={1}
        step={0.02}
        value={values[current]}
        aria-label={labels[current]}
        onChange={(event) => onChange(current, Number(event.target.value))}
      />
      <div className="body-parts" role="radiogroup" aria-label={labels.bodyBuild}>
        {sliders.map(({ id }) => (
          <label key={id} className={`body-part${values[id] !== 0 ? ' is-changed' : ''}`} title={labels[id]}>
            <input
              type="radio"
              name="bodyPart"
              value={id}
              checked={current === id}
              onChange={() => onSelect(id)}
              aria-label={labels[id]}
            />
            <svg className="body-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[id]}</svg>
          </label>
        ))}
      </div>
    </div>
  )
}
