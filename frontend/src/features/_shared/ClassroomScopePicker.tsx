'use client'

import { useEffect, useMemo, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Plus, School } from 'lucide-react'
import type { Classroom } from '@app/types'
import { Empty, LinkButton, LoadingRows, PageHead, Problem } from '@/components/ua'
import { useClassrooms } from '@/features/classrooms/hooks'
import { getFromCacheList } from '@/features/_shared/format'
import { routes } from '@/lib/routes'

/**
 * The frame for the top-level pages that are really one class at a time
 * (`/gradebook`, `/interventions`): the page head with a class picker, then
 * that class's board via `children(classroomId)`.
 *
 * The choice lives in `?classroomId=` so it survives reloads and links; it
 * defaults to the first class.
 */
export function ClassroomScopePicker({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow: ReactNode
  title: ReactNode
  description: ReactNode
  /** More head actions, after the class picker. */
  actions?: ((classroomId: string) => ReactNode) | undefined
  children: (classroomId: string) => ReactNode
}) {
  const ts = useTranslations('students')
  const common = useTranslations('common')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Same params as Today, the class list and the wizards: one shared cache.
  const query = useClassrooms({ archived: false, pageSize: 50 })

  // Every page, so the picker lists all the teacher's classes.
  useEffect(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage()
  }, [query.hasNextPage, query.isFetchingNextPage, query])

  const classrooms = useMemo(() => getFromCacheList<Classroom>(query.data?.pages), [query.data])

  const paramId = searchParams.get('classroomId')
  const selectedId = paramId && classrooms.some((c) => c.id === paramId) ? paramId : classrooms[0]?.id

  function selectClassroom(id: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('classroomId', id)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const label = (c: Classroom) =>
    c.subject && !c.name.toLowerCase().includes(c.subject.toLowerCase()) ? `${c.name} • ${c.subject}` : c.name

  return (
    <div className="ua-page">
      <PageHead
        eyebrow={eyebrow}
        title={title}
        sub={description}
        actions={
          classrooms.length > 0 && selectedId ? (
            <>
              <label className="ua-scope ua-raised">
                <School size={18} aria-hidden="true" />
                <select
                  className="ua-select"
                  value={selectedId}
                  onChange={(e) => selectClassroom(e.target.value)}
                  aria-label={ts('selectClassroom')}
                >
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {label(c)}
                    </option>
                  ))}
                </select>
              </label>
              {actions?.(selectedId)}
            </>
          ) : null
        }
      />

      {query.isLoading ? (
        <section className="ua-card">
          <LoadingRows rows={5} label={common('loading')} />
        </section>
      ) : query.isError ? (
        <section className="ua-card">
          <Problem title={ts('loadFailed')} retryLabel={common('retry')} onRetry={() => void query.refetch()} />
        </section>
      ) : classrooms.length === 0 ? (
        <section className="ua-card ua-in">
          <Empty
            icon={<School size={22} />}
            title={ts('noClassrooms')}
            body={ts('noClassroomsDescription')}
            action={
              <LinkButton tone="primary" href={routes.classes()} icon={<Plus size={18} aria-hidden="true" />}>
                {ts('createClassroom')}
              </LinkButton>
            }
          />
        </section>
      ) : selectedId ? (
        <div className="ua-stack">{children(selectedId)}</div>
      ) : null}
    </div>
  )
}
