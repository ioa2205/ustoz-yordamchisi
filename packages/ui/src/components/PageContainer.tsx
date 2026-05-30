import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function PageContainer({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mx-auto flex w-full max-w-7xl flex-col gap-6 px-page-x py-page-y', className)}>
      {children}
    </div>
  )
}
