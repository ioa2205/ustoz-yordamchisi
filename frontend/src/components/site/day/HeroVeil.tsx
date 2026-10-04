'use client'

import { useEffect, useRef } from 'react'
import { createSky, subscribeSkyFrame, type SkyFrame } from './sky-driver'

export function HeroVeil() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    const hero = element?.closest('.uyd-hero')
    if (!element || !hero) return
    const sky = createSky(element, {
      matte: true,
      scale: Math.min(1, Math.max(0.5, 760 / innerWidth)),
    })
    if (!sky) {
      element.hidden = true
      return
    }
    let visible = true
    let last: SkyFrame | undefined
    const unsubscribe = subscribeSkyFrame((frame) => {
      last = frame
      if (visible) sky.render({ ...frame, pitch: 0 })
    })
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      if (visible && last) sky.render({ ...last, pitch: 0 })
    })
    observer.observe(hero)
    return () => {
      observer.disconnect()
      unsubscribe()
      sky.dispose()
    }
  }, [])
  return <canvas ref={canvas} className="uyd-veil" aria-hidden="true" />
}
