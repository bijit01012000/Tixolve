import { forwardRef } from 'react'
import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { clsx } from 'clsx'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?:   string
  error?:   string
  helper?:  string
}

// Dark field: raised surface, hairline border, teal glow on focus.
const inputBase = [
  'w-full rounded border bg-raised px-3 py-2 text-body text-fg',
  'placeholder:text-faint',
  'shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]',
  'transition-all duration-150',
  'focus:outline-none focus:ring-2 focus:ring-teal/40 focus:border-teal/60',
  'disabled:bg-surface disabled:text-faint disabled:cursor-not-allowed',
]

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-caption font-medium text-fg">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={clsx(
            inputBase,
            error
              ? 'border-error/60 focus:ring-error/40 focus:border-error'
              : 'border-hairline',
            className,
          )}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : helper ? `${inputId}-helper` : undefined}
          {...props}
        />
        {error && (
          <p id={`${inputId}-error`} className="text-caption text-error" role="alert">
            {error}
          </p>
        )}
        {!error && helper && (
          <p id={`${inputId}-helper`} className="text-caption text-muted">
            {helper}
          </p>
        )}
      </div>
    )
  },
)
Input.displayName = 'Input'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?:   string
  error?:   string
  helper?:  string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helper, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-caption font-medium text-fg">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={clsx(
            inputBase,
            'resize-none',
            error
              ? 'border-error/60 focus:ring-error/40 focus:border-error'
              : 'border-hairline',
            className,
          )}
          aria-invalid={!!error}
          {...props}
        />
        {error && (
          <p className="text-caption text-error" role="alert">
            {error}
          </p>
        )}
        {!error && helper && (
          <p className="text-caption text-muted">{helper}</p>
        )}
      </div>
    )
  },
)
Textarea.displayName = 'Textarea'
