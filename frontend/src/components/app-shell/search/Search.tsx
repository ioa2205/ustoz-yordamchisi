'use client'

import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { LoaderCircle, Search as SearchIcon, X } from 'lucide-react'
import { useModalSheet } from '@/lib/use-modal-sheet'
import type { SearchItem } from './search-model'
import { useSearchResults, type SearchResults } from './useSearchResults'

/**
 * The top-bar search. On a wide screen it is a real search field: the cursor
 * goes into the bar itself and results drop down under it, anchored, so
 * nothing moves while the teacher types. On a phone the icon opens the same
 * search full screen, with the keyboard up.
 *
 * Keyboard: ↑ ↓ move, Enter opens, Esc clears and then closes. Options are
 * pointed at with `aria-activedescendant`, so focus never leaves the input.
 */

export interface SearchFieldHandle {
  /** Ctrl/⌘K: put the cursor in the field, optionally with text in it. */
  focus: (seed?: string) => void
}

function optionId(listId: string, item: SearchItem) {
  return `${listId}-${item.id}`
}

/** Query, the highlighted option and choosing — shared by both layouts. */
function useSearch(initialQuery = '', startActive = false) {
  const router = useRouter()
  const [query, setQuery] = useState(initialQuery)
  const [active, setActive] = useState(startActive)
  // The highlight belongs to the query it was made for: typing starts over at
  // the top, while results arriving for the same query leave it where it is.
  const [cursor, setCursor] = useState<{ query: string; id: string | null }>({ query: '', id: null })
  const results = useSearchResults(query, active)

  const highlighted = useMemo(() => {
    const fallback = query.trim() ? (results.options[0] ?? null) : null
    if (cursor.query !== query) return fallback
    return results.options.find((option) => option.id === cursor.id) ?? fallback
  }, [cursor, query, results.options])

  const move = (delta: 1 | -1) => {
    const list = results.options
    if (list.length === 0) return
    const index = highlighted ? list.findIndex((option) => option.id === highlighted.id) : -1
    const next =
      index === -1 ? (delta === 1 ? 0 : list.length - 1) : (index + delta + list.length) % list.length
    setCursor({ query, id: list[next]?.id ?? null })
  }

  const reset = useCallback(() => {
    setQuery('')
    setCursor({ query: '', id: null })
  }, [])

  const activate = useCallback(() => setActive(true), [])

  const choose = (item: SearchItem) => {
    router.push(item.href)
    reset()
  }

  return {
    query,
    setQuery,
    results,
    highlighted,
    move,
    reset,
    choose,
    activate,
    point: (item: SearchItem) => setCursor({ query, id: item.id }),
  }
}

type SearchState = ReturnType<typeof useSearch>

/** ↑ ↓ and Enter; Escape is each layout's own business. */
function navigationKeys(event: KeyboardEvent<HTMLInputElement>, search: SearchState, onChoose: () => void) {
  if (event.nativeEvent.isComposing) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    search.move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'Enter' && search.highlighted) {
    event.preventDefault()
    search.choose(search.highlighted)
    onChoose()
  }
}

// ---------------------------------------------------------------------------
// Wide screens — the field in the bar
// ---------------------------------------------------------------------------

