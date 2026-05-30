import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { isApiError } from '../api/error'

/**
 * Map a `VALIDATION_ERROR.details` payload back onto a react-hook-form
 * instance. The backend ships zod issues as `{ path: string[], message }`;
 * we walk the path tuple and surface each one against the matching field.
 *
 * Returns `true` if at least one field error was applied — caller can use
 * this to decide whether to also show a general toast.
 */
export function applyServerValidationErrors<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  error: unknown,
): boolean {
  if (!isApiError(error) || error.code !== 'VALIDATION_ERROR') return false
  const details = error.details
  if (!details || typeof details !== 'object') return false

  const issues = Array.isArray((details as { issues?: unknown }).issues)
    ? ((details as { issues: Array<{ path: Array<string | number>; message: string }> }).issues)
    : Array.isArray(details)
      ? (details as Array<{ path: Array<string | number>; message: string }>)
      : []

  let applied = false
  for (const issue of issues) {
    if (!issue?.path?.length) continue
    const path = issue.path.join('.') as never
    form.setError(path, { type: 'server', message: issue.message })
    applied = true
  }
  return applied
}
