'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { LoadingRows } from '@/components/ua'
import { LiveClassMode } from '@/features/live-class/LiveClassMode'

export const dynamic = 'force-dynamic'

export default function LiveClassPage() {
  return (
    <Suspense
      fallback={
        <div className="ua-page">
          <section className="ua-card">
            <LoadingRows rows={4} label="…" />
          </section>
        </div>
      }
    >
      <LiveClass />
    </Suspense>
  )
}

function LiveClass() {
  const params = useSearchParams()
  const lessonParam = params.get('lesson')

  return <LiveClassMode lessonParam={lessonParam} />
}
