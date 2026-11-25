'use client'

import { useId } from 'react'
import { useTranslations } from 'next-intl'
import { Spark } from '@/components/desk'
import { Markdown } from '@/features/scribe/Markdown'

function humanize(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
}

/** A summary's `content` of no fixed shape: markdown, a list, or sections. */
function SummaryBody({ content }: { content: unknown }) {
  const t = useTranslations('app.live')
  if (content === null || content === undefined || content === '') {
    return <p className="yd-live-empty">{t('recap.noContent')}</p>
  }
  if (typeof content === 'string') return <Markdown source={content} className="yd-md" />
  if (Array.isArray(content)) {
    return (
      <ul className="yd-recap-list">
        {content.map((item, i) => (
          <li key={i}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>
        ))}
      </ul>
    )
  }
  if (typeof content === 'object') {
    return (
      <div className="yd-recap-sections">
        {Object.entries(content as Record<string, unknown>).map(([key, value]) => (
          <div key={key}>
            <h3 className="yd-recap-subhead">{humanize(key)}</h3>
            <SummaryBody content={value} />
          </div>
        ))}
      </div>
    )
  }
  return <p>{String(content)}</p>
}

/** One summary. The teacher's is an assistant card: spark and an amber-wash heading. */
export function SummaryBlock({
  tone,
  title,
  content,
}: {
  tone: 'assistant' | 'plain'
  title: string
  content: unknown
}) {
  const id = useId()
  return (
    <section className="yd-recap-block" data-tone={tone} aria-labelledby={id}>
      <h2 id={id} className="yd-recap-head">
        {tone === 'assistant' ? <Spark size="sm" /> : null}
        <span>{title}</span>
      </h2>
      <div className="yd-recap-body">
        <SummaryBody content={content} />
      </div>
    </section>
  )
}
