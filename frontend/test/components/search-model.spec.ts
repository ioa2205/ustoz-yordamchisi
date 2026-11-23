import { describe, expect, it } from 'vitest'
import {
  ACTIONS,
  PAGES,
  SUGGESTED_ACTIONS,
  matchScore,
  naturalCompare,
  normalize,
  rank,
} from '@/components/app-shell/search/search-model'

describe('normalize', () => {
  it('drops case, accents, apostrophes and hyphens', () => {
    expect(normalize('O‘quvchilar')).toBe('oquvchilar')
    expect(normalize("G'ayrat O`qituvchi")).toBe('gayrat oqituvchi')
    expect(normalize('9-A')).toBe('9a')
    expect(normalize('Ёлка')).toBe('елка')
    expect(normalize('  Kvadrat   tenglamalar ')).toBe('kvadrat tenglamalar')
  })
})

describe('matchScore', () => {
  it('finds Uzbek words however the apostrophe is typed', () => {
    expect(matchScore("o'quv", ['O‘quvchilar'])).toBe(3)
    expect(matchScore('oquv', ['O‘quvchilar'])).toBe(3)
  })

  it('finds a class by "9a", "9-a" or its subject', () => {
    expect(matchScore('9a', ['9-A', 'Algebra'])).toBe(3)
    expect(matchScore('9-a', ['9-A', 'Algebra'])).toBe(3)
    expect(matchScore('alg', ['9-A', 'Algebra'])).toBe(2)
    expect(matchScore('9 alg', ['9-A', 'Algebra'])).toBeGreaterThan(0)
  })

  it('ranks the label start over a word start over the middle of a word', () => {
    expect(matchScore('bah', ['Baholar'])).toBe(3)
    expect(matchScore('kir', ['Baholarni kiritish'])).toBe(2)
    expect(matchScore('hola', ['Baholar'])).toBe(1)
  })

  it('needs every word, and ignores an empty query', () => {
    expect(matchScore('baho davomat', ['Baholar'])).toBe(0)
    expect(matchScore('   ', ['Baholar'])).toBe(0)
    expect(matchScore('x', [null, undefined])).toBe(0)
  })
})

describe('rank', () => {
  it('keeps matches only, best first, ties in their original order', () => {
    const items = ['Taqvim', 'Test tuzish', 'Testlar', 'Baholar']
    expect(rank(items, 'te', (item) => [item])).toEqual(['Test tuzish', 'Testlar'])
    expect(rank(['Material tayyorlash', 'Taqdimot yaratish'], 'ta', (item) => [item])).toEqual([
      'Taqdimot yaratish',
      'Material tayyorlash',
    ])
  })
})

describe('naturalCompare', () => {
  it('orders classes the way a school lists them', () => {
    expect(['10-A', '5-B', '9-A', '9-B'].sort(naturalCompare)).toEqual(['5-B', '9-A', '9-B', '10-A'])
  })
})

describe('catalogue', () => {
  it('lists every rail page, the settings tabs and help, without flagged-off pages', () => {
    const keys = PAGES.map((page) => page.key)
    expect(keys).toEqual(expect.arrayContaining(['dashboard', 'library', 'classrooms', 'settings', 'security', 'help']))
    expect(keys).not.toContain('community')
    expect(new Set(keys).size).toBe(keys.length)
    expect(PAGES.filter((page) => page.inSettings).every((page) => page.href.startsWith('/app/settings/'))).toBe(true)
  })

  it('suggests Today’s four quick actions, in Today’s order', () => {
    expect(ACTIONS.slice(0, SUGGESTED_ACTIONS).map((action) => action.href)).toEqual([
      '/app/create?kind=lesson',
      '/app/create?kind=handout',
      '/app/classes',
      '/app/live',
    ])
  })
})
