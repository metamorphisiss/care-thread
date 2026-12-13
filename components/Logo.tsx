/** CareThread mark: a single looping thread with a dot at each end. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="ct-logo">
      <path
        d="M6 22 C10 6 22 6 16 16 C10 26 22 26 26 10"
        fill="none"
        stroke="#534AB7"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="6" cy="22" r="2.8" fill="#6B4FD8" />
      <circle cx="26" cy="10" r="2.8" fill="#E0508A" />
    </svg>
  )
}
