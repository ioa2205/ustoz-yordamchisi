'use client'

import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, CircleHelp, LogOut, Settings, UserRound } from 'lucide-react'
import { DropdownMenuPrimitive } from '@app/ui'
import { Avatar, Menu, MenuGap, MenuLabel, MenuLink } from '@/components/desk'
import { LOCALE_LABELS } from '@/components/site/nav'
import { localeCookieName, locales, type AppLocale } from '@/i18n-config'
import { setBrowserCookie } from '@/lib/browser-cookie'
import { routes } from '@/lib/routes'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'

export interface ShellUser {
  fullName?: string | null
  name?: string | null
  email?: string | null
  image?: string | null
}

export function displayName(user: ShellUser): string {
  return (user.fullName ?? user.name ?? user.email ?? '').trim()
}

const THEMES: readonly ThemeMode[] = ['system', 'light', 'dark']

/**
 * The avatar and its menu: profile, settings, language, theme, help and
 * sign-out. `open` / `onOpenChange` let a preview hold it open.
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
  const router = useRouter()
  const locale = useLocale() as AppLocale
  const theme = useUiStore((state) => state.theme)
  const setTheme = useUiStore((state) => state.setTheme)
  const name = displayName(user)

  // Same as the old account menu's language switch: the cookie the middleware
  // and next-intl read, then a refresh so the server re-renders in it.
  function chooseLocale(next: AppLocale) {
    setBrowserCookie(localeCookieName, next)
    router.refresh()
  }

  return (
    <Menu
      open={open}
      onOpenChange={onOpenChange}
      className="yd-account"
      trigger={
        <button type="button" className="yd-avatar-btn" aria-label={t('shell.account')}>
          <Avatar name={name || '·'} src={user.image ?? null} />
        </button>
      }
    >
      <div className="yd-account-head">
        <Avatar name={name || '·'} src={user.image ?? null} />
        <span>
          <b>{name}</b>
          {user.email && user.email !== name ? <small>{user.email}</small> : null}
        </span>
      </div>
      <MenuLink href={routes.settings('profile')} icon={<UserRound size={18} strokeWidth={1.75} />}>
        {t('account.profile')}
      </MenuLink>
      <MenuLink
        href={routes.settings('preferences')}
        icon={<Settings size={18} strokeWidth={1.75} />}
      >
        {t('account.settings')}
      </MenuLink>

      <MenuGap />
      <MenuLabel>{t('account.language')}</MenuLabel>
      <DropdownMenuPrimitive.RadioGroup
        value={locale}
        onValueChange={(value) => chooseLocale(value as AppLocale)}
      >
        {locales.map((item) => (
          <DropdownMenuPrimitive.RadioItem
            key={item}
            value={item}
            lang={item}
            className="yd-menu-item yd-menu-radio"
          >
            <span>{LOCALE_LABELS[item].long}</span>
            <DropdownMenuPrimitive.ItemIndicator className="yd-menu-check">
              <Check size={16} strokeWidth={2} aria-hidden="true" />
            </DropdownMenuPrimitive.ItemIndicator>
          </DropdownMenuPrimitive.RadioItem>
        ))}
      </DropdownMenuPrimitive.RadioGroup>

      <MenuGap />
      <MenuLabel>{t('account.theme')}</MenuLabel>
      <DropdownMenuPrimitive.RadioGroup
        value={theme}
        onValueChange={(value) => setTheme(value as ThemeMode)}
      >
        {THEMES.map((item) => (
          <DropdownMenuPrimitive.RadioItem
            key={item}
            value={item}
            className="yd-menu-item yd-menu-radio"
          >
            <span>{t(`account.theme_${item}`)}</span>
            <DropdownMenuPrimitive.ItemIndicator className="yd-menu-check">
              <Check size={16} strokeWidth={2} aria-hidden="true" />
            </DropdownMenuPrimitive.ItemIndicator>
          </DropdownMenuPrimitive.RadioItem>
        ))}
      </DropdownMenuPrimitive.RadioGroup>

      <MenuGap />
      <MenuLink href="/contact" icon={<CircleHelp size={18} strokeWidth={1.75} />}>
        {t('account.help')}
      </MenuLink>
      <DropdownMenuPrimitive.Item
        className="yd-menu-item"
        data-tone="danger"
        onSelect={() => void signOut({ callbackUrl: '/login' })}
      >
        <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
        <span>{t('account.signOut')}</span>
      </DropdownMenuPrimitive.Item>
    </Menu>
  )
}
