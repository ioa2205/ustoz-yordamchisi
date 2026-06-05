import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, PageContainer, PageHeader } from '@app/ui'
import { SettingsNav } from './SettingsNav'

export function SettingsPageShell({
  title,
  description,
  eyebrow,
  children,
}: {
  title: string
  description: string
  /** Stable section label shown as the mono eyebrow (e.g. "Settings"). */
  eyebrow?: string
  children: ReactNode
}) {
  return (
    <PageContainer>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <SettingsNav />
      {children}
    </PageContainer>
  )
}

export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
