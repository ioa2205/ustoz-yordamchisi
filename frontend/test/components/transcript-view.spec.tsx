import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render as rtlRender, screen, fireEvent } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactElement } from 'react'
import scribeMessages from '../../messages/en/scribe.json'
import type { TranscriptEntry } from '@/features/scribe/types'

// TranscriptView reads its default empty / bookmark strings via
// `useTranslations('scribe')`, so every render needs the intl context. The
// asserted English text below matches messages/en/scribe.json exactly.
function render(ui: ReactElement) {
  return rtlRender(
    <NextIntlClientProvider locale="en" messages={{ scribe: scribeMessages }}>
      {ui}
    </NextIntlClientProvider>,
  )
}

// ── Mock the zustand store ───────────────────────────────────────────────────
// TranscriptView reads only `s.transcript` via a selector, so we back the mock
// with a mutable state object and run the caller's selector against it. This
// keeps the component's `useScribeStore((s) => s.transcript)` call intact while
// letting each test drive the transcript contents deterministically.
const storeState: { transcript: TranscriptEntry[] } = { transcript: [] }

vi.mock('@/features/scribe/scribe-store', () => ({
  useScribeStore: <T,>(selector: (s: { transcript: TranscriptEntry[] }) => T): T => selector(storeState),
}))

// Imported after the mock so it resolves the mocked store.
import { TranscriptView } from '@/features/scribe/TranscriptView'

function setTranscript(entries: TranscriptEntry[]): void {
  storeState.transcript = entries
}

function entry(overrides: Partial<TranscriptEntry> = {}): TranscriptEntry {
  return {
    sequence: 0,
    text: 'Hello class.',
    isFinal: true,
    startMs: 0,
    endMs: 2000,
    speakerLabel: 'Teacher',
    ...overrides,
  }
}

beforeEach(() => {
  setTranscript([])
})

describe('TranscriptView', () => {
  describe('empty state', () => {
    it('shows the default empty label when the transcript is empty', () => {
      setTranscript([])
      render(<TranscriptView />)
      expect(screen.getByText('Transcript will appear here as you speak.')).toBeInTheDocument()
      // No list rendered while empty.
      expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    })

    it('shows a custom empty label when provided', () => {
      setTranscript([])
      render(<TranscriptView emptyLabel="Nothing yet" />)
      expect(screen.getByText('Nothing yet')).toBeInTheDocument()
    })
  })

  describe('entries', () => {
    it('renders one row per transcript entry with text and speaker label', () => {
      setTranscript([
        entry({ sequence: 0, text: 'Today we cover fractions.', speakerLabel: 'Teacher' }),
        entry({ sequence: 1, text: 'Can you repeat that?', speakerLabel: 'Student', startMs: 65000 }),
      ])
      render(<TranscriptView />)

      const rows = screen.getAllByRole('listitem')
      expect(rows).toHaveLength(2)

      expect(screen.getByText('Today we cover fractions.')).toBeInTheDocument()
      expect(screen.getByText('Can you repeat that?')).toBeInTheDocument()
      // Speaker labels render with a trailing colon.
      expect(screen.getByText('Teacher:')).toBeInTheDocument()
      expect(screen.getByText('Student:')).toBeInTheDocument()
    })

    it('omits the speaker label when it is missing or "unknown"', () => {
      setTranscript([
        entry({ sequence: 0, text: 'No speaker here.', speakerLabel: 'unknown' }),
        entry({ sequence: 1, text: 'Blank speaker.', speakerLabel: '' }),
      ])
      render(<TranscriptView />)

      expect(screen.getByText('No speaker here.')).toBeInTheDocument()
      expect(screen.getByText('Blank speaker.')).toBeInTheDocument()
      // "unknown" must not be surfaced as a label.
      expect(screen.queryByText('unknown:')).not.toBeInTheDocument()
      expect(screen.queryByText(':')).not.toBeInTheDocument()
    })
  })

  describe('time formatting (ms -> M:SS)', () => {
    it('formats start times as minutes:seconds with zero-padded seconds', () => {
      setTranscript([
        entry({ sequence: 0, text: 'a', startMs: 0 }), // 0:00
        entry({ sequence: 1, text: 'b', startMs: 5000 }), // 0:05
        entry({ sequence: 2, text: 'c', startMs: 65000 }), // 1:05
        entry({ sequence: 3, text: 'd', startMs: 605000 }), // 10:05
      ])
      render(<TranscriptView />)

      expect(screen.getByText('0:00')).toBeInTheDocument()
      expect(screen.getByText('0:05')).toBeInTheDocument()
      expect(screen.getByText('1:05')).toBeInTheDocument()
      expect(screen.getByText('10:05')).toBeInTheDocument()
    })

    it('floors sub-second remainders rather than rounding up', () => {
      setTranscript([entry({ sequence: 0, text: 'a', startMs: 1999 })]) // -> 0:01
      render(<TranscriptView />)
      expect(screen.getByText('0:01')).toBeInTheDocument()
    })
  })

  describe('bookmark button', () => {
    it('disables the row button and omits the title when onBookmarkAt is not provided', () => {
      setTranscript([entry({ sequence: 0, text: 'a', startMs: 4000 })])
      render(<TranscriptView />)

      const button = screen.getByRole('button')
      expect(button).toBeDisabled()
      expect(button).not.toHaveAttribute('title')
    })

    it('enables the row button and exposes a bookmark title when onBookmarkAt is provided', () => {
      setTranscript([entry({ sequence: 0, text: 'a', startMs: 4000 })])
      render(<TranscriptView onBookmarkAt={vi.fn()} />)

      const button = screen.getByRole('button')
      expect(button).toBeEnabled()
      expect(button).toHaveAttribute('title', 'Bookmark this moment')
    })

    it('calls onBookmarkAt with the entry start time in seconds when clicked', () => {
      const onBookmarkAt = vi.fn()
      setTranscript([entry({ sequence: 0, text: 'a', startMs: 4000 })]) // 4000ms -> 4s
      render(<TranscriptView onBookmarkAt={onBookmarkAt} />)

      fireEvent.click(screen.getByRole('button'))
      expect(onBookmarkAt).toHaveBeenCalledTimes(1)
      expect(onBookmarkAt).toHaveBeenCalledWith(4)
    })

    it('does not throw when a disabled row is clicked without onBookmarkAt', () => {
      setTranscript([entry({ sequence: 0, text: 'a' })])
      render(<TranscriptView />)
      // A disabled button swallows the click; assert no error is raised.
      expect(() => fireEvent.click(screen.getByRole('button'))).not.toThrow()
    })
  })
})
