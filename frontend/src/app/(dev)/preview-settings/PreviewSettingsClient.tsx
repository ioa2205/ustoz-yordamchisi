'use client'

import { Suspense, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { GoogleCalendarStatus, ProfileResponse } from '@app/types'
import { PageContainer, PageHeader, TooltipProvider, cn } from '@app/ui'
import { Reveal } from '@/lib/motion'
import { SettingsNav } from '@/components/settings/SettingsNav'
import { SettingsPageShell } from '@/components/settings/SettingsCard'
import { ProfileSettingsForm } from '@/components/settings/ProfileSettingsForm'
import { AppearanceSettings } from '@/components/settings/AppearanceSettings'
import { NotificationsSettings } from '@/components/settings/NotificationsSettings'
import { SecuritySettings } from '@/components/settings/SecuritySettings'
import { IntegrationsSettings } from '@/components/settings/IntegrationsSettings'
import { GoogleCalendarSettings } from '@/components/settings/GoogleCalendarSettings'

const VIEWS = [
  { key: 'profile', title: 'profileTitle', desc: 'profileDescription' },
  { key: 'appearance', title: 'appearanceTitle', desc: 'appearanceDescription' },
  { key: 'notifications', title: 'notificationsTitle', desc: 'notificationsDescription' },
  { key: 'security', title: 'securityTitle', desc: 'securityDescription' },
  { key: 'integrations', title: 'integrationsTitle', desc: 'integrationsDescription' },
  { key: 'google-calendar', title: 'googleCalendar.title', desc: 'integrationsDescription' },
] as const

type PreviewView = (typeof VIEWS)[number]['key']

function seedClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        gcTime: Infinity,
      },
    },
  })

  const profile = {
    id: 'preview',
    fullName: 'Akmaljon Mo‘minov',
    email: 'teacher@school.uz',
    schoolName: 'School 24, Tashkent',
    subject: 'Mathematics',
    experienceYears: 8,
    bio: 'Algebra and geometry teacher focused on real-world problem solving.',
  } as unknown as ProfileResponse
  client.setQueryData(['me', 'profile'], profile)

  const gcStatus: GoogleCalendarStatus = {
    configured: true,
    connected: true,
    integration: {
      id: 'gc1',
      provider: 'GOOGLE_CALENDAR',
      externalId: 'teacher@school.uz',
      isConnected: true,
      lastSyncAt: '2026-06-06T08:30:00.000Z',
      createdAt: '2026-05-01T00:00:00.000Z',
      updatedAt: '2026-06-06T08:30:00.000Z',
    },
  }
  client.setQueryData(['integrations', 'google-calendar', 'status'], gcStatus)

  return client
}

export function PreviewSettingsClient({ view }: { view: string }) {
  const [client] = useState(seedClient)
  const [active, setActive] = useState<PreviewView>(
    (VIEWS.some((v) => v.key === view) ? view : 'profile') as PreviewView,
  )

  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-secondary/40 px-4 py-2">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setActive(v.key)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium capitalize',
                active === v.key ? 'bg-foreground text-background' : 'text-muted-foreground',
              )}
            >
              {v.key.replace('-', ' ')}
            </button>
          ))}
        </div>
        <SettingsShell active={active} />
      </TooltipProvider>
    </QueryClientProvider>
  )
}

function SettingsShell({ active }: { active: PreviewView }) {
  const t = useTranslations('settings')
  const meta = VIEWS.find((v) => v.key === active)!
  const navPath = active === 'google-calendar' ? '/settings/integrations' : `/settings/${active}`

  return (
    <PageContainer className="gap-8">
      <Reveal>
        <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('subtitle')} />
      </Reveal>
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <SettingsNav activePathname={navPath} />
        <div className="min-w-0">
          <SettingsPageShell title={t(meta.title)} description={t(meta.desc)}>
            {active === 'profile' ? <ProfileSettingsForm initialName="Akmaljon Mo‘minov" /> : null}
            {active === 'appearance' ? <AppearanceSettings /> : null}
            {active === 'notifications' ? <NotificationsSettings /> : null}
            {active === 'security' ? <SecuritySettings /> : null}
            {active === 'integrations' ? <IntegrationsSettings /> : null}
            {active === 'google-calendar' ? (
              <Suspense fallback={null}>
                <GoogleCalendarSettings />
              </Suspense>
            ) : null}
          </SettingsPageShell>
        </div>
      </div>
    </PageContainer>
  )
}
