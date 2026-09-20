'use client'

import type { ReactNode } from 'react'
import { ActionDock } from '@/components/ua/overlays'

/**
 * Phone-only action bar for wizards and editors. It is the kit's
 * `ActionDock`: fixed above the home indicator, and while it shows the bottom
 * tab bar steps aside (the old glass bar sat *under* the tab bar and was never
 * seen). Hidden from 1024px, where actions live in the page header.
 */
export function StickyActionBar({ children, label }: { children: ReactNode; className?: string; label?: string }) {
  return <ActionDock label={label ?? ''}>{children}</ActionDock>
}
