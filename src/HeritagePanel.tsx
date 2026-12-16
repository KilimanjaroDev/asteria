import { pulse } from './cardPulse'
import { HERITAGE_IDS, type HeritageId } from './faceShape'

type HeritagePanelProps = {
  value: HeritageId | null
  language: string
  labels: Record<HeritageId | 'heritage' | 'resetHeritage', string>
  onSelect: (heritage: HeritageId) => void
  onReset: () => void
}

/** Magic buttons, kin to the attribute cards, with the types of appearance. */
export function HeritagePanel({ value, language, labels, onSelect, onReset }: HeritagePanelProps) {
  return (
    <div className="heritage-panel look-step">
      <div className="heritage-panel__top">
        <h2 className="body-group__title" id="look-screen-title">{labels.heritage}</h2>
        <button type="button" className="heritage-reset" disabled={value === null} onClick={onReset}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M1.500 11.200C2.600 6.600 6 3.800 11.300 3.500V.6L19 6 11.300 11.400V8.200C7.500 8.200 4.900 9.300 3 12Z" />
            <path d="M22.500 12.800C21.400 17.400 18 20.200 12.700 20.500V23.400L5 18 12.700 12.600V15.800C16.500 15.800 19.100 14.700 21 12Z" />
          </svg>
          <span>{labels.resetHeritage}</span>
        </button>
      </div>
      <div className="heritage-cards" role="radiogroup" aria-labelledby="look-screen-title">
        {HERITAGE_IDS.map((id) => (
          <label key={id} className={`stat-card heritage-card heritage-card--${id}`}>
            <input
              type="radio"
              name="heritage"
              value={id}
              checked={value === id}
              onChange={(event) => {
                onSelect(id)
                if (event.target.parentElement) pulse(event.target.parentElement)
              }}
            />
            <span className="heritage-card__name" lang={language}>{labels[id]}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
