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
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'select-none',
]

const variants: Record<Variant, string> = {
  primary:   'bg-teal text-white border-teal hover:bg-teal-light active:bg-teal-dark shadow-sm',
  secondary: 'bg-white text-ink border-slate-lighter hover:bg-paper hover:border-slate-light active:bg-slate-lighter',
  ghost:     'bg-transparent text-slate border-transparent hover:bg-slate-lighter hover:text-ink active:bg-slate-lighter',
  danger:    'bg-error text-white border-error hover:bg-error-dark active:bg-error-dark shadow-sm',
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
