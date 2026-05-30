import { describe, expect, it } from 'vitest'
import { qk } from '@/lib/query/keys'

describe('qk', () => {
  it('returns tuples with stable element types', () => {
    const key = qk.classrooms.detail('cl-1')
    // Tuple-style: index access is typed exactly, not as a union.
    const _a: 'classrooms' = key[0]
    const _b: 'detail' = key[1]
    const _c: string = key[2]
    expect(key).toEqual(['classrooms', 'detail', 'cl-1'])
  })

  it('distinguishes list params so caches do not collide', () => {
    expect(qk.classrooms.list({ search: 'a' })).not.toEqual(
      qk.classrooms.list({ search: 'b' }),
    )
  })

  it('uses null sentinel for missing params', () => {
    expect(qk.classrooms.list()).toEqual(['classrooms', 'list', null])
  })

  it('namespaces job keys by id', () => {
    expect(qk.jobs.detail('j-1')).toEqual(['jobs', 'detail', 'j-1'])
    expect(qk.jobs.detail('j-2')[2]).toBe('j-2')
  })
})
