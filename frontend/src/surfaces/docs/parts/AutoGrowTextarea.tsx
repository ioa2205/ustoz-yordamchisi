'use client'

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'
import { cx } from '@/components/desk'

/** A textarea that grows with its text for document body editing. */
export function AutoGrowTextarea({
  value,
  onChange,
  onBlur,
  className,
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      className={cx('yd-autogrow', className)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      {...rest}
    />
  )
}
