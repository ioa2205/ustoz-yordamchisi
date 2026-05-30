'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useQueries } from '@tanstack/react-query'
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  Languages,
  MessageSquareText,
  Mic,
  Moon,
  Palette,
  Plus,
  Presentation,
  School,
  Settings,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@app/ui'
import { useUiStore } from '@/stores/ui-store'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { api, call } from '@/lib/api/client'
import { env } from '@/lib/env'
import { getSession } from 'next-auth/react'

async function rawAuthedFetch<T>(path: string): Promise<T | null> {
  try {
    const session = await getSession()
    if (!session?.accessToken) return null
    const res = await fetch(`${env.apiBaseUrl()}${path}`, {
      headers: { authorization: `Bearer ${session.accessToken}` },
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

interface SearchHit {
  id: string
  label: string
  detail: string | undefined
  href: string
  group: 'library' | 'classrooms' | 'students'
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen)
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const seed = useUiStore((s) => s.commandPaletteSeed)
  const router = useRouter()
  const t = useTranslations('common')
  const tNav = useTranslations('nav')
  const setTheme = useUiStore((s) => s.setTheme)
  const theme = useUiStore((s) => s.theme)
  const currentLocale = useLocale() as AppLocale

  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    if (open) setSearch(seed)
  }, [open, seed])

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 200)
    return () => clearTimeout(id)
  }, [search])

  const enabled = debounced.length >= 2

  const [libraryQ, classroomsQ, studentsQ] = useQueries({
    queries: [
      {
        queryKey: ['palette', 'library', debounced],
        enabled,
        staleTime: 30_000,
        queryFn: async () => {
          const data = await call(
            api.GET('/library', { params: { query: { q: debounced, limit: 5 } } }) as unknown as Promise<{
              data?: { items: Array<{ id: string; title: string; type: string; subject?: string }> }
              error?: unknown
              response: Response
            }>,
          )
          return (data?.items ?? []).map<SearchHit>((item) => ({
            id: `lib:${item.id}`,
            label: item.title,
            detail: item.subject ?? item.type,
            href: '/library',
            group: 'library',
          }))
        },
      },
      {
        queryKey: ['palette', 'classrooms', debounced],
        enabled,
        staleTime: 30_000,
        queryFn: async () => {
          const data = await call(
            api.GET('/classrooms', { params: { query: { q: debounced, limit: 5 } } }) as unknown as Promise<{
              data?: { data: Array<{ id: string; name: string; subject: string }> }
              error?: unknown
              response: Response
            }>,
          )
          return (data?.data ?? []).map<SearchHit>((item) => ({
            id: `cls:${item.id}`,
            label: item.name,
            detail: item.subject,
            href: `/classrooms/${item.id}`,
            group: 'classrooms',
          }))
        },
      },
      {
        queryKey: ['palette', 'students', debounced],
        enabled,
        staleTime: 30_000,
        queryFn: async () => {
          const data = await rawAuthedFetch<{ data: Array<{ id: string; fullName: string; email?: string | null }> }>(
            `/students?q=${encodeURIComponent(debounced)}&limit=5`,
          )
          return (data?.data ?? []).map<SearchHit>((item) => ({
            id: `stu:${item.id}`,
            label: item.fullName,
            detail: item.email ?? undefined,
            href: `/classrooms`,
            group: 'students',
          }))
        },
      },
    ],
  })

  const run = useCallback(
    (fn: () => void) => {
      fn()
      setOpen(false)
    },
    [setOpen],
  )

  function switchLocale(next: AppLocale): void {
    document.cookie = `${localeCookieName}=${next}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }

  const nextTheme = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'

  const actions = useMemo(
    () => [
      { id: 'new-lesson', icon: Sparkles, label: t('cmd.newLesson'), run: () => router.push('/lesson-copilot') },
      { id: 'new-resource', icon: BookOpen, label: t('cmd.newResource'), run: () => router.push('/resources') },
      { id: 'new-classroom', icon: School, label: t('cmd.newClassroom'), run: () => router.push('/classrooms') },
      { id: 'start-scribe', icon: Mic, label: t('cmd.startScribe'), run: () => router.push('/class-scribe') },
      {
        id: 'toggle-theme',
        icon: theme === 'dark' ? Sun : Moon,
        label: t('cmd.toggleTheme', { mode: nextTheme }),
        run: () => setTheme(nextTheme),
      },
      { id: 'accent', icon: Palette, label: t('cmd.changeAccent'), run: () => router.push('/settings/appearance') },
    ],
    [router, setTheme, t, theme, nextTheme],
  )

  const navItems = useMemo(
    () => [
      { id: 'dashboard', icon: LayoutDashboard, label: tNav('dashboard'), href: '/dashboard' },
      { id: 'library', icon: Library, label: tNav('library'), href: '/library' },
      { id: 'calendar', icon: CalendarDays, label: tNav('calendar'), href: '/calendar' },
      { id: 'community', icon: MessageSquareText, label: tNav('community'), href: '/community' },
      { id: 'lessonCopilot', icon: Sparkles, label: tNav('lessonCopilot'), href: '/lesson-copilot' },
      { id: 'resources', icon: BookOpen, label: tNav('resources'), href: '/resources' },
      { id: 'presentations', icon: Presentation, label: tNav('presentations'), href: '/presentations' },
      { id: 'assessments', icon: ClipboardCheck, label: tNav('assessments'), href: '/assessments' },
      { id: 'classScribe', icon: GraduationCap, label: tNav('classScribe'), href: '/class-scribe' },
      { id: 'classrooms', icon: School, label: tNav('classrooms'), href: '/classrooms' },
      { id: 'gradebook', icon: ChartNoAxesColumnIncreasing, label: tNav('gradebook'), href: '/gradebook' },
      { id: 'interventions', icon: Users, label: tNav('interventions'), href: '/interventions' },
      { id: 'settings', icon: Settings, label: tNav('settings'), href: '/settings/profile' },
    ],
    [tNav],
  )

  const libraryHits = libraryQ.data ?? []
  const classroomHits = classroomsQ.data ?? []
  const studentHits = studentsQ.data ?? []

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder={t('cmd.placeholder')}
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>{enabled ? t('cmd.noResults') : t('cmd.startTyping')}</CommandEmpty>

        <CommandGroup heading={t('cmd.actions')}>
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <CommandItem key={action.id} onSelect={() => run(action.run)}>
                <Icon className="mr-2 size-4" />
                {action.label}
              </CommandItem>
            )
          })}
          <CommandItem onSelect={() => run(() => router.push('/library?create=1'))}>
            <Plus className="mr-2 size-4" />
            {t('cmd.create')}
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading={t('cmd.language')}>
          {locales.map((loc) => (
            <CommandItem
              key={loc}
              disabled={loc === currentLocale}
              onSelect={() => run(() => switchLocale(loc))}
            >
              <Languages className="mr-2 size-4" />
              {t(`cmd.locale.${loc}`)}
              {loc === currentLocale ? <span className="ml-auto text-xs text-muted-foreground">•</span> : null}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading={t('cmd.navigate')}>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <CommandItem key={item.id} onSelect={() => run(() => router.push(item.href))}>
                <Icon className="mr-2 size-4" />
                {item.label}
              </CommandItem>
            )
          })}
        </CommandGroup>

        {enabled ? (
          <>
            <CommandSeparator />
            {libraryHits.length > 0 ? (
              <CommandGroup heading={t('cmd.library')}>
                {libraryHits.map((hit) => (
                  <CommandItem key={hit.id} onSelect={() => run(() => router.push(hit.href))}>
                    <Library className="mr-2 size-4" />
                    <span className="flex flex-col">
                      <span>{hit.label}</span>
                      {hit.detail ? (
                        <span className="text-xs text-muted-foreground">{hit.detail}</span>
                      ) : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {classroomHits.length > 0 ? (
              <CommandGroup heading={t('cmd.classrooms')}>
                {classroomHits.map((hit) => (
                  <CommandItem key={hit.id} onSelect={() => run(() => router.push(hit.href))}>
                    <School className="mr-2 size-4" />
                    <span className="flex flex-col">
                      <span>{hit.label}</span>
                      {hit.detail ? (
                        <span className="text-xs text-muted-foreground">{hit.detail}</span>
                      ) : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {studentHits.length > 0 ? (
              <CommandGroup heading={t('cmd.students')}>
                {studentHits.map((hit) => (
                  <CommandItem key={hit.id} onSelect={() => run(() => router.push(hit.href))}>
                    <Users className="mr-2 size-4" />
                    <span className="flex flex-col">
                      <span>{hit.label}</span>
                      {hit.detail ? (
                        <span className="text-xs text-muted-foreground">{hit.detail}</span>
                      ) : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </>
        ) : null}
      </CommandList>
    </CommandDialog>
  )
}
