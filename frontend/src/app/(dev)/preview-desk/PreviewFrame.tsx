'use client'

import { useState, type ReactNode } from 'react'
import { FileText, Folder, Users } from 'lucide-react'
import { DeskChrome } from '@/components/desk-shell/DeskChrome'
import type { SearchResults } from '@/components/desk-shell/hub/useSearchResults'
import type { NotificationsViewProps } from '@/components/desk-shell/NotificationsPopover'
import type { Notice } from '@/components/notifications/notice-model'
import { routes } from '@/lib/routes'

export type ShellPreviewState = 'default' | 'hub' | 'create' | 'notifications' | 'account'

const USER = { fullName: 'Madina Rahimova', email: 'madina@maktab.uz', image: null }

/** A fixed clock, so "Today" and "Earlier" read the same on every screenshot. */
const NOW = new Date(2026, 10, 23, 14, 30).getTime()
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

const NOTICES: Notice[] = [
  {
    id: 'n1',
    kind: 'lesson',
    failed: false,
    unread: true,
    createdAt: ago(5),
    href: routes.library({ type: 'lesson' }),
    text: null,
  },
  {
    id: 'n2',
    kind: 'support',
    failed: false,
    unread: true,
    createdAt: ago(48),
    href: routes.classes(),
    text: null,
  },
  {
    id: 'n3',
    kind: 'quiz',
    failed: true,
    unread: false,
    createdAt: ago(135),
    href: null,
    text: null,
  },
  {
    id: 'n4',
    kind: 'calendar',
    failed: false,
    unread: false,
    createdAt: ago(26 * 60),
    href: routes.week(),
    text: null,
  },
]

/** What typing "ma" would find: a class, a student and a material. */
const RESULTS: SearchResults = (() => {
  const groups: SearchResults['groups'] = [
    {
      key: 'classes',
      items: [
        {
          id: 'class-c1',
          group: 'classes',
          label: '9-A',
          detail: 'Mathematics · 28 students',
          href: routes.class('c1'),
          icon: Users,
        },
      ],
    },
    {
      key: 'students',
      items: [
        {
          id: 'student-s1',
          group: 'students',
          label: 'Malika Yusupova',
          detail: '9-A',
          href: routes.student('s1', { classroomId: 'c1' }),
          icon: Users,
          initials: 'MY',
        },
      ],
    },
    {
      key: 'materials',
      items: [
        {
          id: 'material-m1',
          group: 'materials',
          label: 'Quadratic equations',
          detail: 'Lesson plan · Mathematics',
          href: routes.doc('lesson', 'm1'),
          icon: FileText,
        },
        {
          id: 'material-m2',
          group: 'materials',
          label: 'Mass and weight handout',
          detail: 'Material · Physics',
          href: routes.doc('handout', 'm2'),
          icon: Folder,
        },
      ],
    },
  ]
  return { groups, options: groups.flatMap((group) => group.items), pending: false, failed: false }
})()

/**
 * `DeskChrome` around `children` with a fixture user and fixture notifications.
 * Every later preview uses it, so a surface is judged inside the real frame.
 */
export function PreviewFrame({
  children,
  state = 'default',
  activePath = '/app',
  assistant,
  assistantOpen = false,
  onAssistantToggle,
}: {
  children: ReactNode
  state?: ShellPreviewState | undefined
  activePath?: string | undefined
  assistant?: ReactNode | undefined
  assistantOpen?: boolean | undefined
  onAssistantToggle?: (() => void) | undefined
}) {
  const [hubOpen, setHubOpen] = useState(state === 'hub' || state === 'create')
  const [mode, setMode] = useState<'find' | 'create'>(state === 'create' ? 'create' : 'find')
  const [query, setQuery] = useState(state === 'hub' ? 'ma' : '')
  const [notesOpen, setNotesOpen] = useState(state === 'notifications')
  const [accountOpen, setAccountOpen] = useState(state === 'account')

  const notifications: NotificationsViewProps = {
    open: notesOpen,
    onOpenChange: setNotesOpen,
    notices: NOTICES,
    unreadCount: NOTICES.filter((notice) => notice.unread).length,
    status: 'ready',
    onRetry: () => {},
    onRead: () => {},
    onMarkAll: () => {},
    now: NOW,
  }

  return (
    <div className="yd-shell yd-preview-shell">
      <DeskChrome
        user={USER}
        activePath={activePath}
        accountOpen={accountOpen}
        onAccountOpenChange={setAccountOpen}
        assistant={assistant}
        assistantOpen={assistantOpen}
        onAssistantToggle={onAssistantToggle}
        notifications={notifications}
        hub={{
          open: hubOpen,
          mode,
          query,
          results: RESULTS,
          onQueryChange: setQuery,
          onOpenChange: (open) => {
            setHubOpen(open)
            if (!open) setQuery('')
          },
          onAskAssistant: () => {},
        }}
        onFind={() => {
          setMode('find')
          setHubOpen(true)
        }}
        onCreate={() => {
          setMode('create')
          setHubOpen(true)
        }}
      >
        {children}
      </DeskChrome>
    </div>
  )
}
