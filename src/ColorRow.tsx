type ColorRowProps<Id extends string> = {
  title: string
  /** Name of the radio group. */
  name: string
  colors: readonly { id: Id; swatch: string; label: string }[]
  value: Id | null
  onSelect: (id: Id) => void
}

/** A title and a row of round colour samples to pick from. */
export function ColorRow<Id extends string>({ title, name, colors, value, onSelect }: ColorRowProps<Id>) {
  return (
    <fieldset className="body-group look-step">
      <legend className="body-group__title">{title}</legend>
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
