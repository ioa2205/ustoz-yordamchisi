import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, fireEvent, waitFor, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import calendarMessages from '../../messages/en/calendar.json'
import { dayKey } from '@/features/calendar/event-style'

// One LESSON event on the 15th of the current month.
const anchor = new Date()
const eventDay = new Date(anchor.getFullYear(), anchor.getMonth(), 15, 10, 0, 0, 0)
const EVENT = {
  id: 'evt-1',
  title: 'Algebra review',
  description: null,
  location: null,
  type: 'LESSON' as const,
  startsAt: eventDay.toISOString(),
  endsAt: new Date(eventDay.getTime() + 3_600_000).toISOString(),
  allDay: false,
  categoryId: null,
  classroomId: null,
  lessonPlanId: null,
  seriesId: null,
  lessonPlan: null,
}

const patchSpy = vi.fn(() => Promise.resolve({ data: EVENT, response: { ok: true, status: 200 } }))

vi.mock('@/lib/api/client', () => ({
  api: {
    GET: vi.fn(() => Promise.resolve({ data: { items: [EVENT] }, response: { ok: true, status: 200 } })),
    POST: vi.fn(() => Promise.resolve({ data: {}, response: { ok: true, status: 200 } })),
    PATCH: (...args: unknown[]) => patchSpy(...args),
    DELETE: vi.fn(() => Promise.resolve({ data: { status: 'ok' }, response: { ok: true, status: 200 } })),
  },
  call: async (p: Promise<{ data: unknown }>) => (await p).data,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

// Imported after the mocks above so it picks up the mocked api client.
import { CalendarBoard } from '@/features/calendar/CalendarBoard'

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={{ calendar: calendarMessages }}>
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>
  )
}

describe('Calendar drag-and-drop', () => {
  beforeEach(() => patchSpy.mockClear())

  it('issues a PATCH when an event is dragged to a new day', async () => {
    render(
      <Wrapper>
        <CalendarBoard initialView="month" />
      </Wrapper>,
    )

    // The event chip renders once the (mocked) query resolves.
    const chip = await screen.findByTestId('cal-event-evt-1')

    // Drag it onto a different day in the same month grid.
    const targetDay = new Date(anchor.getFullYear(), anchor.getMonth(), 20)
    const targetCell = screen.getByTestId(`cal-day-${dayKey(targetDay)}`)

    fireEvent.dragStart(chip)
    fireEvent.drop(targetCell)

    await waitFor(() => expect(patchSpy).toHaveBeenCalledTimes(1))
    // The PATCH targets the dragged event's id.
    const [, options] = patchSpy.mock.calls[0] as [string, { params: { path: { id: string } } }]
    expect(options.params.path.id).toBe('evt-1')
  })
})
