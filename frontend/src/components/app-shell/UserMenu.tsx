'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { ChevronDown, LogOut, Moon, Settings } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { settingsNavItem } from '@/config/navigation'
import { useUiStore } from '@/stores/ui-store'
import { useResolvedTheme } from '@/components/site/controls'
import { initialsOf } from '@/lib/initials'

export interface ShellUser {
  fullName?: string | null
  name?: string | null
  email?: string | null
  image?: string | null
}

export function displayName(user: ShellUser): string {
  return (user.fullName ?? user.name ?? user.email ?? '').trim()
}

export function Avatar({ user }: { user: ShellUser }) {
  const name = displayName(user)
  return (
    <span className="ua-avatar" aria-hidden="true">
      {user.image ? (
        // A remote profile photo at 40px; next/image would need every provider's
        // host allow-listed for no visible gain.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" referrerPolicy="no-referrer" />
      ) : (
        initialsOf(name) || '·'
      )}
    </span>
  )
}

/**
 * Account control in the top bar: avatar, first name and a chevron, opening a
 * short panel — who is signed in, settings, the dark-mode switch and sign-out. Built as
 * a disclosure (button + panel of ordinary links) rather than an ARIA menu, so
 * Tab works through it the way it does everywhere else on the page.
 */
export function UserMenu({ user }: { user: ShellUser }) {
  const t = useTranslations('nav')
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const setTheme = useUiStore((state) => state.setTheme)
  const { mounted, dark } = useResolvedTheme()

  const name = displayName(user)
  const firstName = name.split(/\s+/)[0] ?? ''

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="ua-user" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="ua-user-btn"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t('shell.account')}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar user={user} />
        {firstName ? <b>{firstName}</b> : null}
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open ? (
        <div className="ua-menu" id={panelId}>
          <div className="ua-menu-head">
            <Avatar user={user} />
            <div>
              <b>{name}</b>
              {user.email && user.email !== name ? <small>{user.email}</small> : null}
            </div>
          </div>
          {/* The same Settings the rail opens, on its first tab (Profile). */}
          <Link href={settingsNavItem.href} className="ua-menu-item" onClick={close}>
            <Settings size={18} aria-hidden="true" />
            {t('settings')}
          </Link>
          {mounted ? (
            <button
              type="button"
              role="switch"
              aria-checked={dark}
              className="ua-menu-item"
              onClick={() => setTheme(dark ? 'light' : 'dark')}
            >
              <Moon size={18} aria-hidden="true" />
              {t('shell.darkMode')}
              <span className="ua-switch" aria-hidden="true" />
            </button>
          ) : null}
          <div className="ua-menu-gap" />
          <button
            type="button"
            className="ua-menu-item"
            data-tone="danger"
            onClick={() => void signOut({ callbackUrl: '/login' })}
          >
            <LogOut size={18} aria-hidden="true" />
            {t('shell.signOut')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
