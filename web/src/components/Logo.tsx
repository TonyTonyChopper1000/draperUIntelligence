export default function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className="logo">
      <path d="M3 4.5h18l-6.6 8.2v5.6L9.6 21v-8.3L3 4.5Z" stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="9" r="1.4" fill="var(--accent)" />
    </svg>
  )
}
