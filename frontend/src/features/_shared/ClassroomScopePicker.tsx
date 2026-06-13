'use client'

import { useEffect, useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Plus, School } from 'lucide-react'
import type { Classroom } from '@app/types'
import {
  AppButton,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@app/ui'
import { Reveal } from '@/lib/motion'
import { useClassrooms } from '@/features/classrooms/hooks'
import { getFromCacheList } from '@/features/_shared/format'

/**
 * Shared shell for the top-level cross-classroom surfaces (Phase 7): the
 * standalone `/gradebook` and `/interventions` pages. Gradebooks and
 * interventions are per-classroom on the backend (no aggregate endpoint), so
 * this shell turns the single sidebar entry into a class-scoped view: it loads
 * the teacher's classrooms, lets them pick one, and renders that class's board
 * via `children(classroomId)` — reusing the exact Phase-6 components.
 *
 * The selection lives in the `?classroomId=` query param so it survives reloads
 * and is shareable; it defaults to the first classroom.
 */
export function ClassroomScopePicker({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: ReactNode
  title: ReactNode
  description: ReactNode
  children: (classroomId: string) => ReactNode
}) {
  const ts = useTranslations('students')
  const tc = useTranslations('classroom.common')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const query = useClassrooms({})

  // Pull every page so the selector lists all of the teacher's classrooms, not
  // just the first cursor page (mirrors the gradebook's auto-load pattern).
  useEffect(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage()
  }, [query.hasNextPage, query.isFetchingNextPage, query])

  const classrooms = useMemo(
    () => getFromCacheList<Classroom>(query.data?.pages),
    [query.data],
  )

  const paramId = searchParams.get('classroomId')
  const selectedId =
    paramId && classrooms.some((c) => c.id === paramId)
      ? paramId
      : classrooms[0]?.id

  function selectClassroom(id: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('classroomId', id)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <PageContainer>
      <Reveal as="section" className="space-y-5">
        <PageHeader eyebrow={eyebrow} title={title} description={description} />

        {classrooms.length > 0 && selectedId ? (
          <div className="flex flex-col gap-1.5 sm:max-w-sm">
            <span className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {ts('selectClassroom')}
            </span>
            <Select value={selectedId} onValueChange={selectClassroom}>
              <SelectTrigger className="w-full" aria-label={ts('selectClassroom')}>
                <span className="flex min-w-0 items-center gap-2">
                  <School className="size-4 shrink-0 text-muted-foreground" />
                  <SelectValue placeholder={ts('selectClassroomPlaceholder')} />
                </span>
              </SelectTrigger>
              <SelectContent>
                {classrooms.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </Reveal>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState title={tc('loadFailed')} onRetry={() => query.refetch()} />
      ) : classrooms.length === 0 ? (
        <EmptyState
          icon={<School className="size-5" />}
          title={ts('noClassrooms')}
          description={ts('noClassroomsDescription')}
          action={
            <AppButton asChild>
              <Link href="/classrooms">
                <Plus className="mr-1.5 h-4 w-4" />
                {ts('createClassroom')}
              </Link>
            </AppButton>
          }
        />
      ) : selectedId ? (
        children(selectedId)
      ) : null}
    </PageContainer>
  )
}
