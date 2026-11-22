'use client'

import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'

/**
 * Starts the CSS choreography inside it once it scrolls into view.
 *
 * The animations live on this element's descendants (never on the element
 * itself) and use `backwards` fill. While the container says `data-play="ready"`
 * they are paused on their first frame; once it flips to `"on"` they run and
 * settle into the element's normal styles. No JS, reduced motion and a missing
 * IntersectionObserver all skip straight to those normal (final) styles.
 */
export function Play({
  as: Tag = 'div',
  className,
  children,
  threshold = 0.25,
  id,
  labelledBy,
}: {
  as?: ElementType
  className?: string
  children: ReactNode
  threshold?: number
  id?: string
  labelledBy?: string
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setOn(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setOn(true)
          observer.disconnect()
        }
      },
      { threshold, rootMargin: '0px 0px -8% 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [threshold])

  return (
    <Tag
      ref={ref}
      id={id}
      aria-labelledby={labelledBy}
      className={className}
      data-play={on ? 'on' : 'ready'}
    >
      {children}
    </Tag>
  )
}
