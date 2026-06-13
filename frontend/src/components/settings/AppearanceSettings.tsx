'use client'

import { useTranslations } from 'next-intl'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Monitor, Moon, Sparkles, Sun } from 'lucide-react'
import { cn } from '@app/ui'
import { LocaleSwitcher } from '@/components/app-shell/LocaleSwitcher'
import { SettingsCard } from '@/components/settings/SettingsCard'
import { spring } from '@/lib/motion'
import { accents, accentHex, useUiStore, type Accent, type ThemeMode } from '@/stores/ui-store'

/**
 * The §2.2 canvas/surface/ink hex values for the Daylight ("light") and Dusk
 * ("dark") palettes, used *only* to paint the theme-preview swatches. Like
 * `accentHex`, these are intentionally literal: a swatch must show a theme other
 * than the one currently applied, so it can't read the semantic tokens.
 */
const THEME_SWATCH = {
  light: { canvas: '#F7F4ED', surface: '#FFFFFF', ink: '#1A1813' },
  dark: { canvas: '#15140F', surface: '#1D1B15', ink: '#F5F2EA' },
} as const

const THEME_OPTIONS: { value: ThemeMode; Icon: typeof Sun }[] = [
  { value: 'light', Icon: Sun },
  { value: 'dark', Icon: Moon },
  { value: 'system', Icon: Monitor },
]

/**
 * The Appearance showcase (plan.md §9). Theme (light/dark/system) as tactile
 * cards, the switchable accent as springy swatches, and the language control —
 * all beside a live preview that reflects the chosen theme and accent instantly.
 * Selections persist to the server via the ui-store (PATCH /users/me/profile).
 */
export function AppearanceSettings() {
  const t = useTranslations('settings')
  const common = useTranslations('common')
  const reduce = useReducedMotion()
  const theme = useUiStore((s) => s.theme)
  const accent = useUiStore((s) => s.accent)
  const setTheme = useUiStore((s) => s.setTheme)
  const setAccent = useUiStore((s) => s.setAccent)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
      <div className="space-y-6">
        <SettingsCard title={common('theme')} description={t('themeHelp')}>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {THEME_OPTIONS.map(({ value, Icon }) => (
              <ThemeChoice
                key={value}
                active={theme === value}
                onClick={() => setTheme(value)}
                Icon={Icon}
                label={common(value)}
                mode={value}
                reduce={!!reduce}
              />
            ))}
          </div>
        </SettingsCard>

        <SettingsCard title={common('accent')} description={t('accentHelp')}>
          <div className="flex flex-wrap gap-2.5">
            {accents.map((item) => (
              <AccentSwatch
                key={item}
                item={item}
                active={accent === item}
                onClick={() => setAccent(item)}
                reduce={!!reduce}
              />
            ))}
          </div>
        </SettingsCard>

        <SettingsCard title={common('language')} description={t('languageHelp')}>
          <LocaleSwitcher />
        </SettingsCard>
      </div>

      <div className="xl:sticky xl:top-6">
        <p className="mb-3 font-mono text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground">
          {t('livePreview')}
        </p>
        <PreviewPanel />
      </div>
    </div>
  )
}

/** A theme option: a tactile card with a literal-color preview, icon, label, and
 *  a springy accent-checked selected state. 44px+ touch target. */
function ThemeChoice({
  active,
  onClick,
  Icon,
  label,
  mode,
  reduce,
}: {
  active: boolean
  onClick: () => void
  Icon: typeof Sun
  label: string
  mode: ThemeMode
  reduce: boolean
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      {...(reduce ? {} : { whileTap: { scale: 0.97 } })}
      transition={spring.snappy}
      className={cn(
        'group relative flex flex-col items-center gap-2.5 rounded-xl border p-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        active
          ? 'border-accent bg-accent/5 shadow-[var(--shadow-panel)]'
          : 'border-border bg-card hover:border-accent/50 hover:bg-secondary',
      )}
    >
      <ThemeSwatch mode={mode} />
      <span className="flex items-center gap-1.5 text-sm font-medium">
        <Icon
          className={cn('size-4', active ? 'text-accent' : 'text-muted-foreground')}
          aria-hidden
        />
        {label}
      </span>
      {active ? (
        <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-accent text-accent-foreground">
          <Check className="size-3" aria-hidden />
        </span>
      ) : null}
    </motion.button>
  )
}

