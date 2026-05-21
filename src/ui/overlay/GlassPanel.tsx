import type { ReactNode } from 'react'

/** Solid overlay bars (no backdrop blur). */
export const glassShell =
  'rounded-2xl border border-black/[0.08] bg-white shadow-[0_20px_50px_-20px_rgba(15,23,42,0.3),0_8px_20px_-12px_rgba(15,23,42,0.22)] dark:border-white/[0.08] dark:bg-[#1E1E1E] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9),0_8px_20px_-12px_rgba(0,0,0,0.7)]'

export function GlassPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${glassShell} ${className}`}>{children}</div>
}

export function GlassPill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <GlassPanel className={`p-1 ${className}`}>{children}</GlassPanel>
}