export function SearchField({ ref }: { ref?: Ref<SearchFieldHandle> | undefined }) {
  const t = useTranslations('nav')
  const search = useSearch()
  const [open, setOpen] = useState(false)
  const [mac, setMac] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const pathname = usePathname()
  const { reset, activate, setQuery } = search

  // The shortcut is ⌘K on Apple keyboards and Ctrl+K everywhere else.
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/i.test(navigator.userAgent))
  }, [])

  // Anything that changes the page closes the list and starts clean.
  useEffect(() => {
    setOpen(false)
    reset()
  }, [pathname, reset])

  const show = useCallback(() => {
    activate()
    setOpen(true)
  }, [activate])

  useImperativeHandle(
    ref,
    () => ({
      focus(seed) {
        if (seed) setQuery(seed)
        input.current?.focus()
        show()
      },
    }),
    [setQuery, show],
  )

  useScrollIntoView(listId, open ? search.highlighted : null)

  const leave = () => {
    setOpen(false)
    input.current?.blur()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      // First Esc clears what was typed; the second puts the search away.
      if (search.query) search.reset()
      else leave()
      return
    }
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) show()
    navigationKeys(event, search, leave)
  }

  return (
    <div
      ref={root}
      className="ua-find"
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      {/* A label, so a click anywhere on the field lands in the input. */}
      <label className="ua-search">
        <SearchIcon size={19} aria-hidden="true" />
        <input
          ref={input}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          role="combobox"
          aria-label={t('shell.searchShort')}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && search.highlighted ? optionId(listId, search.highlighted) : undefined}
          aria-keyshortcuts="Control+K Meta+K"
          placeholder={t('search.placeholder')}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={search.query}
          onChange={(event) => {
            search.setQuery(event.target.value)
            show()
          }}
          onFocus={show}
          onClick={show}
          onKeyDown={onKeyDown}
        />
        {search.query ? (
          <button
            type="button"
            className="ua-search-clear"
            tabIndex={-1}
            aria-label={t('search.clear')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              search.reset()
              input.current?.focus()
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        ) : (
          <kbd aria-hidden="true">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
        )}
      </label>

      {open ? (
        // Pressing inside the panel mustn't take focus from the input — the
        // input is what the keyboard (and screen reader) is talking to.
        <div className="ua-find-panel" onMouseDown={(event) => event.preventDefault()}>
          <ResultList
            listId={listId}
            search={search}
            onChoose={(item) => {
              search.choose(item)
              leave()
            }}
          />
        </div>
      ) : null}

      <Announcer results={open ? search.results : null} query={search.query} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Phones — full screen
// ---------------------------------------------------------------------------

export function SearchSheet({ seed, onClose }: { seed?: string | undefined; onClose: () => void }) {
  const t = useTranslations('nav')
  const search = useSearch(seed ?? '', true)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  useModalSheet(panel, onClose, { initialFocus: input })
  useScrollIntoView(listId, search.highlighted)

  return createPortal(
    <div
      ref={panel}
      className="uy ua-find-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={t('search.title')}
      tabIndex={-1}
    >
      <div className="ua-find-sheet-head">
        <label className="ua-search">
          <SearchIcon size={19} aria-hidden="true" />
          <input
            ref={input}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            role="combobox"
            aria-label={t('shell.searchShort')}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={search.highlighted ? optionId(listId, search.highlighted) : undefined}
            placeholder={t('search.placeholder')}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={search.query}
            onChange={(event) => search.setQuery(event.target.value)}
            onKeyDown={(event) => navigationKeys(event, search, onClose)}
          />
          {search.query ? (
            <button
              type="button"
              className="ua-search-clear"
              aria-label={t('search.clear')}
              onClick={() => {
                search.reset()
                input.current?.focus()
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </label>
        <button type="button" className="ua-find-cancel" onClick={onClose}>
          {t('search.cancel')}
        </button>
      </div>

      <div className="ua-find-sheet-body">
        <ResultList
          listId={listId}
          search={search}
          onChoose={(item) => {
            search.choose(item)
            onClose()
          }}
        />
      </div>

      <Announcer results={search.results} query={search.query} />
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function ResultList({
  listId,
  search,
  onChoose,
}: {
  listId: string
  search: SearchState
  onChoose: (item: SearchItem) => void
}) {
  const t = useTranslations('nav')
  const { results, highlighted } = search
  const term = search.query.trim()
  const nothing = term !== '' && !results.pending && !results.failed && results.options.length === 0

  return (
    <>
      <div id={listId} role="listbox" aria-label={t('search.results')} className="ua-find-list">
        {results.groups.map((group) => {
          const labelId = `${listId}-${group.key}`
          return (
            <div key={group.key} role="group" aria-labelledby={labelId} className="ua-find-group">
              <p id={labelId} className="uy-eyebrow ua-find-label">
                {t(`search.groups.${group.key}`)}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon
                const isActive = item.id === highlighted?.id
                return (
                  <div
                    key={item.id}
                    id={optionId(listId, item)}
                    role="option"
                    aria-selected={isActive}
                    data-active={isActive}
                    className="ua-find-option"
                    // Move, not enter: a list scrolling under a still cursor
                    // shouldn't steal the keyboard's place.
                    onMouseMove={() => {
                      if (!isActive) search.point(item)
                    }}
                    onClick={() => onChoose(item)}
                  >
                    <span className="ua-find-plate" aria-hidden="true">
                      {item.initials ? item.initials : <Icon size={17} strokeWidth={1.9} />}
                    </span>
                    <span className="ua-find-text">
                      <b>{item.label}</b>
                      {item.detail ? <small>{item.detail}</small> : null}
                    </span>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {results.pending ? (
        <p className="ua-find-note">
          <LoaderCircle size={16} className="ua-spin" aria-hidden="true" />
          {t('search.searching')}
        </p>
      ) : null}
      {results.failed ? <p className="ua-find-note">{t('search.failed')}</p> : null}
      {nothing ? (
        <div className="ua-find-empty">
          <b>{t('search.emptyTitle', { query: term })}</b>
          <p>{t('search.emptyBody')}</p>
        </div>
      ) : null}
    </>
  )
}

/** Tells a screen reader how many results there are once they've settled. */
function Announcer({ results, query }: { results: SearchResults | null; query: string }) {
  const t = useTranslations('nav')
  const message =
    results && query.trim() && !results.pending ? t('search.count', { count: results.options.length }) : ''
  return (
    <p className="sr-only" aria-live="polite">
      {message}
    </p>
  )
}

function useScrollIntoView(listId: string, item: SearchItem | null) {
  const id = item ? optionId(listId, item) : null
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
  }, [id])
}
