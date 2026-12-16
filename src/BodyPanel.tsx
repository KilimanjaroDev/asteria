import type { BodySlider, BodySliderId, BodySliderValues } from './bodyShape'
import { RandomButton } from './RandomButton'
import { ResetButton } from './ResetButton'

/** Line drawings, 48 × 48. */
const ICONS: Record<BodySliderId, string> = {
  // A figure beside a measure
  height:
    'M7 4.500H15M7 43.500H15M11 7V41M8 10.500 11 7 14 10.500M8 37.500 11 41 14 37.500M30 5A3.600 3.600 0 1 0 30 12.200 3.600 3.600 0 1 0 30 5ZM26.500 15.500H33.500Q36.300 15.500 36.800 18.500L38.500 27Q38.700 28.600 37.500 28.900T35.900 27.700L34.300 21.500V42Q34.300 43.600 32.700 43.600T31 42L30 31 29 42Q28.900 43.600 27.300 43.600T25.700 42V21.500L24.100 27.700Q23.700 29.100 22.500 28.900T21.500 27L23.200 18.500Q23.700 15.500 26.500 15.500Z',
  // Kettlebell
  weight:
    'M16.500 22 13.500 11Q12.500 4.500 19 4.300H29Q35.500 4.500 34.500 11L31.500 22Q39.500 27 39.500 34 39.500 39.500 35.500 43.500H12.500Q8.500 39.500 8.500 34 8.500 27 16.500 22ZM18.800 9.200H29.200Q30.900 9.200 30.600 11L29.400 17.300Q24 15.500 18.600 17.300L17.400 11Q17.100 9.200 18.800 9.200ZM14 33.500Q14.500 28.500 19 26',
  // Flexed arm
  muscle:
    'M18.500 28Q20.500 21 21 14.700L24.500 12.600 28.500 13.700Q30.600 11.600 29.700 9L25 4.800Q21.500 5 18.500 7.800 14 13 12 19L6.200 33Q5.500 37.500 10 38.800 20 42 33 38.800L36.500 43.500M18.500 28Q23 23 29.500 27 35 22.500 42.500 24.300M19.500 33.500Q25 37 30.500 33.500',
  shoulders:
    'M24 4Q18 4 18 10.500 18.500 17.500 24 18.500 29.500 17.500 30 10.500 30 4 24 4ZM20.500 17.500V20.500Q20 22 14 23.500 8 25 7.300 32L5.500 44M27.500 17.500V20.500Q28 22 34 23.500 40 25 40.700 32L42.500 44M14 37 12.500 44M34 37 35.500 44M21 30.500H12M15.200 27.300 12 30.500 15.200 33.700M27 30.500H36M32.800 27.300 36 30.500 32.800 33.700',
  breast:
    'M13.500 4.500Q15 11 12 17 10.500 28.500 18 28.500 23.500 28.500 24 21.500 24.500 28.500 30 28.500 37.500 28.500 36 17 33 11 34.500 4.500M14.500 29.500Q16.500 36 13.500 44M33.500 29.500Q31.500 36 34.500 44M8.500 22H1.500M4.700 18.800 1.500 22 4.700 25.200M39.500 22H46.500M43.300 18.800 46.500 22 43.300 25.200',
  waist:
    'M10.500 4.500Q11 12 14 19 15.500 25 12 32 9.500 38 9.500 44M37.500 4.500Q37 12 34 19 32.500 25 36 32 38.500 38 38.500 44M12.500 13Q18 16.500 24 13.200 30 16.500 35.500 13M12 32.500Q24 36.500 36 32.500M1 23H9.500M6.300 19.800 9.500 23 6.300 26.200M47 23H38.500M41.700 19.800 38.500 23 41.700 26.200',
  hips:
    'M12.500 4.500Q13.500 12 10.500 18.500 6.500 27 7.500 36L9 44M35.500 4.500Q34.500 12 37.500 18.500 41.500 27 40.500 36L39 44M10.500 18.500Q24 22 37.500 18.500M7.500 32Q18.500 32 22 38V44M40.500 32Q29.500 32 26 38V44M22 38H26M21.500 26.500H12.500M15.700 23.300 12.500 26.500 15.700 29.700M26.500 26.500H35.500M32.300 23.300 35.500 26.500 32.300 29.700',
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
        <ResetButton label={labels.resetBody} disabled={Object.values(values).every((value) => value === 0)} onClick={onReset} />
        <span key={current} className="body-panel__name" lang={language}>{labels[current]}</span>
        <RandomButton label={labels.randomBody} onClick={onRandom} />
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
            <svg className="body-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d={ICONS[id]} /></svg>
          </label>
        ))}
      </div>
    </div>
  )
}
