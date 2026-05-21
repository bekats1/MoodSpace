import type { SVGProps } from 'react'
import { LayoutGrid, Palette, Sparkles, Trash2 } from 'lucide-react'

type IconProps = SVGProps<SVGSVGElement>

const size = 20

export function GridIcon(props: IconProps) {
  return <LayoutGrid width={size} height={size} aria-hidden strokeWidth={1.75} {...props} />
}

export function TrashIcon(props: IconProps) {
  return <Trash2 width={size} height={size} aria-hidden strokeWidth={1.75} {...props} />
}

export function GenerateIcon(props: IconProps) {
  return <Sparkles width={size} height={size} aria-hidden strokeWidth={1.75} {...props} />
}

export function ColorExtractIcon(props: IconProps) {
  return <Palette width={size} height={size} aria-hidden strokeWidth={1.75} {...props} />
}
