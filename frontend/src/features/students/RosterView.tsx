'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { MoreHorizontal, Plus, SearchX, Trash2, Upload, UserRound, Users } from 'lucide-react'
import type { RiskLevel, Student } from '@app/types'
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
  MenuLink,
  Pill,
  Problem,
  SearchBox,
  UaDialog,
  useConfirm,
} from '@/components/ua'
import { toast } from '@app/ui'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { getFromCacheList } from '@/features/_shared/format'
import { latestPerStudent, riskDigestQuery } from '@/features/classrooms/class-pulse'
import { useCreateStudent, useDeleteStudent, useStudents } from './hooks'
import { BulkAddStudentsDialog } from './BulkAddStudentsDialog'
import { routes } from '@/lib/routes'

const RISK_TONE: Partial<Record<RiskLevel, 'warn' | 'danger'>> = {
  MEDIUM: 'warn',
  HIGH: 'danger',
  CRITICAL: 'danger',
}

/** A class's pupils: find one, open their profile, add or remove. */
export function RosterView({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.roster')
  const levels = useTranslations('classroom.risk.level')
  const common = useTranslations('common')
  const confirm = useConfirm()
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim(), 250)
  const [addOpen, setAddOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)

  const query = useStudents(classroomId, q ? { search: q } : {})
  const risk = useQuery(riskDigestQuery(classroomId))
  const remove = useDeleteStudent(classroomId)

  const students = useMemo(() => getFromCacheList<Student>(query.data?.pages), [query.data])
  const levelOf = useMemo(() => {
    const map = new Map<string, RiskLevel>()
    for (const score of latestPerStudent(risk.data?.items ?? [])) map.set(score.studentId, score.level ?? score.riskLevel)
    return map
  }, [risk.data])

  async function onRemove(student: Student) {
    const ok = await confirm({
      title: t('confirmDrop', { name: student.fullName }),
      body: t('confirmDropBody'),
      confirmLabel: t('remove'),
      cancelLabel: common('cancel'),
      closeLabel: common('close'),
    })
    if (!ok) return
    remove.mutate(student.id, { onSuccess: () => toast.success(t('removed')) })
  }

  let body
  if (query.isLoading) {
    body = <LoadingRows rows={5} label={common('loading')} />
  } else if (query.isError) {
    body = <Problem title={t('errorTitle')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
  } else if (students.length === 0) {
    body = q ? (
      <Empty
        icon={<SearchX size={22} />}
        title={t('noResultsTitle')}
        body={t('noResultsBody')}
        action={
          <Button tone="text" onClick={() => setSearch('')}>
            {common('clearSearch')}
          </Button>
        }
      />
    ) : (
      <Empty
        icon={<Users size={22} />}
        title={t('emptyTitle')}
        body={t('emptyBody')}
        action={
          <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            {t('add')}
          </Button>
        }
      />
    )
  } else {
    body = (
      <ul className="ua-list" aria-label={t('listLabel')}>
        <li className="ua-list-head ua-roster-row" aria-hidden="true">
          <span>{t('colName')}</span>
          <span>{t('colContact')}</span>
          <span>{t('colRisk')}</span>
        </li>
        {students.map((student) => {
          const level = levelOf.get(student.id)
          const tone = level ? RISK_TONE[level] : undefined
          const parent = student.parentEmail ?? student.parentPhoneE164 ?? student.parentPhone ?? null
          const contact = student.email ?? (parent ? t('parentShort', { contact: parent }) : null)
          const href = routes.student(student.id, { classroomId })
          return (
            <li key={student.id} className="ua-row ua-roster-row">
              <div className="ua-row-main">
                <Initials name={student.fullName} tone={tone === 'danger' ? 'danger' : 'accent'} />
                <div className="ua-row-text">
                  <Link href={href} className="ua-row-link ua-row-title">
                    {student.fullName}
                  </Link>
                  <span className="ua-row-sub ua-cr-narrow">{contact ?? t('noContact')}</span>
                </div>
              </div>
              <span className="ua-row-cell ua-cr-col">{contact ?? <span className="ua-muted">{t('noContact')}</span>}</span>
              <span className="ua-roster-status">{level && tone ? <Pill tone={tone}>{levels(level)}</Pill> : null}</span>
              <Menu
                trigger={
                  <Button tone="ghost" size="sm" iconOnly aria-label={`${common('moreActions')}: ${student.fullName}`}>
                    <MoreHorizontal size={18} aria-hidden="true" />
                  </Button>
                }
              >
                <MenuLink href={href} icon={<UserRound size={17} aria-hidden="true" />}>
                  {t('open')}
                </MenuLink>
                <MenuGap />
                <MenuItem tone="danger" icon={<Trash2 size={17} aria-hidden="true" />} onSelect={() => void onRemove(student)}>
                  {t('remove')}
                </MenuItem>
              </Menu>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <>
      <div className="ua-toolbar ua-in">
        <SearchBox
          value={search}
          onChange={setSearch}
          placeholder={t('searchPlaceholder')}
          clearLabel={common('clearSearch')}
        />
        <div className="ua-toolbar-end">
          <Button icon={<Upload size={17} aria-hidden="true" />} onClick={() => setBulkOpen(true)}>
            {t('addBulk')}
          </Button>
          <Button icon={<Plus size={18} aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            {t('add')}
          </Button>
        </div>
      </div>

      <section className="ua-card ua-in" style={{ ['--i' as string]: 1 }} aria-busy={query.isLoading || undefined}>
        {body}
        {query.hasNextPage ? (
          <div className="ua-loadmore">
            <Button busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {common('loadMore')}
            </Button>
          </div>
        ) : null}
      </section>

      <AddStudentDialog classroomId={classroomId} open={addOpen} onOpenChange={setAddOpen} />
      <BulkAddStudentsDialog classroomId={classroomId} open={bulkOpen} onOpenChange={setBulkOpen} />
    </>
  )
}

function AddStudentDialog({
  classroomId,
  open,
  onOpenChange,
}: {
  classroomId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('classroom.roster')
  const common = useTranslations('common')
  const create = useCreateStudent(classroomId)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [parent, setParent] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)

  function reset() {
    setFullName('')
    setEmail('')
    setParent('')
    setError(undefined)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const name = fullName.trim()
    if (!name) {
      setError(t('nameRequired'))
      return
    }
    const contact = parent.trim()
    try {
      await create.mutateAsync({
        fullName: name,
        email: email.trim() || undefined,
        // One field for either: an address goes to email, anything else to phone.
        ...(contact ? (contact.includes('@') ? { parentEmail: contact } : { parentPhoneE164: contact }) : {}),
      })
      reset()
      onOpenChange(false)
    } catch {
      /* the global handler says what went wrong */
    }
  }

  return (
    <UaDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
      title={t('add')}
      closeLabel={common('close')}
    >
      <form className="ua-form" onSubmit={onSubmit} noValidate>
        <div className="ua-form-grid">
          <Field label={t('name')} error={error}>
            <Input
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                setError(undefined)
              }}
              autoComplete="off"
              maxLength={120}
              autoFocus
            />
          </Field>
          <Field label={t('email')} optional={common('optional')}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          </Field>
          <Field label={t('parent')} optional={common('optional')}>
            <Input
              value={parent}
              onChange={(e) => setParent(e.target.value)}
              placeholder={t('parentPlaceholder')}
              autoComplete="off"
            />
          </Field>
        </div>
        <div className="ua-form-actions">
          <Button onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {common('cancel')}
          </Button>
          <Button tone="primary" type="submit" busy={create.isPending} disabled={create.isPending}>
            {t('add')}
          </Button>
        </div>
      </form>
    </UaDialog>
  )
}
