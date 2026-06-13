'use client'

import { motion, useReducedMotion, type Variants } from 'framer-motion'
import type { ReactNode } from 'react'

// The project's own motion curves (tokens.css §2.5). `standard` is a calm
// ease-out for single elements; `emphasized` is the Material-3 spring with a
// slight overshoot, used for orchestrated entrances so they read as authored.
const STANDARD = [0.2, 0, 0, 1] as const
const EMPHASIZED = [0.2, 0, 0, 1.2] as const

interface RevealProps {
  children: ReactNode
  className?: string
  /** Stagger delay in seconds. */
  delay?: number
  /** Slide distance in px (vertical). Set 0 for fade-only. */
  y?: number
}

/**
 * One tasteful fade-in-on-scroll for standalone elements. Fully disables
 * transforms under `prefers-reduced-motion` (content renders immediately).
 */
export function Reveal({ children, className, delay = 0, y = 16 }: RevealProps) {
  const reduce = useReducedMotion()

  if (reduce) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, delay, ease: STANDARD }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Orchestrated stagger container (DESIGN_GUIDE §8 "stagger, don't dump"). Wrap a
 * cluster of {@link RevealItem}s and they spring in sequence on scroll. Reduced
 * motion → renders a plain wrapper with no animation.
 */
export function MotionGroup({
  children,
  className,
  stagger = 0.08,
  delayChildren = 0,
  once = true,
}: {
  children: ReactNode
  className?: string
  stagger?: number
  delayChildren?: number
  once?: boolean
}) {
  const reduce = useReducedMotion()

  if (reduce) {
    return <div className={className}>{children}</div>
  }

  const variants: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: stagger, delayChildren } },
  }

  return (
    <motion.div
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="show"
      viewport={{ once, margin: '-80px' }}
    >
      {children}
    </motion.div>
  )
}

/**
 * A single item inside a {@link MotionGroup}. Springs up with the emphasized
 * overshoot so the group feels alive, not mechanical. Safe to nest plain server
 * children inside.
 */
export function RevealItem({
  children,
  className,
  y = 18,
}: {
  children: ReactNode
  className?: string
  y?: number
}) {
  const reduce = useReducedMotion()

  if (reduce) {
    return <div className={className}>{children}</div>
  }

  const variants: Variants = {
    hidden: { opacity: 0, y },
    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EMPHASIZED } },
  }

  return (
    <motion.div className={className} variants={variants}>
      {children}
    </motion.div>
  )
}
