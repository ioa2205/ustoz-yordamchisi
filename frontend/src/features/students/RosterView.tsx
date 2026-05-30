'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Plus, Trash2, Upload } from 'lucide-react'
import type { RiskScore, Student } from '@app/types'
import {
  AppButton,
  AppFormField,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@app/ui'
import { useStudents, useCreateStudent, useDeleteStudent } from './hooks'
import { useRiskScores } from '@/features/interventions/hooks'
import { BulkAddStudentsDialog } from './BulkAddStudentsDialog'
import { RiskScoreBadge } from '@/features/_shared/RiskScoreBadge'
import { getFromCacheList } from '@/features/_shared/format'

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
  const tc = useTranslations('classroom.common')
  const create = useCreateStudent(classroomId)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [parentEmail, setParentEmail] = useState('')

  async function submit() {
    if (!fullName.trim()) return
    try {
      await create.mutateAsync({
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        parentEmail: parentEmail.trim() || undefined,
      })
      setFullName('')
      setEmail('')
      setParentEmail('')
      onOpenChange(false)
    } catch {
      /* global toast */
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('add')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <AppFormField id="st-name" label={t('name')} required>
            <Input id="st-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </AppFormField>
          <AppFormField id="st-email" label={t('email')}>
            <Input id="st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </AppFormField>
          <AppFormField id="st-parent" label={t('parent')}>
            <Input id="st-parent" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} />
          </AppFormField>
        </div>
        <DialogFooter>
          <AppButton variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {tc('cancel')}
          </AppButton>
          <AppButton onClick={submit} disabled={create.isPending || !fullName.trim()}>
            {t('add')}
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function RosterView({ classroomId }: { classroomId: string }) {
  const t = useTranslations('classroom.roster')
  const tc = useTranslations('classroom.common')
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)

  const query = useStudents(classroomId, { search: search || undefined })
  const riskQuery = useRiskScores(classroomId)
  const remove = useDeleteStudent(classroomId)

  const students = useMemo(() => getFromCacheList<Student>(query.data?.pages), [query.data])
  const riskByStudent = useMemo(() => {
    const map = new Map<string, RiskScore>()
    for (const r of getFromCacheList<RiskScore>(riskQuery.data?.pages)) map.set(r.studentId, r)
    return map
  }, [riskQuery.data])

  function onRemove(student: Student) {
    if (!confirm(t('confirmDrop', { name: student.fullName }))) return
    remove.mutate(student.id, {
      onSuccess: () => toast.success(t('remove')),
    })
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className="max-w-xs"
        />
        <div className="flex items-center gap-2">
          <AppButton variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="mr-1.5 h-4 w-4" />
            {t('addBulk')}
          </AppButton>
          <AppButton onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('add')}
          </AppButton>
        </div>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} />
      ) : students.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('name')}</TableHead>
                <TableHead>{t('email')}</TableHead>
                <TableHead>{t('parent')}</TableHead>
                <TableHead className="w-24">{t('risk')}</TableHead>
                <TableHead className="w-16 text-right">{t('actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">
                    <Link href={`/students/${s.id}?classroomId=${classroomId}`} className="hover:underline">
                      {s.fullName}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{s.email ?? '—'}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.parentEmail ?? s.parentPhoneE164 ?? '—'}
                  </TableCell>
                  <TableCell>
                    <RiskScoreBadge score={riskByStudent.get(s.id)} size="sm" />
                  </TableCell>
                  <TableCell className="text-right">
                    <AppButton
                      variant="ghost"
                      size="icon"
                      aria-label={t('remove')}
                      onClick={() => onRemove(s)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </AppButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center">
          <AppButton variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? tc('loading') : tc('loadMore')}
          </AppButton>
        </div>
      ) : null}

      <AddStudentDialog classroomId={classroomId} open={addOpen} onOpenChange={setAddOpen} />
      <BulkAddStudentsDialog classroomId={classroomId} open={bulkOpen} onOpenChange={setBulkOpen} />
    </div>
  )
}
