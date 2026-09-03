import { clsx } from 'clsx'

interface AvatarProps {
  name:       string
  size?:      'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'h-7 w-7 text-caption',
  md: 'h-8 w-8 text-caption',
  lg: 'h-10 w-10 text-body',
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

// Deterministic muted-tint tiles that sit quietly on dark surfaces
const COLORS = [
  'bg-teal/20   text-teal   ring-1 ring-inset ring-teal/30',
  'bg-slate/20  text-fg     ring-1 ring-inset ring-white/15',
  'bg-success/20 text-success ring-1 ring-inset ring-success/30',
  'bg-amber/20  text-amber  ring-1 ring-inset ring-amber/30',
  'bg-error/20  text-error  ring-1 ring-inset ring-error/30',
]
function colorFor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return COLORS[Math.abs(hash) % COLORS.length]
}

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center rounded-full font-medium font-sans select-none flex-shrink-0',
        sizes[size],
        colorFor(name),
        className,
      )}
      aria-label={name}
      title={name}
    >
      {initials(name)}
    </span>
  )
}
