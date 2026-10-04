'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { startDaySky } from './sky-driver'

export function DaySky() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const driver = useRef<ReturnType<typeof startDaySky> | null>(null)
  const pathname = usePathname()
  useEffect(() => {
    const element = canvas.current
    const root = element?.closest<HTMLElement>('.uyd')
    if (!element || !root) return
    driver.current = startDaySky(element, root)
    return () => {
      driver.current?.dispose()
      driver.current = null
    }
  }, [])
  useEffect(() => {
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => driver.current?.remeasure())
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [pathname])
  return <canvas ref={canvas} className="uyd-sky" aria-hidden="true" />
}
