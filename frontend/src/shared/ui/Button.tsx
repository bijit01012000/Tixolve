import { forwardRef } from 'react'
import type { ButtonHTMLAttributes } from 'react'
import { clsx } from 'clsx'
import { Spinner } from './Spinner'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size    = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:  Variant
  size?:     Size
  loading?:  boolean
  fullWidth?: boolean
}

const base = [
  'inline-flex items-center justify-center gap-2 font-sans font-medium',
  'rounded border transition-all duration-150 ease-in-out',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/60 focus-visible:ring-offset-2 focus-visible:ring-offset-base',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'select-none',
]

const variants: Record<Variant, string> = {
  primary:
    'bg-teal-dark text-teal-light border-teal-dark/60 ' +
    'hover:bg-teal hover:text-[#07181A] hover:border-teal ' +
    'hover:shadow-glow active:bg-teal-dark active:shadow-none',
  secondary:
    'bg-raised text-fg border-hairline ' +
    'hover:bg-slate-lighter hover:border-white/15 active:bg-surface',
  ghost:
    'bg-transparent text-muted border-transparent ' +
    'hover:bg-slate-lighter hover:text-fg active:bg-slate-lighter/60',
  danger:
    'bg-error/15 text-error border-error/30 ' +
    'hover:bg-error hover:text-white hover:border-error active:bg-error-dark',
}

const sizes: Record<Size, string> = {
  sm: 'h-7 px-3 text-caption',
  md: 'h-9 px-4 text-body',
  lg: 'h-11 px-6 text-subheading',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, fullWidth, className, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={clsx(base, variants[variant], sizes[size], fullWidth && 'w-full', className)}
      {...props}
    >
      {loading && <Spinner size={size === 'lg' ? 'md' : 'sm'} />}
      {children}
    </button>
  ),
)
Button.displayName = 'Button'
