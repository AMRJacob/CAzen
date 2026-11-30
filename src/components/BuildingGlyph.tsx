/** A small building outline: marks the building on an observation, as a trade's mark marks its trade. */
export function BuildingGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg className="building-glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M2.5 14.5V6l5.5-3.5L13.5 6v8.5z" />
      <path d="M6.5 14.5v-4h3v4M5 7.5h1.5M9.5 7.5H11" />
    </svg>
  )
}
