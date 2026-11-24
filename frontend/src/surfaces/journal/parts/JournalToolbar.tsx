'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Keyboard,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'
import {
  Button,
  Chip,
  Field,
  IconButton,
  Input,
  Popover,
  SaveState,
  Segmented,
  type SaveStatus,
} from '@/components/desk'
import type { DayAttendance } from '@/features/attendance/hooks'
import type { HeatmapThresholds } from '@/features/grades/gradebook-compute'
import { formatDayMonth, formatLongDate, formatMonth } from '@/lib/dates'
import type { JournalView as JournalMode } from '@/lib/routes'
import {
  dateFromIsoDay,
  isoDayFromDate,
  isIsoDay,
  shiftIsoDay,
  type AttendanceCounts,
  type LessonDatePick,
} from '../journal-keys'

const cap = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

export function JournalToolbar({
  mode,
  onModeChange,
  // Attendance props
  date,
  todayKey,
  onDateChange,
  month,
  monthOpen,
  onMonthOpenChange,
  onMonthChange,
  monthlyData,
  lessonPicks,
  attendanceCounts,
  attendanceSaveStatus,
  attendanceDisabled,
  onMarkAllPresent,
  // Marks props
  classAverage,
  assignmentsCount,
  flaggedCount,
  hiddenCount,
  onShowAllColumns,
  thresholds,
  onThresholdsChange,
  onOpenShortcuts,
  onOpenAddColumn,
}: {
  mode: JournalMode
  onModeChange: (next: JournalMode) => void
  date: string
  todayKey: string | null
  onDateChange: (nextDate: string) => void
  month: string
  monthOpen: boolean
  onMonthOpenChange: (open: boolean) => void
  onMonthChange: (nextMonth: string) => void
  monthlyData: Record<string, DayAttendance> | undefined
  lessonPicks: LessonDatePick[]
  attendanceCounts: AttendanceCounts
  attendanceSaveStatus: SaveStatus
  attendanceDisabled: boolean
  onMarkAllPresent: () => void
  classAverage: number | null
  assignmentsCount: number
  flaggedCount: number
  hiddenCount: number
  onShowAllColumns: () => void
  thresholds: HeatmapThresholds
  onThresholdsChange: (next: HeatmapThresholds) => void
  onOpenShortcuts: () => void
  onOpenAddColumn: () => void
}) {
  const t = useTranslations('app')
  const common = useTranslations('common')
  const locale = useLocale()
  const [thresholdsOpen, setThresholdsOpen] = useState(false)

  const validDate = isIsoDay(date)
  const dateLabel = validDate ? cap(formatLongDate(dateFromIsoDay(date), locale)) : '—'

  return (
    <div className="yd-j-toolbar">
      <div className="yd-j-toolbar-top">
        <Segmented<JournalMode>
          label={t('journal.modeLabel')}
          value={mode}
          onChange={onModeChange}
          options={[
            { value: 'attendance', label: t('journal.attendanceMode') },
            { value: 'marks', label: t('journal.marksMode') },
          ]}
        />

        <div className="yd-j-toolbar-actions">
          {mode === 'attendance' ? (
            <>
              <SaveState
                status={attendanceSaveStatus}
                labels={{
                  saving: t('kit.saveState.saving'),
                  saved: t('kit.saveState.saved'),
                  failed: t('kit.saveState.failed'),
                }}
              />
              <Button
                tone="primary"
                icon={<CheckCheck size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={onMarkAllPresent}
                disabled={attendanceDisabled}
              >
                {t('journal.attendance.markAllPresent')}
              </Button>
            </>
          ) : (
            <>
              <Popover
                open={thresholdsOpen}
                onOpenChange={setThresholdsOpen}
                align="end"
                label={t('journal.marks.thresholds')}
                className="yd-j-thresholds-pop"
                trigger={
                  <Button
                    tone="quiet"
                    icon={<SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />}
                  >
                    {t('journal.marks.thresholds')}
                  </Button>
                }
              >
                <div className="yd-j-form">
                  <Field label={t('journal.marks.thresholdLow')}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={thresholds.low}
                      onChange={(e) =>
                        onThresholdsChange({
                          ...thresholds,
                          low: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </Field>
                  <Field label={t('journal.marks.thresholdMid')}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={thresholds.mid}
                      onChange={(e) =>
                        onThresholdsChange({
                          ...thresholds,
                          mid: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                        })
                      }
                    />
                  </Field>
                </div>
              </Popover>

              <IconButton
                tone="quiet"
                className="yd-j-desk-only"
                label={t('journal.marks.shortcuts')}
                icon={<Keyboard size={18} strokeWidth={1.75} aria-hidden="true" />}
                onClick={onOpenShortcuts}
              />

              <Button
                tone="primary"
                icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={onOpenAddColumn}
              >
                {t('journal.marks.addColumn')}
              </Button>
            </>
          )}
        </div>
      </div>

      {mode === 'attendance' ? (
        <div className="yd-j-toolbar-sub">
          <div className="yd-j-daypick">
            <IconButton
              tone="quiet"
              size="sm"
              label={t('journal.attendance.prevDay')}
              icon={<ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={!validDate}
              onClick={() => validDate && onDateChange(shiftIsoDay(date, -1))}
            />

            <Popover
              open={monthOpen}
              onOpenChange={(open) => {
                onMonthOpenChange(open)
                if (open && validDate) onMonthChange(date.slice(0, 7))
              }}
              label={t('journal.attendance.monthLabel')}
              className="yd-j-month-pop"
              trigger={
                <Button
                  size="sm"
                  tone="quiet"
                  className="yd-j-date-btn"
                  icon={<CalendarDays size={15} strokeWidth={1.75} aria-hidden="true" />}
                  aria-label={`${t('journal.attendance.pickDate')}: ${dateLabel}`}
                >
                  {dateLabel}
                </Button>
              }
            >
              <DeskMiniMonth
                month={month}
                selected={date}
                todayKey={todayKey}
                monthlyData={monthlyData}
                weekdays={common.raw('weekdaysShort') as string[]}
                locale={locale}
                onMonthChange={onMonthChange}
                onSelect={(day) => {
                  onDateChange(day)
                  onMonthOpenChange(false)
                }}
              />
            </Popover>

            <IconButton
              tone="quiet"
              size="sm"
              label={t('journal.attendance.nextDay')}
              icon={<ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />}
              disabled={!validDate}
              onClick={() => validDate && onDateChange(shiftIsoDay(date, 1))}
            />

            {todayKey && date !== todayKey ? (
              <Button size="sm" tone="ghost" onClick={() => onDateChange(todayKey)}>
                {t('journal.attendance.today')}
              </Button>
            ) : null}
          </div>

          {lessonPicks.length > 0 ? (
            <div
              className="yd-j-picks"
              role="group"
              aria-label={t('journal.attendance.lessonDates')}
            >
              <span className="yd-j-picks-label">{t('journal.attendance.lessonDates')}</span>
              {lessonPicks.map((pick) => (
                <button
                  key={pick.date}
                  type="button"
                  className="yd-j-pick-btn"
                  aria-pressed={pick.date === date}
                  onClick={() => onDateChange(pick.date)}
                >
                  <span>{formatDayMonth(dateFromIsoDay(pick.date), locale)}</span>
                  {pick.time ? <span className="yd-j-pick-time">{pick.time}</span> : null}
                </button>
              ))}
            </div>
          ) : null}

          {attendanceCounts.total > 0 ? (
            <div className="yd-j-counts">
              <Chip>
                {t('journal.attendance.marked', {
                  done: attendanceCounts.marked,
                  total: attendanceCounts.total,
                })}
              </Chip>
              <Chip tone="green">
                {t('journal.attendance.present')}: {attendanceCounts.PRESENT}
              </Chip>
              {attendanceCounts.LATE > 0 ? (
                <Chip tone="sky">
                  {t('journal.attendance.late')}: {attendanceCounts.LATE}
                </Chip>
              ) : null}
              {attendanceCounts.ABSENT > 0 ? (
                <Chip tone="red">
                  {t('journal.attendance.absent')}: {attendanceCounts.ABSENT}
                </Chip>
              ) : null}
              {attendanceCounts.EXCUSED > 0 ? (
                <Chip>
                  {t('journal.attendance.excused')}: {attendanceCounts.EXCUSED}
                </Chip>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="yd-j-toolbar-sub">
          <div className="yd-j-counts">
            <Chip>
              {t('journal.marks.classAvg')}: {classAverage === null ? '—' : `${classAverage}%`}
            </Chip>
            <Chip>{t('journal.marks.assignmentsCount', { count: assignmentsCount })}</Chip>
            {flaggedCount > 0 ? (
              <Chip tone="amber" dot>
                {t('classes.overview.statSupport')}: {flaggedCount}
              </Chip>
            ) : null}
          </div>

          {hiddenCount > 0 ? (
            <Button
              size="sm"
              tone="quiet"
              icon={<EyeOff size={15} strokeWidth={1.75} aria-hidden="true" />}
              onClick={onShowAllColumns}
            >
              {t('journal.marks.hiddenColumns', { count: hiddenCount })} ·{' '}
              {t('journal.marks.showAll')}
            </Button>
          ) : (
            <span className="yd-j-hint-inline">
              <Check size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{t('journal.marks.autosave')}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function DeskMiniMonth({
  month,
  selected,
  todayKey,
  monthlyData,
  weekdays,
  locale,
  onMonthChange,
  onSelect,
}: {
  month: string
  selected: string
  todayKey: string | null
  monthlyData: Record<string, DayAttendance> | undefined
  weekdays: string[]
  locale: string
  onMonthChange: (next: string) => void
  onSelect: (day: string) => void
}) {
  const t = useTranslations('app')
  const [y, m] = month.split('-').map(Number) as [number, number]
  const year = Number.isFinite(y) && y > 0 ? y : 2026
  const mon = Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1
  const first = new Date(year, mon - 1, 1)
  const days = new Date(year, mon, 0).getDate()
  const lead = (first.getDay() + 6) % 7

  function shiftMonth(delta: number) {
    const dt = new Date(year, mon - 1 + delta, 1)
    onMonthChange(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div>
      <div className="yd-j-month-head">
        <IconButton
          size="sm"
          tone="quiet"
          label={t('journal.attendance.prevMonth')}
          icon={<ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => shiftMonth(-1)}
        />
        <span className="yd-j-month-title">{formatMonth(first, locale, true)}</span>
        <IconButton
          size="sm"
          tone="quiet"
          label={t('journal.attendance.nextMonth')}
          icon={<ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => shiftMonth(1)}
        />
      </div>

      <div className="yd-j-month-grid" role="grid" aria-label={t('journal.attendance.monthLabel')}>
        {weekdays.map((wd) => (
          <span key={wd} className="yd-j-month-wd" aria-hidden="true">
            {wd}
          </span>
        ))}
        {Array.from({ length: lead }, (_, idx) => (
          <span key={`lead-${idx}`} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, idx) => {
          const dt = new Date(year, mon - 1, idx + 1)
          const key = isoDayFromDate(dt)
          const info = monthlyData?.[key]
          const heat =
            info && info.rate !== null
              ? info.rate >= 0.9
                ? 'high'
                : info.rate >= 0.75
                  ? 'mid'
                  : 'low'
              : undefined
          const rateLabel =
            info && info.rate !== null
              ? t('journal.attendance.rate', { rate: Math.round(info.rate * 100) })
              : undefined
          const weekend = dt.getDay() === 0 || dt.getDay() === 6

          return (
            <button
              key={key}
              type="button"
              className="yd-j-month-day"
              data-heat={heat}
              data-weekend={weekend ? '' : undefined}
              data-today={todayKey && key === todayKey ? '' : undefined}
              aria-pressed={key === selected}
              aria-label={[formatDayMonth(dt, locale), rateLabel].filter(Boolean).join(', ')}
              onClick={() => onSelect(key)}
            >
              {idx + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
