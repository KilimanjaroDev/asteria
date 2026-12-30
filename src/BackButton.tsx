type BackButtonProps = {
  label: string
  inert?: boolean
  onClick: () => void
}

/** A small knife whose point shows the way back. */
export function BackButton({ label, inert, onClick }: BackButtonProps) {
  return (
    <button type="button" className="screen-back" inert={inert} aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 44 24" aria-hidden="true" focusable="false">
        <path d="M2 11.200 27 3.500V11.200ZM2 12.800 27 20.500V12.800Z" />
        <rect x="28.500" y="1.500" width="4" height="21" rx="2" />
        <rect x="34" y="8.500" width="9" height="7" rx="3" />
      </svg>
    </button>
  )
}
