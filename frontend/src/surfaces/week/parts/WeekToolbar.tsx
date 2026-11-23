'use client'

import { useId } from 'react'
import Link from 'next/link'
import {
  CalendarCog,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { GoogleCalendarStatus } from '@app/types'
import { Button, IconButton, Popover, Segmented, Switch } from '@/components/desk'
import { daysFromToday, formatDayMonth, formatLongDate, formatMonth, formatTime } from '@/lib/dates'
import { routes, type WeekView } from '@/lib/routes'
import { addDaysToKey, parseLocalDate } from '../week-model'

export interface WeekToolbarProps {
  view: WeekView
  date: string
  periodReady?: boolean | undefined
  days: string[]
  showSunday: boolean
  isEmpty: boolean
  googleStatus: GoogleCalendarStatus | undefined
  syncingGoogle: boolean
  onViewChange: (view: WeekView) => void
  onStep: (dir: -1 | 1) => void
  onToday: () => void
  onToggleSunday: (show: boolean) => void
  onSyncGoogle: () => void
  onOpenSetup: () => void
  onOpenCreate: () => void
}

function shortMonth(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'short' })
    .format(date)
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
}

function formatDateRange(start: Date, end: Date, locale: string): string {
  if (locale === 'uz' || locale.startsWith('uz-')) {
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      return `${start.getDate()}–${formatDayMonth(end, locale)}`
    }
    return `${formatDayMonth(start, locale)} – ${formatDayMonth(end, locale)}`
  }
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
  if (locale === 'en' || locale.startsWith('en-')) {
    if (sameMonth) {
      return `${shortMonth(start, locale)} ${start.getDate()}–${end.getDate()}`
    }
    return `${shortMonth(start, locale)} ${start.getDate()} – ${shortMonth(end, locale)} ${end.getDate()}`
  }
  if (sameMonth) {
    return `${start.getDate()}–${end.getDate()} ${shortMonth(end, locale)}`
  }
  return `${start.getDate()} ${shortMonth(start, locale)} – ${end.getDate()} ${shortMonth(end, locale)}`
}

function formatPeriodLabel(
  view: WeekView,
  date: string,
  days: string[],
  locale: string,
): string {
  if (view === 'day') {
    const d = parseLocalDate(date)
    return Number.isNaN(d.getTime()) ? date : formatLongDate(d, locale)
  }
  if (view === 'month') {
    const d = parseLocalDate(date)
    return Number.isNaN(d.getTime()) ? date : formatMonth(d, locale, true)
  }
  if (view === 'list') {
    const startKey = days[0] ?? date
    const endKey = addDaysToKey(startKey, 27)
    const start = parseLocalDate(startKey)
    const end = parseLocalDate(endKey)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return date
    return formatDateRange(start, end, locale)
  }
  const firstKey = days[0] ?? date
  const lastKey = days[days.length - 1] ?? date
  const start = parseLocalDate(firstKey)
  const end = parseLocalDate(lastKey)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return date
  return formatDateRange(start, end, locale)
}

export function WeekToolbar({
  view,
  date,
  periodReady = true,
  days,
  showSunday,
  isEmpty,
  googleStatus,
  syncingGoogle,
  onViewChange,
  onStep,
  onToday,
  onToggleSunday,
  onSyncGoogle,
  onOpenSetup,
  onOpenCreate,
}: WeekToolbarProps) {
  const t = useTranslations('app')
  const locale = useLocale()
  const switchId = useId()
  const periodLabel = periodReady ? formatPeriodLabel(view, date, days, locale) : null

  const viewOptions: Array<{ value: WeekView; label: string }> = [
    { value: 'week', label: t('week.views.week') },
    { value: 'day', label: t('week.views.day') },
    { value: 'month', label: t('week.views.month') },
    { value: 'list', label: t('week.views.list') },
  ]

  const isGoogleConnected = Boolean(googleStatus?.configured && googleStatus?.connected)
  const lastSync = googleStatus?.integration?.lastSyncAt
    ? new Date(googleStatus.integration.lastSyncAt)
    : null
  const syncedWhen =
    lastSync && !Number.isNaN(lastSync.getTime())
      ? daysFromToday(lastSync) === 0
        ? formatTime(lastSync, locale)
        : formatDayMonth(lastSync, locale)
      : null

  return (
    <header className="yd-week-head">
      <div className="yd-week-head-top">
        <h1 className="yd-week-title">
          {t('week.title')}
          {periodLabel ? (
            <>
              {' '}
              <span className="yd-soft">{periodLabel}</span>
            </>
          ) : null}
        </h1>

        <div className="yd-week-head-actions">
          {isGoogleConnected ? (
            <button
              type="button"
              className="yd-week-google"
              onClick={onSyncGoogle}
              disabled={syncingGoogle}
              title={t('week.google.syncNow')}
            >
              {syncingGoogle ? (
                <Loader2 size={14} strokeWidth={2} className="yd-spin" aria-hidden="true" />
              ) : (
                <Check size={14} strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {syncingGoogle
                  ? t('week.google.syncing')
                  : syncedWhen
                    ? t('week.google.syncedAt', { time: syncedWhen })
                    : t('week.google.synced')}
              </span>
            </button>
          ) : (
            <Link href={routes.googleCalendar()} className="yd-week-google">
              <span className="yd-week-g" aria-hidden="true">
                G
              </span>
              <span>
                {googleStatus?.configured
                  ? t('week.google.connect')
                  : t('week.google.configure')}
              </span>
            </Link>
          )}

          <Button
            tone="quiet"
            icon={<CalendarCog size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenSetup}
          >
            {t('week.actions.setupTimetable')}
          </Button>

          <Button
            tone={isEmpty ? 'quiet' : 'primary'}
            icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenCreate}
          >
            {t('week.actions.addEvent')}
          </Button>
        </div>
      </div>

      <div className="yd-week-controls">
        <div className="yd-week-nav">
          <IconButton
            tone="quiet"
            label={t('week.nav.prev')}
            icon={<ChevronLeft size={18} strokeWidth={1.75} />}
            onClick={() => onStep(-1)}
          />
          <Button tone="quiet" size="sm" onClick={onToday}>
            {t('week.nav.today')}
          </Button>
          <IconButton
            tone="quiet"
            label={t('week.nav.next')}
            icon={<ChevronRight size={18} strokeWidth={1.75} />}
            onClick={() => onStep(1)}
          />
        </div>

        <div className="yd-week-view-group">
          <Segmented
            label={t('week.views.label')}
            value={view}
            onChange={onViewChange}
            options={viewOptions}
          />
          <Popover
            align="end"
            label={t('week.options.label')}
            trigger={
              <IconButton
                tone="quiet"
                label={t('week.options.label')}
                icon={<SlidersHorizontal size={17} strokeWidth={1.75} />}
              />
            }
          >
            <div className="yd-week-options">
              <label className="yd-week-option-row" htmlFor={switchId}>
                <span>{t('week.options.showSunday')}</span>
                <Switch
                  id={switchId}
                  checked={showSunday}
                  onCheckedChange={onToggleSunday}
                />
              </label>
            </div>
          </Popover>
        </div>
      </div>
    </header>
  )
}
