import { Settings } from 'lucide-react'

export function SpaceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.25" fill="currentColor" />
      <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.25" fill="currentColor" />
      <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.25" fill="currentColor" />
      <rect x="11" y="11" width="6.5" height="6.5" rx="1.25" fill="currentColor" />
    </svg>
  )
}

export function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SettingsIcon() {
  return <Settings width={20} height={20} aria-hidden strokeWidth={1.75} />
}
