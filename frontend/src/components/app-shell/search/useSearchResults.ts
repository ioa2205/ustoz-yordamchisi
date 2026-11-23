'use client'

import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Users } from 'lucide-react'
import type { Classroom, CursorPage, Student } from '@app/types'
import { api, call } from '@/lib/api/client'
import { initialsOf } from '@/lib/initials'
import { useClassrooms } from '@/features/classrooms/hooks'
import { libraryItemHref } from '@/features/library/links'
import {
  ACTIONS,
  LIMITS,
  MATERIAL_ICONS,
  PAGES,
  SERVER_MIN,
  SUGGESTED_ACTIONS,
  isMaterialType,
  naturalCompare,
  rank,
  type CatalogEntry,
  type SearchGroupKey,
  type SearchItem,
} from './search-model'
import { routes } from '@/lib/routes'

export interface SearchGroup {
  key: SearchGroupKey
  items: SearchItem[]
}

export interface SearchResults {
  groups: SearchGroup[]
  /** Every option in display order — what the arrow keys walk. */
  options: SearchItem[]
  /** Students and materials are on their way and none have arrived yet. */
  pending: boolean
  /** The server search failed; what shows is only what was found locally. */
  failed: boolean
}

// `/library` rows. The shared `ApiPaths` stub types this endpoint as a generic
// page; the server sends light rows with a `type`.
interface LibraryHit {
  id: string
  type: string
  title?: string | null
  subject?: string | null
}

function libraryPage(query: Record<string, unknown>): Promise<{ items?: LibraryHit[] }> {
  const get = api.GET as unknown as (
    path: '/library',
    init: { params: { query: Record<string, unknown> } },
  ) => Promise<{ data?: { items?: LibraryHit[] }; error?: unknown; response: Response }>
  return call(get('/library', { params: { query } }))
}

/**
 * What the search shows for `query`. Classes, pages and actions match on the
 * spot, from the cache and the app's own catalogue; students and materials
 * come from the server once two letters have settled.
 *
 * `active` is false until the search is first opened, so a page that never
 * searches never fetches for it.
 */
export function useSearchResults(query: string, active: boolean): SearchResults {
  const t = useTranslations('nav')
  const term = query.trim()
  const settled = useDebounced(term, 250)
  const serverTerm = active && settled.length >= SERVER_MIN ? settled : ''

  // The same list (and cache entry) Today and the lesson wizard use.
  const classesQuery = useClassrooms({ archived: false, pageSize: 50 }, { enabled: active })

  const studentsQuery = useQuery({
    queryKey: ['search', 'students', serverTerm],
    enabled: serverTerm !== '',
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Student[]> => {
      const page: CursorPage<Student> = await call(
        api.GET('/students', { params: { query: { q: serverTerm, limit: LIMITS.students } } }),
      )
      return page.data ?? []
    },
  })

  const materialsQuery = useQuery({
    queryKey: ['search', 'materials', serverTerm],
    enabled: serverTerm !== '',
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<LibraryHit[]> =>
      (await libraryPage({ q: serverTerm, limit: LIMITS.materials })).items ?? [],
  })

  const classes = useMemo(
    () =>
      (classesQuery.data?.pages.flatMap((page) => page.items) ?? [])
        .slice()
        .sort((a, b) => naturalCompare(a.name, b.name)),
    [classesQuery.data],
  )

  return useMemo(() => {
    const classItem = (classroom: Classroom): SearchItem => ({
      id: `class-${classroom.id}`,
      group: 'classes',
      label: classroom.name,
      detail:
        [
          classroom.subject,
          typeof classroom.studentCount === 'number'
            ? t('search.studentCount', { count: classroom.studentCount })
            : null,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      href: routes.class(classroom.id),
      icon: Users,
    })
    const pageItem = (entry: CatalogEntry): SearchItem => ({
      id: `page-${entry.key}`,
      group: 'pages',
      label: t(entry.key),
      detail: entry.inSettings ? t('settings') : undefined,
      href: entry.href,
      icon: entry.icon,
    })
    const actionItem = (entry: CatalogEntry): SearchItem => ({
      id: `action-${entry.key}`,
      group: 'actions',
      label: t(`search.actions.${entry.key}`),
      href: entry.href,
      icon: entry.icon,
    })

    const groups: SearchGroup[] = []
    const add = (key: SearchGroupKey, items: SearchItem[]) => {
      if (items.length > 0) groups.push({ key, items: items.slice(0, LIMITS[key]) })
    }

    let pending = false
    let failed = false

    if (!term) {
      // Actions first: they're always there, so classes arriving from the
      // network add to the list instead of shoving it down.
      add('actions', ACTIONS.slice(0, SUGGESTED_ACTIONS).map(actionItem))
      add('classes', classes.map(classItem))
    } else {
      add('classes', rank(classes, term, (c) => [c.name, c.subject]).map(classItem))

      if (term.length >= SERVER_MIN) {
        // The server results may still be for the previous term; re-ranking
        // against what's typed now drops the ones that no longer fit.
        const students = rank(studentsQuery.data ?? [], term, (s) => [s.fullName, s.email])
        add(
          'students',
          students.map((student) => {
            // The class is the second line: it's how a teacher tells two
            // children with one name apart, and the profile opens in it.
            const home = student.classrooms?.[0]
            return {
              id: `student-${student.id}`,
              group: 'students',
              label: student.fullName,
              detail: student.classrooms?.map((classroom) => classroom.name).join(' · ') || undefined,
              href: home
                ? routes.student(student.id, { classroomId: home.id })
                : routes.student(student.id),
              icon: Users,
              initials: initialsOf(student.fullName),
            }
          }),
        )

        const materials = rank(materialsQuery.data ?? [], term, (m) => [m.title, m.subject])
        add(
          'materials',
          materials.flatMap((material): SearchItem[] => {
            const href = libraryItemHref(material.type, material.id)
            if (!href || !isMaterialType(material.type)) return []
            return [
              {
                id: `material-${material.id}`,
                group: 'materials',
                label: material.title?.trim() || t('search.untitled'),
                detail:
                  [t(`search.types.${material.type}`), material.subject].filter(Boolean).join(' · '),
                href,
                icon: MATERIAL_ICONS[material.type],
              },
            ]
          }),
        )

        const waiting =
          settled !== term || studentsQuery.isFetching || materialsQuery.isFetching
        pending = waiting && students.length === 0 && materials.length === 0
        failed = !waiting && (studentsQuery.isError || materialsQuery.isError)
      }

      add('pages', rank(PAGES.map(pageItem), term, (p) => [p.label, p.detail]))
      add('actions', rank(ACTIONS.map(actionItem), term, (a) => [a.label]))
    }

    return { groups, options: groups.flatMap((group) => group.items), pending, failed }
  }, [
    t,
    term,
    settled,
    classes,
    studentsQuery.data,
    studentsQuery.isFetching,
    studentsQuery.isError,
    materialsQuery.data,
    materialsQuery.isFetching,
    materialsQuery.isError,
  ])
}

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return settled
}
