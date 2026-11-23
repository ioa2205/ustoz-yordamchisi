'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  Ban,
  CalendarClock,
  Check,
  ChevronDown,
  CircleCheck,
  Info,
  LifeBuoy,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { interventionTypes } from '@app/zod-schemas/academic'
import type { Intervention, InterventionStatus, InterventionType, RiskLevel, Student } from '@app/types'
import { toast } from '@app/ui'
import {
  Button,
  Empty,
  Field,
  Initials,
  Input,
  LoadingRows,
  Menu,
  MenuGap,
  MenuItem,
  Note,
  Pill,
  Problem,
  Segmented,
  Select,
  Textarea,
  UaDialog,
  useConfirm,
} from '@/components/ua'
import { formatDayMonth } from '@/lib/dates'
import { useWhen } from '@/lib/use-when'
import { getFromCacheList } from '@/features/_shared/format'
import { isFlagged, latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import { useStudents, useSuggestInterventions } from '@/features/students/hooks'
import {
  useAddInterventionNote,
  useCreateIntervention,
  useDeleteIntervention,
  useInterventions,
  useMoveIntervention,
} from './hooks'
import { routes } from '@/lib/routes'

type View = 'active' | 'done'

const ACTIVE: InterventionStatus[] = ['SUGGESTED', 'IN_PROGRESS', 'PLANNED']
const DONE: InterventionStatus[] = ['COMPLETED', 'CANCELLED']
const STATUS_TONE: Record<InterventionStatus, 'accent' | 'warn' | 'ok' | 'plum' | undefined> = {
  SUGGESTED: 'plum',
  PLANNED: 'warn',
  IN_PROGRESS: 'accent',
  COMPLETED: 'ok',
  CANCELLED: undefined,
}
const RISK_TONE: Partial<Record<RiskLevel, 'warn' | 'danger'>> = { MEDIUM: 'warn', HIGH: 'danger', CRITICAL: 'danger' }

/**
 * Support plans for one class (concept 25): who needs help, the evidence, the
 * action, and where each plan stands. Suggestions come with their reasoning;
 * the teacher decides what to start, finish or drop.
 */
export function InterventionBoard({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.interventions')
  const levels = useTranslations('classroom.risk.level')
  const common = useTranslations('common')
  const query = useInterventions(classroomId)
  const risk = useQuery(riskDigestQuery(classroomId))
  const suggest = useSuggestInterventions()
  const [view, setView] = useState<View>('active')
  const [createOpen, setCreateOpen] = useState(false)
  const [suggestingFor, setSuggestingFor] = useState<{ id: string; name: string } | null>(null)

  const all = useMemo(() => query.data ?? [], [query.data])
  const latest = useMemo(() => latestPerStudent(risk.data?.items ?? []), [risk.data])
  const levelOf = useMemo(() => new Map(latest.map((s) => [s.studentId, s.level ?? s.riskLevel])), [latest])

  const active = useMemo(
    () =>
      all
        .filter((i) => ACTIVE.includes(i.status))
        .sort((a, b) => ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status) || Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [all],
  )
  const done = useMemo(
    () =>
      all
        .filter((i) => DONE.includes(i.status))
        .sort((a, b) => Date.parse(b.completedAt ?? b.updatedAt) - Date.parse(a.completedAt ?? a.updatedAt)),
    [all],
  )
  const withoutPlan = useMemo(() => {
    const covered = new Set(active.map((i) => i.studentId))
    return latest.filter((s) => isFlagged(s) && !covered.has(s.studentId)).sort((a, b) => b.composite - a.composite)
  }, [latest, active])

  // Follow a suggestion job to its end, then say how it went.
  useEffect(() => {
    if (suggest.job?.status === 'completed') {
      if (suggestingFor) toast.success(t('suggestDone', { name: suggestingFor.name }))
      setSuggestingFor(null)
      suggest.reset()
    } else if (suggest.job?.status === 'failed') {
      toast.error(t('suggestFailed'))
      setSuggestingFor(null)
      suggest.reset()
    }
  }, [suggest.job?.status, suggest, suggestingFor, t])

  if (query.isLoading) {
    return (
      <section className="ua-card">
        <LoadingRows rows={5} label={common('loading')} />
      </section>
    )
  }
  if (query.isError) {
    return (
      <section className="ua-card">
        <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
      </section>
    )
  }

  const inProgress = active.filter((i) => i.status !== 'SUGGESTED').length
  const toReview = active.filter((i) => i.status === 'SUGGESTED').length
  const busy = suggest.isPending || suggest.job?.status === 'active' || suggest.job?.status === 'queued'
  const list = view === 'active' ? active : done

  return (
    <>
      <div className="ua-toolbar ua-in">
        <Segmented
          label={t('viewLabel')}
          value={view}
          onChange={setView}
          options={[
            { value: 'active', label: t('active'), count: active.length },
            { value: 'done', label: t('done'), count: done.length },
          ]}
        />
        <div className="ua-toolbar-end">
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setCreateOpen(true)}>
            {t('create')}
          </Button>
        </div>
      </div>

      <div className="ua-split">
        <div className="ua-stack">
          <section className="ua-dark ua-in ua-plan-summary" aria-labelledby="plan-sum">
            <span className="ua-plan-summary-mark" aria-hidden="true">
              <LifeBuoy size={26} />
            </span>
            <div>
              <p id="plan-sum" className="uy-eyebrow">
                {t('summaryEyebrow')}
              </p>
              <h2>{active.length > 0 ? t('summaryLine', { active: inProgress, review: toReview }) : t('summaryNone')}</h2>
              <p>{t('summaryBody')}</p>
            </div>
          </section>

          <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="plan-list">
            <div className="ua-card-head">
              <h2 id="plan-list" className="ua-card-title">
                {view === 'active' ? t('listTitle') : t('doneTitle')}
              </h2>
            </div>
            {list.length === 0 ? (
              view === 'active' ? (
                <Empty icon={<LifeBuoy size={22} />} title={t('emptyActiveTitle')} body={t('emptyActiveBody')} />
              ) : (
                <Empty icon={<CircleCheck size={22} />} title={t('emptyDoneTitle')} />
              )
            ) : (
              <ul className="ua-list">
                <li className="ua-list-head ua-plan-row" aria-hidden="true">
                  <span>{t('colStudent')}</span>
                  <span>{t('colEvidence')}</span>
                  <span>{t('colAction')}</span>
                  <span>{t('colWhen')}</span>
                  <span>{t('colStatus')}</span>
                </li>
                {list.map((intervention) => (
                  <PlanRow
                    key={intervention.id}
                    classroomId={classroomId}
                    intervention={intervention}
                    level={levelOf.get(intervention.studentId)}
                  />
                ))}
              </ul>
            )}
          </section>

          {view === 'active' && withoutPlan.length > 0 ? (
            <section className="ua-card ua-in" style={{ ['--i' as string]: 2 }} aria-labelledby="plan-suggest">
              <div className="ua-card-head">
                <div>
                  <h2 id="plan-suggest" className="ua-card-title">
                    {t('suggestTitle')}
                  </h2>
                  <p className="ua-card-sub">{t('suggestSub')}</p>
                </div>
              </div>
              <ul className="ua-list">
                {withoutPlan.slice(0, 8).map((score) => {
                  const name = score.studentName?.trim() || '—'
                  const level = score.level ?? score.riskLevel
                  const mine = suggestingFor?.id === score.studentId
                  return (
                    <li key={score.studentId} className="ua-row ua-mini-row">
                      <div className="ua-row-main">
                        <Initials name={name} tone="danger" />
                        <div className="ua-row-text">
                          <Link href={routes.student(score.studentId, { classroomId })} className="ua-row-link ua-row-title">
                            {name}
                          </Link>
                          <span className="ua-row-sub">{t('riskLevel', { level: levels(level) })}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        busy={mine && busy}
                        disabled={busy}
                        onClick={() => {
                          setSuggestingFor({ id: score.studentId, name })
                          suggest.suggest(score.studentId)
                        }}
                      >
                        {mine && busy ? t('suggesting') : t('suggestFor')}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="ua-stack" aria-label={t('timelineTitle')}>
          <Timeline items={done.filter((i) => i.status === 'COMPLETED')} />
        </aside>
      </div>

      <Note icon={<Info size={18} aria-hidden="true" />} className="ua-in">
        {t('footnote')}
      </Note>

      <CreatePlanDialog classroomId={classroomId} open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}

function PlanRow({
  classroomId,
  intervention,
  level,
}: {
  classroomId: string
  intervention: Intervention
  level: RiskLevel | undefined
}) {
  const t = useTranslations('classroom.interventions')
  const levels = useTranslations('classroom.risk.level')
  const statuses = useTranslations('classroom.interventions.status')
  const types = useTranslations('classroom.interventions.type')
  const common = useTranslations('common')
  const when = useWhen()
  const confirm = useConfirm()
  const move = useMoveIntervention(classroomId)
  const remove = useDeleteIntervention(classroomId)
  const addNote = useAddInterventionNote(classroomId)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')

  const name = intervention.studentName?.trim() || '—'
  const tone = level ? RISK_TONE[level] : undefined
  const stamp = intervention.completedAt ?? intervention.startedAt ?? intervention.createdAt
  const status = intervention.status
  const detailsId = `plan-${intervention.id}`

  async function onDelete() {
    const ok = await confirm({
      title: t('deleteTitle', { title: intervention.title }),
      confirmLabel: common('delete'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
    })
    if (ok) remove.mutate(intervention.id)
  }

  function onAddNote(event: FormEvent) {
    event.preventDefault()
    const body = note.trim()
    if (!body) return
    addNote.mutate({ id: intervention.id, body }, { onSuccess: () => setNote('') })
  }

  return (
    <li className="ua-plan-item" data-open={open ? '' : undefined}>
      <div className="ua-row ua-plan-row">
        <div className="ua-row-main">
          <Initials name={name} tone={tone === 'danger' ? 'danger' : 'accent'} />
          <div className="ua-row-text">
            <button
              type="button"
              className="ua-row-link ua-row-title"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen((v) => !v)}
            >
              {name}
            </button>
            <span className="ua-row-sub ua-cr-narrow">{intervention.title}</span>
          </div>
        </div>
        <div className="ua-row-cell ua-cr-col ua-plan-evidence">
          {level && tone ? <Pill tone={tone}>{levels(level)}</Pill> : null}
          <small>{intervention.aiRationale?.trim() || t('noEvidence')}</small>
        </div>
        <div className="ua-row-cell ua-cr-col">
          <span className="ua-plan-action">{intervention.title}</span>
          <small>{types(intervention.type)}</small>
        </div>
        <span className="ua-row-cell ua-cr-col">{when(stamp)}</span>
        <span className="ua-plan-status">
          <Pill tone={STATUS_TONE[status]}>{statuses(status)}</Pill>
        </span>
        <div className="ua-row-end">
          <Menu
            trigger={
              <Button tone="ghost" size="sm" iconOnly aria-label={t('more', { title: intervention.title })}>
                <MoreHorizontal size={18} aria-hidden="true" />
              </Button>
            }
          >
            {status === 'SUGGESTED' ? (
              <MenuItem icon={<CalendarClock size={17} aria-hidden="true" />} onSelect={() => move.mutate({ id: intervention.id, status: 'PLANNED' })}>
                {t('plan')}
              </MenuItem>
            ) : null}
            {status === 'SUGGESTED' || status === 'PLANNED' ? (
              <MenuItem icon={<Play size={17} aria-hidden="true" />} onSelect={() => move.mutate({ id: intervention.id, status: 'IN_PROGRESS' })}>
                {t('start')}
              </MenuItem>
            ) : null}
            {ACTIVE.includes(status) ? (
              <>
                <MenuItem icon={<Check size={17} aria-hidden="true" />} onSelect={() => move.mutate({ id: intervention.id, status: 'COMPLETED' })}>
                  {t('complete')}
                </MenuItem>
                <MenuItem icon={<Ban size={17} aria-hidden="true" />} onSelect={() => move.mutate({ id: intervention.id, status: 'CANCELLED' })}>
                  {t('cancel')}
                </MenuItem>
              </>
            ) : null}
            <MenuGap />
            <MenuItem tone="danger" icon={<Trash2 size={17} aria-hidden="true" />} onSelect={() => void onDelete()}>
              {t('delete')}
            </MenuItem>
          </Menu>
          <button
            type="button"
            className="ua-icon ua-plan-toggle"
            aria-label={t('details')}
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {open ? (
        <div id={detailsId} className="ua-plan-details">
          {intervention.description ? <p>{intervention.description}</p> : null}
          {intervention.aiRationale ? (
            <p className="ua-plan-why">
              <b>{t('colEvidence')}:</b> {intervention.aiRationale}
            </p>
          ) : null}
          <h3 className="ua-subhead">{t('notes')}</h3>
          {intervention.notes?.length ? (
            <ul className="ua-plan-notes">
              {intervention.notes.map((item) => (
                <li key={item.id}>
                  <p>{item.body}</p>
                  <small>{when(item.createdAt)}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ua-hint">{t('noNotes')}</p>
          )}
          <form className="ua-inline-add ua-gap-top-sm" onSubmit={onAddNote}>
            <input
              className="ua-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('notePlaceholder')}
              aria-label={t('addNote')}
              maxLength={4000}
            />
            <Button type="submit" busy={addNote.isPending} disabled={!note.trim() || addNote.isPending}>
              {t('addNote')}
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  )
}

function Timeline({ items }: { items: Intervention[] }) {
  const t = useTranslations('classroom.interventions')
  const locale = useLocale()
  return (
    <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-labelledby="plan-timeline">
      <div className="ua-card-head">
        <div>
          <h2 id="plan-timeline" className="ua-card-title">
            {t('timelineTitle')}
          </h2>
          <p className="ua-card-sub">{t('timelineSub')}</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="ua-hint">{t('timelineEmpty')}</p>
      ) : (
        <ol className="ua-timeline">
          {items.slice(0, 8).map((item) => (
            <li key={item.id}>
              <span className="ua-timeline-dot" aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
              <div>
                <b>{item.title}</b>
                <small>
                  {[item.studentName, item.completedAt ? formatDayMonth(new Date(item.completedAt), locale) : null]
                    .filter(Boolean)
                    .join(' • ')}
                </small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function CreatePlanDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.interventions')
  const types = useTranslations('classroom.interventions.type')
  const common = useTranslations('common')
  const create = useCreateIntervention(classroomId)
  const students = useStudents(open ? classroomId : '')
  const roster = useMemo(() => getFromCacheList<Student>(students.data?.pages), [students.data])

  const [studentId, setStudentId] = useState('')
  const [type, setType] = useState<InterventionType>('EXTRA_PRACTICE')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<{ student?: string | undefined; title?: string | undefined }>({})

  useEffect(() => {
    if (!open) return
    setStudentId('')
    setType('EXTRA_PRACTICE')
    setTitle('')
    setDescription('')
    setErrors({})
  }, [open])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const found = {
      student: studentId ? undefined : t('studentRequired'),
      title: title.trim() ? undefined : t('titleRequired'),
    }
    setErrors(found)
    if (found.student || found.title) return
    try {
      await create.mutateAsync({
        studentId,
        type,
        title: title.trim(),
        description: description.trim() || undefined,
        status: 'PLANNED',
      })
      onOpenChange(false)
    } catch {
      /* the global handler says what went wrong */
    }
  }

  return (
    <UaDialog open={open} onOpenChange={onOpenChange} title={t('createTitle')} closeLabel={common('close')}>
      <form className="ua-form" onSubmit={onSubmit} noValidate>
        <div className="ua-form-grid" data-cols="2">
          <Field label={t('student')} error={errors.student}>
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">{t('studentPick')}</option>
              {roster.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.fullName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('type')}>
            <Select value={type} onChange={(e) => setType(e.target.value as InterventionType)}>
              {interventionTypes.map((value) => (
                <option key={value} value={value}>
                  {types(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('planTitle')} error={errors.title} className="ua-span-all">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('planTitlePlaceholder')} maxLength={200} />
          </Field>
          <Field label={t('description')} optional={common('optional')} className="ua-span-all">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </Field>
        </div>
        <div className="ua-form-actions">
          <Button onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {common('cancel')}
          </Button>
          <Button tone="primary" type="submit" busy={create.isPending} disabled={create.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </UaDialog>
  )
}
