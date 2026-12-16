import { pulse } from './cardPulse'
import { ResetButton } from './ResetButton'

type MagicChoicesProps<Id extends string> = {
  title: string
  /** Name of the radio group. */
  name: string
  options: readonly { id: Id; label: string }[]
  value: Id | null
  language: string
  resetLabel: string
  /** There is something to reset. */
  canReset: boolean
  onSelect: (id: Id) => void
  onReset: () => void
}

/** Magic buttons, kin to the attribute cards, to pick one of several options. */
export function MagicChoices<Id extends string>({ title, name, options, value, language, resetLabel, canReset, onSelect, onReset }: MagicChoicesProps<Id>) {
  return (
    <div className="magic-choices look-step">
      <div className="magic-choices__top">
        <h2 className="body-group__title" id="look-screen-title">{title}</h2>
        <ResetButton label={resetLabel} disabled={!canReset} onClick={onReset} />
      </div>
      <div className="magic-cards" role="radiogroup" aria-labelledby="look-screen-title">
        {options.map(({ id, label }) => (
          <label key={id} className="stat-card magic-card">
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={(event) => {
                onSelect(id)
                if (event.target.parentElement) pulse(event.target.parentElement)
              }}
            />
            <span className="magic-card__name" lang={language}>{label}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
