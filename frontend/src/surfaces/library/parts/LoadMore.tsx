'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/desk/Button'

export function LoadMore({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
}) {
  const t = useTranslations('app')
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const onLoadMoreRef = useRef(onLoadMore)
  onLoadMoreRef.current = onLoadMore

  useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasNextPage || isFetchingNextPage) return
    if (typeof IntersectionObserver === 'undefined') return

    let triggered = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (triggered) return
        if (entries.some((entry) => entry.isIntersecting)) {
          triggered = true
          onLoadMoreRef.current()
        }
      },
      { rootMargin: '240px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage])

  if (!hasNextPage && !isFetchingNextPage) return null

  return (
    <div className="yd-shelf-loadmore">
      <div ref={sentinelRef} className="yd-shelf-sentinel" aria-hidden="true" />
      <Button
        tone="quiet"
        loading={isFetchingNextPage}
        disabled={isFetchingNextPage}
        onClick={onLoadMore}
      >
        {isFetchingNextPage ? t('common.loading') : t('library.showMore')}
      </Button>
    </div>
  )
}
