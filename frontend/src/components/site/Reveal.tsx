'use client'

import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react'

/**
 * Scroll reveal: a section fades and lifts once, when it first enters view.
 *
 * Deliberately not framer-motion — this is one IntersectionObserver and a CSS
 * transition, so the public pages don't pay for an animation runtime. Motion is
 * additive: `prefers-reduced-motion` and the no-JS / no-IO paths both render the
 * content in its final state.
 */
export function Reveal({
  children,
  delay = 0,
  as: Tag = 'div',
  className,
}: {
  children: ReactNode
  delay?: number | undefined
  as?: ElementType
  className?: string | undefined
}) {
  const ref = useRef<HTMLElement | null>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setShown(true)
      return
    }
    // The observer only exists from hydration onwards. If the visitor already
    // scrolled the element into view — or straight past it — while the JS was
    // still loading, it would never intersect again and the content would stay
    // invisible for good. So anything at or above the fold is shown outright,
    // and only what is still below it waits for a scroll.
    if (node.getBoundingClientRect().top < window.innerHeight) {
      setShown(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true)
            observer.disconnect()
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      className={['uy-reveal', className ?? ''].filter(Boolean).join(' ')}
      data-shown={shown ? 'true' : 'false'}
      style={delay ? ({ '--uy-delay': `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  )
}
