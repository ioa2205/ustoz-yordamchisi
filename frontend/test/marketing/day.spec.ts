import { describe, expect, it } from 'vitest'
import { clockTime, sampleStops, type DayStop } from '@/components/site/day/sky-driver'

const stops: DayStop[] = [
  { center: 500, day: 0, cover: 0.5, minute: 460 },
  { center: 1500, day: 0.6, cover: 0.8, minute: 900 },
  { center: 2500, day: 1, cover: 0.3, minute: 1320 },
]
describe('marketing day sampling', () => {
  it('smooths the sky while the clock progresses linearly', () => {
    const sample = sampleStops(stops, 750)
    expect(sample.day).toBeCloseTo(0.6 * 0.15625)
    expect(sample.cover).toBeCloseTo(0.5 + 0.3 * 0.15625)
    expect(sample.minute).toBe(570)
    expect(sample.index).toBe(0)
  })
  it('switches active stops at halfway and never selects the footer', () => {
    expect(sampleStops(stops, 999).index).toBe(0)
    expect(sampleStops(stops, 1000).index).toBe(1)
    expect(sampleStops(stops, 2500)).toMatchObject({ day: 1, minute: 1320, index: 1 })
    expect(sampleStops(stops, 2500).cover).toBeCloseTo(0.3)
  })
  it('clamps outside the page and handles missing or coincident stops', () => {
    expect(sampleStops(stops, -100).day).toBe(0)
    expect(sampleStops(stops, 3000).day).toBe(1)
    expect(sampleStops([], 0).minute).toBe(460)
    expect(Number.isFinite(sampleStops([stops[0]!, stops[0]!], 500).day)).toBe(true)
  })
  it('rounds the display clock to five minutes, including hour rollover', () => {
    expect(clockTime(460)).toBe('07:40')
    expect(clockTime(478)).toBe('08:00')
    expect(clockTime(1320)).toBe('22:00')
  })
})
