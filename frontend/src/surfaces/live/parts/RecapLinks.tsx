'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRight, ClipboardCheck, FilePlus2, FileText } from 'lucide-react'
import { Spark } from '@/components/desk'

export interface RecapLinkTargets {
  lessonHref: string | null
  journalHref: string | null
  handoutHref: string
}

/** Only the links that exist, then the assistant. */
export function RecapLinks({
  links,
  canAsk,
  onAsk,
}: {
  links: RecapLinkTargets
  canAsk: boolean
  onAsk: () => void
}) {
  const t = useTranslations('app.live')
  return (
    <nav className="yd-recap-links" aria-labelledby="yd-recap-links">
      <h2 id="yd-recap-links" className="yd-recap-links-title">
        {t('recap.linksTitle')}
      </h2>
      <ul>
        {links.lessonHref ? (
          <li>
            <Link href={links.lessonHref} className="yd-recap-link">
              <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t('recap.lesson')}</span>
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </li>
        ) : null}
        {links.journalHref ? (
          <li>
            <Link href={links.journalHref} className="yd-recap-link">
              <ClipboardCheck size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t('recap.journal')}</span>
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </li>
        ) : null}
        <li>
          <Link href={links.handoutHref} className="yd-recap-link">
            <FilePlus2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{t('recap.handout')}</span>
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </li>
        {canAsk ? (
          <li>
            <button type="button" className="yd-recap-link" data-assistant="" onClick={onAsk}>
              <Spark size="sm" />
              <span>
                {t('recap.ask')}
                <small>{t('recap.askHint')}</small>
              </span>
              <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </li>
        ) : null}
      </ul>
    </nav>
  )
}
