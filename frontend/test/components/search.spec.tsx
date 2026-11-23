import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act, cleanup, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import { createRef, type ReactNode } from 'react'
import navMessages from '../../messages/en/nav.json'

if (!('scrollIntoView' in HTMLElement.prototype)) {
  HTMLElement.prototype.scrollIntoView = () => {}
}

const { push, apiGet } = vi.hoisted(() => ({
  push: vi.fn(),
  apiGet: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/app',
}))

vi.mock('@/lib/api/client', () => ({
  api: { GET: apiGet, POST: vi.fn(), PATCH: vi.fn(), PUT: vi.fn(), DELETE: vi.fn() },
  call: async (request: Promise<{ data: unknown }>) => (await request).data,
}))

import { SearchField, type SearchFieldHandle } from '@/components/app-shell/search/Search'

type Init = { params?: { query?: Record<string, unknown> } }

function respond(path: string, init?: Init) {
  const q = String(init?.params?.query?.q ?? '').toLowerCase()
  if (path === '/classrooms') {
    return {
      data: {
        data: [
          { id: 'c10', name: '10-A', subject: 'Matematika', studentCount: 30, archivedAt: null },
          { id: 'c9', name: '9-A', subject: 'Algebra', studentCount: 28, archivedAt: null },
        ],
        pageInfo: { nextCursor: null },
      },
    }
  }
  if (path === '/students') {
    const all = [{ id: 's1', fullName: 'Sardor Abrorov', email: null }]
    return { data: { data: all.filter((s) => s.fullName.toLowerCase().includes(q)), pageInfo: { nextCursor: null } } }
  }
  if (path === '/library') {
    const all = [{ id: 'L1', type: 'LESSON_PLAN', title: 'Algebra: kvadrat tenglamalar', subject: 'Algebra' }]
    return { data: { items: all.filter((m) => m.title.toLowerCase().includes(q)), nextCursor: null } }
  }
  return { data: null }
}

function renderSearch(ref?: React.Ref<SearchFieldHandle>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={{ nav: navMessages }}>
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
  render(<SearchField ref={ref} />, { wrapper: Wrapper })
  return screen.getByRole('combobox', { name: 'Search' })
}

const serverCalls = (path: string) => apiGet.mock.calls.filter(([p]) => p === path)

beforeEach(() => {
  push.mockReset()
  apiGet.mockReset()
  apiGet.mockImplementation(async (path: string, init?: Init) => respond(path, init))
})

afterEach(() => cleanup())

describe('SearchField', () => {
  it('is a closed combobox until it is focused', () => {
    const input = renderSearch()
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    // Nothing is fetched for a search nobody opened.
    expect(apiGet).not.toHaveBeenCalled()
  })

  it('suggests quick actions and the teacher’s classes, in school order', async () => {
    const input = renderSearch()
    fireEvent.focus(input)

    const list = screen.getByRole('listbox')
    expect(input).toHaveAttribute('aria-expanded', 'true')
    const actions = within(screen.getByRole('group', { name: 'Quick actions' })).getAllByRole('option')
    expect(actions.map((option) => option.textContent)).toEqual([
      'Create a lesson plan',
      'Prepare a material',
      'Enter grades',
      'Record a lesson',
    ])

    const classes = await within(list).findByRole('group', { name: 'Your classes' })
    const names = within(classes).getAllByRole('option').map((option) => option.textContent)
    expect(names).toEqual(['9-AAlgebra · 28 students', '10-AMatematika · 30 students'])
  })

  it('finds pages as you type and opens the highlighted one on Enter', () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'libr' } })

    const option = screen.getByRole('option', { name: 'Library' })
    expect(option).toHaveAttribute('aria-selected', 'true')
    expect(input).toHaveAttribute('aria-activedescendant', option.id)

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(push).toHaveBeenCalledWith('/app/library')
    expect(input).toHaveValue('')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('moves the highlight with the arrow keys, wrapping at the ends', () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'set' } })

    const options = screen.getAllByRole('option')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(options[options.length - 1]).toHaveAttribute('aria-selected', 'true')
  })

  it('clears on the first Escape and closes on the second', () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'grades' } })

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input).toHaveValue('')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('says so when nothing matches', async () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'zzqx' } })
    expect(await screen.findByText('Nothing found for “zzqx”')).toBeInTheDocument()
  })

  it('searches students and materials on the server from two letters, and links to each', async () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 's' } })
    // One letter never reaches the server.
    await new Promise((resolve) => setTimeout(resolve, 350))
    expect(serverCalls('/students')).toHaveLength(0)

    fireEvent.change(input, { target: { value: 'sar' } })
    const student = await screen.findByRole('option', { name: /Sardor Abrorov/ })
    expect(serverCalls('/students').at(-1)?.[1]).toEqual({ params: { query: { q: 'sar', limit: 5 } } })

    fireEvent.click(student)
    expect(push).toHaveBeenCalledWith('/app/students/s1')
  })

  it('opens a material on its own page', async () => {
    const input = renderSearch()
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'algebra' } })

    // The class matches at once (from the cache); the lesson plan follows.
    expect(await screen.findByRole('option', { name: /9-A/ })).toBeInTheDocument()
    const material = await screen.findByRole('option', { name: /kvadrat tenglamalar/ })
    expect(material).toHaveTextContent('Lesson plan · Algebra')
    fireEvent.click(material)
    expect(push).toHaveBeenCalledWith('/app/library/lessons/L1')
  })

  it('takes the cursor, with text, when asked from the keyboard shortcut', async () => {
    const ref = createRef<SearchFieldHandle>()
    const input = renderSearch(ref)
    act(() => ref.current?.focus('9-a'))
    expect(input).toHaveFocus()
    expect(input).toHaveValue('9-a')
    expect(await screen.findByRole('option', { name: /9-A/ })).toBeInTheDocument()
  })
})
