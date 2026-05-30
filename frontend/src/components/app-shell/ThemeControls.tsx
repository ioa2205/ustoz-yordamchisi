'use client'

import { Check, Moon, Palette, SunMedium, Monitor } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@app/ui'
import { accents, accentHex, useUiStore, type Accent, type ThemeMode } from '@/stores/ui-store'

const themeIcons: Record<ThemeMode, typeof SunMedium> = {
  light: SunMedium,
  dark: Moon,
  system: Monitor,
}

export function ThemeControls() {
  const t = useTranslations('common')
  const theme = useUiStore((state) => state.theme)
  const accent = useUiStore((state) => state.accent)
  const setTheme = useUiStore((state) => state.setTheme)
  const setAccent = useUiStore((state) => state.setAccent)
  const ThemeIcon = themeIcons[theme]

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <DropdownMenu>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t('theme')}>
                <ThemeIcon className="size-4" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t('theme')}</DropdownMenuLabel>
            {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
              <DropdownMenuItem key={mode} onClick={() => setTheme(mode)}>
                <span className="w-20">{t(mode)}</span>
                {theme === mode ? <Check className="ml-auto size-4" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
          <TooltipContent>{t('theme')}</TooltipContent>
        </DropdownMenu>
      </Tooltip>

      <Tooltip>
        <DropdownMenu>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t('accent')}>
                <Palette className="size-4" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>{t('accent')}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="grid grid-cols-4 gap-1 p-1">
              {accents.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-label={`${t('accent')}: ${item}`}
                  onClick={() => setAccent(item)}
                  className={cn(
                    'flex size-9 items-center justify-center rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    accent === item && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
                  )}
                >
                  <span
                    className="size-5 rounded-full"
                    style={{ backgroundColor: accentHex[item as Accent] }}
                  />
                </button>
              ))}
            </div>
          </DropdownMenuContent>
          <TooltipContent>{t('accent')}</TooltipContent>
        </DropdownMenu>
      </Tooltip>
    </div>
  )
}
