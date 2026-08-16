import { forwardRef } from 'react'
import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { clsx } from 'clsx'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?:   string
  error?:   string
  helper?:  string
}

const inputBase = [
  'w-full rounded border bg-white px-3 py-2 text-body text-ink',
  'placeholder:text-slate-light',
  'transition-colors duration-150',
  'focus:outline-none focus:ring-2 focus:ring-teal focus:border-teal',
  'disabled:bg-paper disabled:text-slate disabled:cursor-not-allowed',
]

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helper, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-caption font-medium text-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={clsx(
            inputBase,
            error
              ? 'border-error focus:ring-error focus:border-error'
              : 'border-slate-lighter',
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
          <p id={`${inputId}-helper`} className="text-caption text-slate">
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
          <label htmlFor={inputId} className="text-caption font-medium text-ink">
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
              ? 'border-error focus:ring-error focus:border-error'
              : 'border-slate-lighter',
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
          <p className="text-caption text-slate">{helper}</p>
        )}
      </div>
    )
  },
)
Textarea.displayName = 'Textarea'
