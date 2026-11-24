'use client'

import { useMemo, useRef, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  AudioLines,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Folder,
  House,
  Library,
  Presentation,
  Search,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { CommandPrimitive, DialogPrimitive } from '@app/ui'
import { Kbd, Spark } from '@/components/desk'
import { routes, type DocKind } from '@/lib/routes'
import { rank, type SearchGroupKey, type SearchItem } from './search-model'
import type { SearchResults } from './useSearchResults'

export type HubMode = 'find' | 'create'

export interface HubProps {
  open: boolean
  mode: HubMode
  query: string
  /** What the search found for `query`. Only read in find mode. */
  results: SearchResults
  onQueryChange: (query: string) => void
  onOpenChange: (open: boolean) => void
  onAskAssistant?: ((query: string) => void) | undefined
}

const KINDS: readonly { kind: DocKind; icon: LucideIcon }[] = [
  { kind: 'lesson', icon: FileText },
  { kind: 'slides', icon: Presentation },
  { kind: 'quiz', icon: ClipboardCheck },
  { kind: 'handout', icon: Folder },
]

const PLACES = [
  { key: 'today', href: routes.today(), icon: House },
  { key: 'week', href: routes.week(), icon: CalendarDays },
  { key: 'classes', href: routes.classes(), icon: Users },
  { key: 'library', href: routes.library(), icon: Library },
  { key: 'live', href: routes.live(), icon: AudioLines },
  { key: 'settings', href: routes.settings(), icon: Settings },
] as const

/** The groups typing shows; pages and quick actions are the hub's own sections. */
const RESULT_GROUPS: readonly Extract<SearchGroupKey, 'classes' | 'students' | 'materials'>[] = [
  'classes',
  'students',
  'materials',
]

/** `/app/classes/[id]/…` → the class the teacher is looking at. */
function classIdFrom(pathname: string | null): string | undefined {
  const match = /^\/app\/classes\/([^/]+)/.exec(pathname ?? '')
  if (!match?.[1]) return undefined
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

/**
 * One input for find, create and go: a cmdk list in a dialog. The search
 * itself (and its query) lives in `DeskShell`; this only draws it.
 */
export function Hub({
  open,
  mode,
  query,
  results,
  onQueryChange,
  onOpenChange,
  onAskAssistant,
}: HubProps) {
  const t = useTranslations('app')
  const router = useRouter()
  const pathname = usePathname()
  const classroomId = classIdFrom(pathname)
  const term = query.trim()
  const creating = mode === 'create'
  const returnTo = useRef<HTMLElement | null>(null)
  const navigating = useRef(false)

  const go = (href: string) => {
    navigating.current = true
    onOpenChange(false)
    router.push(href)
  }

  const { kinds, createTopic } = useMemo(() => {
    const items = KINDS.map((entry) => ({ ...entry, label: t(`kit.kinds.${entry.kind}`) }))
    if (!creating || !term) return { kinds: items, createTopic: undefined as string | undefined }
    const ranked = rank(items, term, (item) => [item.label])
    if (ranked.length > 0) return { kinds: ranked, createTopic: undefined as string | undefined }
    return { kinds: items, createTopic: term }
  }, [creating, term, t])

  const typed = !creating && term.length > 0
  const groups = results.groups.filter((group) =>
    (RESULT_GROUPS as readonly string[]).includes(group.key),
  )
  const found = groups.reduce((total, group) => total + group.items.length, 0)

  let body: ReactNode
  if (typed) {
    body = (
      <>
        {groups.map((group) => (
          <CommandPrimitive.Group
            key={group.key}
            heading={t(`hub.${group.key}`)}
            className="yd-hub-group"
          >
            {group.items.map((item) => (
              <HubItem key={item.id} item={item} onSelect={() => go(item.href)} />
            ))}
          </CommandPrimitive.Group>
        ))}
        {found === 0 ? (
          <p className="yd-hub-note" role="status">
            {results.pending
              ? t('hub.searching')
              : results.failed
                ? t('hub.failed')
                : t('hub.empty', { query: term })}
          </p>
        ) : results.failed ? (
          <p className="yd-hub-note" role="status">
            {t('hub.failed')}
          </p>
        ) : null}
      </>
    )
  } else {
    body = (
      <>
        {kinds.length > 0 ? (
          <CommandPrimitive.Group heading={t('hub.create')} className="yd-hub-group">
            {kinds.map(({ kind, icon, label }) => (
              <HubRow
                key={kind}
                id={`create-${kind}`}
                icon={icon}
                label={label}
                detail={createTopic}
                onSelect={() => go(routes.create({ kind, classroomId, topic: createTopic }))}
              />
            ))}
          </CommandPrimitive.Group>
        ) : (
          <p className="yd-hub-note" role="status">
            {t('hub.empty', { query: term })}
          </p>
        )}
        {creating ? null : (
          <CommandPrimitive.Group heading={t('hub.goTo')} className="yd-hub-group">
            {PLACES.map(({ key, href, icon }) => (
              <HubRow
                key={key}
                id={`go-${key}`}
                icon={icon}
                label={t(`hub.go.${key}`)}
                onSelect={() => go(href)}
              />
            ))}
          </CommandPrimitive.Group>
        )}
      </>
    )
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="yd yd-scrim" />
        <DialogPrimitive.Content
          className="yd yd-hub"
          aria-describedby={undefined}
          data-mode={mode}
          onOpenAutoFocus={() => {
            navigating.current = false
            const active = document.activeElement
            if (active instanceof HTMLElement && !active.closest('.yd-hub')) {
              returnTo.current = active
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = navigating.current ? null : returnTo.current
            navigating.current = false
            returnTo.current = null
            target?.focus()
          }}
        >
          <DialogPrimitive.Title className="yd-sr">{t('hub.title')}</DialogPrimitive.Title>
          <CommandPrimitive shouldFilter={false} loop label={t('hub.title')} className="yd-hub-cmd">
            <div className="yd-hub-field">
              <Search size={18} strokeWidth={1.75} aria-hidden="true" />
              <CommandPrimitive.Input
                value={query}
                onValueChange={onQueryChange}
                placeholder={creating ? t('hub.createPlaceholder') : t('hub.placeholder')}
                className="yd-hub-input"
                autoComplete="off"
                spellCheck={false}
              />
              <Kbd>Esc</Kbd>
            </div>
            <CommandPrimitive.List className="yd-hub-list">
              {body}
              {term.length > 0 && onAskAssistant ? (
                <CommandPrimitive.Group className="yd-hub-group">
                  <CommandPrimitive.Item
                    value="ask-assistant"
                    onSelect={() => {
                      navigating.current = true
                      onOpenChange(false)
                      onAskAssistant(term)
                    }}
                    className="yd-hub-item"
                  >
                    <span className="yd-hub-plate yd-hub-plate-assist" aria-hidden="true">
                      <Spark size="md" />
                    </span>
                    <span className="yd-hub-label">{t('hub.ask', { query: term })}</span>
                  </CommandPrimitive.Item>
                </CommandPrimitive.Group>
              ) : null}
            </CommandPrimitive.List>
          </CommandPrimitive>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function HubRow({
  id,
  icon: Icon,
  label,
  detail,
  onSelect,
}: {
  id: string
  icon: LucideIcon
  label: string
  detail?: string | undefined
  onSelect: () => void
}) {
  return (
    <CommandPrimitive.Item value={id} onSelect={onSelect} className="yd-hub-item">
      <span className="yd-hub-plate" aria-hidden="true">
        <Icon size={17} strokeWidth={1.75} />
      </span>
      <span className="yd-hub-label">
        {label}
        {detail ? <small>{detail}</small> : null}
      </span>
    </CommandPrimitive.Item>
  )
}

function HubItem({ item, onSelect }: { item: SearchItem; onSelect: () => void }) {
  const Icon = item.icon
  return (
    <CommandPrimitive.Item value={item.id} onSelect={onSelect} className="yd-hub-item">
      <span className="yd-hub-plate" aria-hidden="true">
        {item.initials ? <b>{item.initials}</b> : <Icon size={17} strokeWidth={1.75} />}
      </span>
      <span className="yd-hub-label">
        {item.label}
        {item.detail ? <small>{item.detail}</small> : null}
      </span>
    </CommandPrimitive.Item>
  )
}
