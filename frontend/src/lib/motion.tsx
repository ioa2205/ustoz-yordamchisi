'use client'

/**
 * Daylight motion tokens + reveal helpers (plan.md §2.5).
 *
 * Material 3 Expressive springs, centralized so every surface animates with the
 * same physics. `Reveal` (single element) and `Stagger`/`StaggerItem` (the one
 * orchestrated entrance per screen) are all gated on `useReducedMotion()` — when
 * a user prefers reduced motion they render as inert, fully-visible elements.
 *
 * JSX components live here, so this file is `.tsx`; import from `@/lib/motion`.
 */

import * as React from 'react'
import {
  motion,
  useReducedMotion,
  type Transition,
  type Variants,
} from 'framer-motion'

/** Spring presets (§2.5). Use `snappy` for small UI, `standard` for cards/sheets,
 *  `gentle` for large/hero surfaces, `bouncy` sparingly for playful confirmations. */
export const spring = {
  snappy: { type: 'spring', stiffness: 420, damping: 30, mass: 0.8 },
  standard: { type: 'spring', stiffness: 300, damping: 30 },
  gentle: { type: 'spring', stiffness: 200, damping: 26 },
  bouncy: { type: 'spring', stiffness: 380, damping: 18 },
} as const satisfies Record<string, Transition>

/** Cubic-bezier easings for non-spring (CSS-style) transitions. */
export const easing = {
  standard: [0.2, 0, 0, 1] as [number, number, number, number],
  emphasized: [0.2, 0, 0, 1.2] as [number, number, number, number],
}

/** Durations in seconds (Framer) — mirror the CSS `--duration-*` tokens. */
export const duration = {
  fast: 0.12,
  standard: 0.2,
  emphasized: 0.36,
}

type MotionTag = 'div' | 'section' | 'article' | 'li' | 'ul' | 'span'

/** Variants for an orchestrated, staggered container. */
export function staggerContainer(stagger = 0.04, delayChildren = 0.04): Variants {
  return {
    hidden: {},
    visible: {
      transition: { staggerChildren: stagger, delayChildren },
    },
  }
}

/** Variants for a single revealed child inside a `staggerContainer`. */
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: spring.standard },
}

interface RevealProps {
  children: React.ReactNode
  className?: string
  /** Entrance delay in seconds. */
  delay?: number
  /** Vertical slide distance in px; pass 0 for fade-only. */
  y?: number
  as?: MotionTag
  transition?: Transition
}

/**
 * Single orchestrated entrance: fades + springs in on mount. Under reduced
 * motion it renders with no animation — but still as a `motion` element that
 * commits the visible state, so framer overwrites the `initial` opacity:0 that
 * was inlined during SSR (a plain element would leave that stale style behind,
 * leaving content invisible for reduced-motion users).
 */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 12,
  as = 'div',
  transition,
}: RevealProps) {
  const reduce = useReducedMotion()
  const MotionTag = motion[as]

  if (reduce) {
    return (
      <MotionTag
        className={className}
        initial={{ opacity: 1, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {children}
      </MotionTag>
    )
  }

  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition ?? { ...spring.standard, delay }}
    >
      {children}
    </MotionTag>
  )
}

interface StaggerProps {
  children: React.ReactNode
  className?: string
  /** Seconds between each child's entrance. */
  stagger?: number
  /** Seconds before the first child animates. */
  delayChildren?: number
  as?: MotionTag
}

/**
 * Parent of an orchestrated, staggered reveal (eyebrow → title → content). Wrap
 * children in `StaggerItem`. Inert under reduced motion.
 */
export function Stagger({
  children,
  className,
  stagger = 0.04,
  delayChildren = 0.04,
  as = 'div',
}: StaggerProps) {
  const reduce = useReducedMotion()
  const MotionTag = motion[as]

  if (reduce) {
    return React.createElement(as, { className }, children)
  }

  return (
    <MotionTag
      className={className}
      initial="hidden"
      animate="visible"
      variants={staggerContainer(stagger, delayChildren)}
    >
      {children}
    </MotionTag>
  )
}

interface StaggerItemProps {
  children: React.ReactNode
  className?: string
  y?: number
  as?: MotionTag
}

/**
 * A child of `Stagger`. Under reduced motion it renders with no animation, but
 * still as a self-visible `motion` element (not a plain element) so framer
 * clears the `initial` opacity:0 that SSR inlined for the animated path —
 * otherwise the stale inline style survives hydration and the content stays
 * invisible for reduced-motion users.
 */
export function StaggerItem({ children, className, y = 12, as = 'div' }: StaggerItemProps) {
  const reduce = useReducedMotion()
  const MotionTag = motion[as]

  if (reduce) {
    return (
      <MotionTag
        className={className}
        initial={{ opacity: 1, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {children}
      </MotionTag>
    )
  }

  return (
    <MotionTag
      className={className}
      variants={{
        hidden: { opacity: 0, y },
        visible: { opacity: 1, y: 0, transition: spring.standard },
      }}
    >
      {children}
    </MotionTag>
  )
}
