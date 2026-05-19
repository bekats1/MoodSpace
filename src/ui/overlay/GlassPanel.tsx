import type { ReactNode } from 'react'

/** Frosted overlay bars — light: white 80%, dark: #1E1E1E 80% + backdrop blur */
export const glassShell =
  'rounded-2xl border border-black/[0.08] bg-white/80 backdrop-blur-2xl backdrop-saturate-150 dark:border-white/[0.08] dark:bg-[#1E1E1E]/80'

export function GlassPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${glassShell} ${className}`}>{children}</div>
}

export function GlassPill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <GlassPanel className={`p-1 ${className}`}>{children}</GlassPanel>
}
