type ShareButtonProps = {
  label: string
  disabled: boolean
  onClick: () => void
}

/** Pill with one point parting into three. */
export function ShareButton({ label, disabled, onClick }: ShareButtonProps) {
  return (
    <button type="button" className="magic-reset" disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 1A4.200 4.200 0 0 1 13.100 9.260V11H19.500Q21.100 11 21.100 12.600V15.200A3.600 3.600 0 1 1 18.900 15.200V13.200H13.100V15.200A3.600 3.600 0 1 1 10.900 15.200V13.200H5.100V15.200A3.600 3.600 0 1 1 2.900 15.200V12.600Q2.900 11 4.500 11H10.900V9.260A4.200 4.200 0 0 1 12 1Z" />
      </svg>
      <span>{label}</span>
    </button>
  )
}
