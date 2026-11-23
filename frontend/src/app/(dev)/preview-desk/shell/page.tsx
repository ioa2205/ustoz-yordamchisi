import { notFound } from 'next/navigation'
import { Card, CardHead, Chip, PageHead } from '@/components/desk'
import { PreviewFrame, type ShellPreviewState } from '../PreviewFrame'

const STATES: readonly ShellPreviewState[] = ['default', 'hub', 'create', 'notifications', 'account']

export const metadata = { robots: { index: false, follow: false } }

/**
 * Fixture preview of the desk shell.
 * `?state=` takes `default`, `hub` (open, with results), `create`,
 * `notifications` or `account`.
 */
export default async function ShellPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { state } = await searchParams
  const current = STATES.find((item) => item === state) ?? 'default'

  return (
    <PreviewFrame key={current} state={current as ShellPreviewState}>
      <div className="yd-page-state">
        <PageHead title="Good afternoon," soft="Madina" sub="Today is Monday, 23 November. Two lessons left." />
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHead title="9-A · Mathematics" sub="14:40 – 15:25" actions={<Chip tone="sky">Next</Chip>} />
            <p style={{ margin: 0 }}>Quadratic equations, lesson 4. The plan is ready to review.</p>
          </Card>
          <Card>
            <CardHead title="7-B · Physics" sub="15:35 – 16:20" actions={<Chip>Not prepared</Chip>} />
            <p style={{ margin: 0 }}>Mass and weight. No plan yet.</p>
          </Card>
        </div>
      </div>
    </PreviewFrame>
  )
}
