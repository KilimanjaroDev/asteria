type ResetButtonProps = {
  label: string
  disabled: boolean
  onClick: () => void
}

/** Pill with two circling arrows. */
export function ResetButton({ label, disabled, onClick }: ResetButtonProps) {
  return (
    <button type="button" className="magic-reset" title={label} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M1.500 11.200C2.600 6.600 6 3.800 11.300 3.500V.6L19 6 11.300 11.400V8.200C7.500 8.200 4.900 9.300 3 12Z" />
        <path d="M22.500 12.800C21.400 17.400 18 20.200 12.700 20.500V23.400L5 18 12.700 12.600V15.800C16.500 15.800 19.100 14.700 21 12Z" />
      </svg>
      <span>{label}</span>
    </button>
  )
}
