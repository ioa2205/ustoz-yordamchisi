/** The brand mark, drawn inline so it stays crisp at any size. */
export function LogoMark({
  size = 30,
  className,
}: {
  size?: number | undefined
  className?: string | undefined
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect className="logo-bg" width="64" height="64" rx="16" fill="#0a1a30" />
      <path
        className="logo-fg"
        d="M19 19V34C19 42 24 47 32 47S45 42 45 34V19"
        stroke="#fff"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <circle className="logo-dot" cx="45" cy="19" r="6" fill="#ffaa24" />
    </svg>
  )
}
