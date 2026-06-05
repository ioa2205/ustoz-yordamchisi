import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import type { ColumnDef } from '@tanstack/react-table'
import {
  AppButton,
  AppFormField,
  DataTable,
  ErrorState,
  RiskBadge,
  TooltipProvider,
} from '@app/ui'

/**
 * Design-system component tests for @app/ui. These components are purely
 * presentational (no next-intl / API), so each test renders the component and
 * asserts observable behaviour: rendered text/roles, ARIA, and click handlers.
 */

describe('AppButton', () => {
  it('renders children and fires onClick', () => {
    const onClick = vi.fn()
    render(<AppButton onClick={onClick}>Save</AppButton>)
    const btn = screen.getByRole('button', { name: 'Save' })
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('maps intent -> button variant class', () => {
    // intent=danger -> destructive variant
    const { rerender } = render(<AppButton intent="danger">Delete</AppButton>)
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('bg-destructive')

    // intent=secondary -> secondary variant
    rerender(<AppButton intent="secondary">Cancel</AppButton>)
    expect(screen.getByRole('button', { name: 'Cancel' }).className).toContain('bg-secondary')

    // intent=quiet -> ghost variant (no solid bg; ghost only adds hover styles)
    rerender(<AppButton intent="quiet">Quiet</AppButton>)
    const quiet = screen.getByRole('button', { name: 'Quiet' }).className
    expect(quiet).not.toContain('bg-primary')
    expect(quiet).not.toContain('bg-secondary')
    expect(quiet).not.toContain('bg-destructive')

    // default (no intent) -> default variant
    rerender(<AppButton>Default</AppButton>)
    expect(screen.getByRole('button', { name: 'Default' }).className).toContain('bg-primary')
  })

  it('an explicit variant prop overrides intent mapping', () => {
    render(
      <AppButton intent="danger" variant="secondary">
        Override
      </AppButton>,
    )
    const cls = screen.getByRole('button', { name: 'Override' }).className
    expect(cls).toContain('bg-secondary')
    expect(cls).not.toContain('bg-destructive')
  })

  it('renders iconStart and iconEnd slots alongside the label', () => {
    render(
      <AppButton
        iconStart={<span data-testid="icon-start">S</span>}
        iconEnd={<span data-testid="icon-end">E</span>}
      >
        Labelled
      </AppButton>,
    )
    expect(screen.getByTestId('icon-start')).toBeInTheDocument()
    expect(screen.getByTestId('icon-end')).toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveTextContent('Labelled')
  })
})

describe('AppFormField', () => {
  it('renders the label and associates it with the control via htmlFor/id', () => {
    render(
      <AppFormField id="email" label="Email">
        <input id="email" />
      </AppFormField>,
    )
    const label = screen.getByText('Email')
    expect(label).toHaveAttribute('for', 'email')
  })

  it('shows a required marker when required', () => {
    const { container } = render(
      <AppFormField id="name" label="Name" required>
        <input id="name" />
      </AppFormField>,
    )
    // The asterisk lives in a span next to the label text.
    expect(container.textContent).toContain('*')
  })

  it('renders the error with role=alert and hides helper text when an error is present', () => {
    render(
      <AppFormField id="pw" label="Password" error="Too short" helperText="At least 8 chars">
        <input id="pw" />
      </AppFormField>,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Too short')
    // helper text is suppressed while an error is shown
    expect(screen.queryByText('At least 8 chars')).not.toBeInTheDocument()
  })

  it('renders helper text when there is no error and no alert role', () => {
    render(
      <AppFormField id="bio" label="Bio" helperText="Optional">
        <input id="bio" />
      </AppFormField>,
    )
    expect(screen.getByText('Optional')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('DataTable', () => {
  type Row = { id: string; name: string }
  const columns: ColumnDef<Row>[] = [
    { accessorKey: 'name', header: 'Name' },
  ]

  it('renders a row per data item with cell values', () => {
    const data: Row[] = [
      { id: '1', name: 'Alpha' },
      { id: '2', name: 'Beta' },
    ]
    render(<DataTable columns={columns} data={data} />)
    expect(screen.getByText('Name')).toBeInTheDocument() // header
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    // header row + 2 body rows
    expect(screen.getAllByRole('row')).toHaveLength(3)
  })

  it('renders the empty state when data is empty', () => {
    render(<DataTable columns={columns} data={[]} emptyLabel="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('uses the default empty label when none is provided', () => {
    render(<DataTable columns={columns} data={[]} />)
    expect(screen.getByText('No results.')).toBeInTheDocument()
  })
})

describe('ErrorState', () => {
  it('renders title and description', () => {
    render(<ErrorState title="Something broke" description="Please try again later" />)
    expect(screen.getByRole('heading', { name: 'Something broke' })).toBeInTheDocument()
    expect(screen.getByText('Please try again later')).toBeInTheDocument()
  })

  it('renders a retry button that calls onRetry', () => {
    const onRetry = vi.fn()
    render(<ErrorState title="Boom" onRetry={onRetry} retryLabel="Try again" />)
    const btn = screen.getByRole('button', { name: 'Try again' })
    fireEvent.click(btn)
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('omits the retry button when no onRetry is given', () => {
    render(<ErrorState title="No retry" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('renders the reference string when provided', () => {
    render(<ErrorState title="Failed" reference="req-123" />)
    expect(screen.getByText(/req-123/)).toBeInTheDocument()
  })
})

describe('RiskBadge', () => {
  it('renders the raw level when no label is provided', () => {
    const { container } = render(<RiskBadge level="HIGH" />)
    const pill = container.querySelector('[data-risk-level]')
    expect(pill).not.toBeNull()
    expect(pill).toHaveAttribute('data-risk-level', 'HIGH')
    expect(pill).toHaveTextContent('HIGH')
  })

  it('prefers a localized label over the raw level', () => {
    render(<RiskBadge level="MEDIUM" label="Medium risk" />)
    expect(screen.getByText('Medium risk')).toBeInTheDocument()
    expect(screen.queryByText('MEDIUM')).not.toBeInTheDocument()
  })

  it('shows the rounded composite score next to the level', () => {
    const { container } = render(<RiskBadge level="LOW" score={72.6} />)
    const pill = container.querySelector('[data-risk-level]')!
    expect(pill.textContent).toContain('73')
  })

  it('omits the score when score is null or undefined', () => {
    const { container, rerender } = render(<RiskBadge level="LOW" score={null} />)
    let pill = container.querySelector('[data-risk-level]')!
    expect(pill.textContent).toBe('LOW')
    rerender(<RiskBadge level="LOW" />)
    pill = container.querySelector('[data-risk-level]')!
    expect(pill.textContent).toBe('LOW')
  })

  it('applies the per-level colour class for CRITICAL (ring) vs LOW (success)', () => {
    const { container, rerender } = render(<RiskBadge level="CRITICAL" />)
    let pill = container.querySelector('[data-risk-level]')!
    expect(pill.className).toContain('ring-2')
    rerender(<RiskBadge level="LOW" />)
    pill = container.querySelector('[data-risk-level]')!
    expect(pill.className).toContain('bg-success')
    expect(pill.className).not.toContain('ring-2')
  })

  it('applies the small-size padding/text classes when size="sm"', () => {
    const { container } = render(<RiskBadge level="LOW" size="sm" />)
    const pill = container.querySelector('[data-risk-level]')!
    expect(pill.className).toContain('text-[10px]')
  })

  it('uses the medium-size classes by default', () => {
    const { container } = render(<RiskBadge level="LOW" />)
    const pill = container.querySelector('[data-risk-level]')!
    expect(pill.className).toContain('text-xs')
    expect(pill.className).not.toContain('text-[10px]')
  })

  it('renders inside a tooltip trigger when subScores are provided', () => {
    const { container } = render(
      <TooltipProvider>
        <RiskBadge
          level="HIGH"
          tooltipTitle="Risk breakdown"
          subScores={[{ label: 'Attendance', value: 40 }]}
        />
      </TooltipProvider>,
    )
    // The pill becomes a tooltip trigger (asChild) and gains a data-state attr.
    const pill = container.querySelector('[data-risk-level]')!
    expect(pill).toHaveAttribute('data-state')
    expect(pill).toHaveTextContent('HIGH')
  })

  describe('pulse-on-level-change', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('adds animate-pulse on level change then clears it after the timeout', () => {
      const { container, rerender } = render(<RiskBadge level="LOW" />)
      let pill = container.querySelector('[data-risk-level]')!
      // No pulse on initial mount (prevLevel === level).
      expect(pill.className).not.toContain('animate-pulse')

      // Change level -> effect sets pulse=true.
      act(() => {
        rerender(<RiskBadge level="HIGH" />)
      })
      pill = container.querySelector('[data-risk-level]')!
      expect(pill.className).toContain('animate-pulse')

      // After the 900ms timeout the pulse clears.
      act(() => {
        vi.advanceTimersByTime(900)
      })
      pill = container.querySelector('[data-risk-level]')!
      expect(pill.className).not.toContain('animate-pulse')
    })
  })
})
