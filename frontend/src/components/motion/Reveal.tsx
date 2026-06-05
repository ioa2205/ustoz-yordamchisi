'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

interface RevealProps {
  children: ReactNode
  className?: string
  /** Stagger delay in seconds. */
  delay?: number
  /** Slide distance in px (vertical). Set 0 for fade-only. */
  y?: number
  as?: 'div' | 'section' | 'li' | 'article'
}

/**
 * The app's single orchestrated entrance. Unlike the marketing `Reveal` (which
 * triggers on scroll), authenticated views sit above the fold, so this animates
 * once on mount with a staggered `delay`. Fully inert under reduced motion.
 */
export function Reveal({ children, className, delay = 0, y = 12, as = 'div' }: RevealProps) {
  const reduce = useReducedMotion()
  const MotionTag = motion[as]

  if (reduce) {
    const Tag = as
    return <Tag className={className}>{children}</Tag>
  }

  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.2, 0, 0, 1] }}
    >
      {children}
    </MotionTag>
  )
}
