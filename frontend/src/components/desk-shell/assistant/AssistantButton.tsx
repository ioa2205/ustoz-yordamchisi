'use client'

import { useTranslations } from 'next-intl'
import { IconButton } from '@/components/desk/IconButton'
import { Kbd } from '@/components/desk/Kbd'
import { Spark } from '@/components/desk/Spark'
import { useHydrated } from '@/lib/use-hydrated'
import { useAssistantStore } from './assistant-store'

function useMac(): boolean {
  const hydrated = useHydrated()
  return hydrated && /Mac|iPhone|iPad/i.test(navigator.platform)
}

/**
 * Top-bar assistant trigger:
 * - >=1024px: quiet pill with amber spark, "Assistant", and shortcut keycap
 * - <1024px: compact circular spark button
 */
export function AssistantButton({
  open: controlledOpen,
  onClick,
}: {
  open?: boolean | undefined
  onClick?: (() => void) | undefined
}) {
  const t = useTranslations('app.assistant')
  const storeOpen = useAssistantStore((s) => s.open)
  const setOpen = useAssistantStore((s) => s.setOpen)
  const mac = useMac()

  const open = controlledOpen ?? storeOpen
  const toggle = onClick ?? (() => setOpen(!open))

  return (
    <>
      <button
        type="button"
        className="yd-asst-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Meta+J Control+J"
        data-assistant-trigger="true"
        onClick={toggle}
      >
        <Spark size="md" />
        <span>{t('title')}</span>
        <Kbd>{mac ? '⌘J' : 'Ctrl J'}</Kbd>
      </button>
      <IconButton
        className="yd-asst-btn-icon"
        label={t('openLabel')}
        icon={<Spark size="lg" />}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="Meta+J Control+J"
        data-assistant-trigger="true"
        onClick={toggle}
      />
    </>
  )
}
