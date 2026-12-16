type RandomButtonProps = {
  label: string
  onClick: () => void
}

/** Pill with a die. */
export function RandomButton({ label, onClick }: RandomButtonProps) {
  return (
    <button type="button" className="magic-reset" title={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          fillRule="evenodd"
          d="M6 2H18Q22 2 22 6V18Q22 22 18 22H6Q2 22 2 18V6Q2 2 6 2ZM7.500 5.500A2 2 0 1 0 7.500 9.500 2 2 0 1 0 7.500 5.500ZM12 10A2 2 0 1 0 12 14 2 2 0 1 0 12 10ZM16.500 14.500A2 2 0 1 0 16.500 18.500 2 2 0 1 0 16.500 14.500Z"
        />
      </svg>
      <span>{label}</span>
    </button>
  )
}
