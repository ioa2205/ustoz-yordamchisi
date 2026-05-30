import type { ReactNode } from 'react'
import { Label } from '../primitives/label'
import { cn } from '../lib/cn'

export interface AppFormFieldProps {
  id?: string
  label: ReactNode
  children: ReactNode
  error?: ReactNode
  helperText?: ReactNode
  required?: boolean
  className?: string
}

export function AppFormField({
  id,
  label,
  children,
  error,
  helperText,
  required,
  className,
}: AppFormFieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ml-1 text-destructive">*</span> : null}
      </Label>
      {children}
      {helperText && !error ? (
        <p className="text-sm text-muted-foreground">{helperText}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
