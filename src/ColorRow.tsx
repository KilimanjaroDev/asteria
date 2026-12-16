import type { ReactNode } from 'react'

type ColorRowProps<Id extends string> = {
  title: string
  /** Name of the radio group. */
  name: string
  colors: readonly { id: Id; swatch: string; label: string }[]
  value: Id | null
  onSelect: (id: Id) => void
  /** A button at the other end of the title's line. */
  action?: ReactNode
}

/** A title and a row of round colour samples to pick from. */
export function ColorRow<Id extends string>({ title, name, colors, value, onSelect, action }: ColorRowProps<Id>) {
  return (
    <fieldset className="body-group look-step">
      <legend className={action ? 'visually-hidden' : 'body-group__title'}>{title}</legend>
      {action && (
        <div className="magic-choices__top">
          <span className="body-group__title" aria-hidden="true">{title}</span>
          {action}
        </div>
      )}
      <div className="color-swatches">
        {colors.map(({ id, swatch, label }) => (
          <label key={id} className="color-swatch" style={{ backgroundColor: swatch }}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onSelect(id)} aria-label={label} />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
