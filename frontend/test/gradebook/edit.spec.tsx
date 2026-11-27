/**
 * Gradebook compute — pure edit classification tested without the retired
 * legacy GradebookGrid component.
 */
import { describe, expect, it } from 'vitest'

describe('classifyEdit', () => {
  it('classifies new / changed / unchanged cells', async () => {
    const { classifyEdit } = await import('@/features/grades/gradebook-compute')
    expect(classifyEdit(undefined, 80)).toBe('upsert')
    expect(classifyEdit(null, 80)).toBe('upsert')
    expect(classifyEdit(50, 90)).toBe('reason')
    expect(classifyEdit(50, 50)).toBe('noop')
  })
})
