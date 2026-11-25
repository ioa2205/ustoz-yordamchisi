import { useId, type ReactNode } from 'react'
import { Card, CardHead } from '@/components/desk'

export function SettingsCard({
  title,
  sub,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  return (
    <Card as="section" className="yd-settings-card" aria-labelledby={id}>
      <CardHead title={title} sub={sub} titleId={id} />
      {children}
    </Card>
  )
}