/** Miniature window preview for a theme. `system` shows a diagonal light/dark split. */
function ThemeSwatch({ mode }: { mode: ThemeMode }) {
  if (mode === 'system') {
    return (
      <div
        aria-hidden
        className="relative h-12 w-full overflow-hidden rounded-lg border border-border"
        style={{
          background: `linear-gradient(120deg, ${THEME_SWATCH.light.canvas} 0 50%, ${THEME_SWATCH.dark.canvas} 50% 100%)`,
        }}
      >
        <span
          className="absolute left-2 top-2 h-1.5 w-5 rounded-full"
          style={{ backgroundColor: THEME_SWATCH.light.ink, opacity: 0.7 }}
        />
        <span
          className="absolute bottom-2 right-2 h-1.5 w-5 rounded-full"
          style={{ backgroundColor: THEME_SWATCH.dark.ink, opacity: 0.7 }}
        />
      </div>
    )
  }
  const c = THEME_SWATCH[mode]
  return (
    <div
      aria-hidden
      className="h-12 w-full overflow-hidden rounded-lg border border-border p-1.5"
      style={{ backgroundColor: c.canvas }}
    >
      <div className="h-full rounded-md p-1.5" style={{ backgroundColor: c.surface }}>
        <div className="h-1.5 w-7 rounded-full" style={{ backgroundColor: c.ink, opacity: 0.85 }} />
        <div
          className="mt-1 h-1.5 w-11 rounded-full"
          style={{ backgroundColor: c.ink, opacity: 0.3 }}
        />
      </div>
    </div>
  )
}

/** A single accent swatch — a springy ring-selected color dot. */
function AccentSwatch({
  item,
  active,
  onClick,
  reduce,
}: {
  item: Accent
  active: boolean
  onClick: () => void
  reduce: boolean
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={item}
      aria-pressed={active}
      {...(reduce ? {} : { whileTap: { scale: 0.9 } })}
      transition={spring.snappy}
      className={cn(
        'grid size-10 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring',
        active && 'ring-2 ring-ring',
      )}
    >
      <span
        className="grid size-7 place-items-center rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.18)]"
        style={{ backgroundColor: accentHex[item] }}
      >
        {active ? <Check className="size-4 text-white" aria-hidden /> : null}
      </span>
    </motion.button>
  )
}

/**
 * A miniature app surface that reads the live semantic tokens, so it re-tints the
 * moment the accent changes and re-skins the moment the theme changes. It shows
 * each color role doing its job: the switchable accent (badge, progress, link),
 * cobalt structure (the primary button), and coral for AI (the chip + Generate).
 */
function PreviewPanel() {
  const t = useTranslations('settings')

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-panel)]">
      <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-accent" aria-hidden />
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
            {t('livePreviewHelp')}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-ai-soft px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wide text-ai-strong">
          <Sparkles className="size-3" aria-hidden />
          {t('previewAiLabel')}
        </span>
      </div>

      <div className="space-y-3 p-4">
        <span className="inline-flex rounded-full bg-accent-100 px-2 py-0.5 text-[0.65rem] font-medium text-accent-700 dark:bg-accent-900/40 dark:text-accent-200">
          {t('previewBadge')}
        </span>
        <h3 className="font-display text-lg font-medium leading-snug tracking-[-0.01em]">
          {t('previewHeading')}
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">{t('previewBody')}</p>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full w-3/5 rounded-full bg-accent" />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
            {t('previewPrimaryCta')}
          </span>
          <span className="inline-flex h-8 items-center gap-1 rounded-md bg-ai px-3 text-xs font-medium text-ai-foreground">
            <Sparkles className="size-3" aria-hidden />
            {t('previewAiCta')}
          </span>
        </div>
      </div>
    </div>
  )
}
