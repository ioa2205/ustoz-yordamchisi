import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import type { WeekView as WeekViewKind } from '@/lib/routes'
import { ClientMessages, SURFACE_BASE_MESSAGES } from '@/components/i18n/ClientMessages'
import { WeekView } from '@/surfaces/week/WeekView'
import { isValidDateKey } from '@/surfaces/week/week-model'

const WEEK_MESSAGES = [...SURFACE_BASE_MESSAGES, 'app.week'] as const

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.shell.nav')
  return { title: t('week') }
}

const VALID_VIEWS = new Set<WeekViewKind>(['week', 'day', 'month', 'list'])

type SearchParams = Promise<{
  view?: string | string[]
  date?: string | string[]
  event?: string | string[]
}>

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Week planner (`/app/week`). Reads optional `view`, `date` (`YYYY-MM-DD`),
 * and `event` query params. Default phone view and current date resolve after
 * mount via `useNow()` so UTC servers never disagree with UTC+5 browsers.
 */
export default async function WeekPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const rawView = firstParam(sp.view)
  const rawDate = firstParam(sp.date)
  const rawEvent = firstParam(sp.event)

  const initialView =
    rawView && VALID_VIEWS.has(rawView as WeekViewKind)
      ? (rawView as WeekViewKind)
      : undefined
  const initialDate = isValidDateKey(rawDate) ? rawDate : undefined
  const initialEventId = rawEvent?.trim() || undefined

  return (
    <ClientMessages only={WEEK_MESSAGES}>
      <WeekView
        initialView={initialView}
        initialDate={initialDate}
        initialEventId={initialEventId}
      />
    </ClientMessages>
  )
}
