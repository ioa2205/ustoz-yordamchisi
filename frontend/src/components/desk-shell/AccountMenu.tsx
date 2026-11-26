'use client'

import { useEffect, useState, type ComponentType } from 'react'
import { useTranslations } from 'next-intl'
import { Avatar } from '@/components/desk/Avatar'
import type { AccountMenuOpenProps } from './AccountMenuOpen'

export interface ShellUser {
  fullName?: string | null
  name?: string | null
  email?: string | null
  image?: string | null
}

export function displayName(user: ShellUser): string {
  return (user.fullName ?? user.name ?? user.email ?? '').trim()
}

let cachedMenu: ComponentType<AccountMenuOpenProps> | null = null
let pendingMenu: Promise<ComponentType<AccountMenuOpenProps>> | null = null

function loadAccountMenu(): Promise<ComponentType<AccountMenuOpenProps>> {
  if (cachedMenu) return Promise.resolve(cachedMenu)
  pendingMenu ??= import('./AccountMenuOpen').then((mod) => {
    cachedMenu = mod.AccountMenuOpen
    return mod.AccountMenuOpen
  })
  return pendingMenu
}

/**
 * The avatar and its menu: profile, settings, language, theme, help and
 * sign-out. The Radix dropdown chunk loads on first click or `open={true}`.
 */
export function AccountMenu({
  user,
  open,
  onOpenChange,
}: {
  user: ShellUser
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
}) {
  const t = useTranslations('app')
  const [MenuImpl, setMenuImpl] = useState<ComponentType<AccountMenuOpenProps> | null>(() => cachedMenu)
  const [openedByUser, setOpenedByUser] = useState(false)
  const name = displayName(user)

  useEffect(() => {
    if (!open || MenuImpl) return
    let cancelled = false
    void loadAccountMenu().then((Comp) => {
      if (!cancelled) setMenuImpl(() => Comp)
    })
    return () => {
      cancelled = true
    }
  }, [open, MenuImpl])

  function openMenu() {
    setOpenedByUser(true)
    if (!MenuImpl) {
      void loadAccountMenu().then((Comp) => setMenuImpl(() => Comp))
    }
  }

  if (MenuImpl) {
    return (
      <MenuImpl
        user={user}
        open={open}
        onOpenChange={onOpenChange}
        {...(open === undefined && openedByUser ? { defaultOpen: true } : {})}
      />
    )
  }

  return (
    <button
      type="button"
      className="yd-avatar-btn"
      aria-label={t('shell.account')}
      aria-haspopup="menu"
      aria-expanded={false}
      onClick={openMenu}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          openMenu()
        }
      }}
    >
      <Avatar name={name || '·'} src={user.image ?? null} />
    </button>
  )
}
