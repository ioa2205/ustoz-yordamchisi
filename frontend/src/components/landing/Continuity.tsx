import { getTranslations } from 'next-intl/server'
import { Faces, Spark, vars } from './kit'
import { Play } from './Play'

/** Index of the one absent student among the 28 attendance dots. */
const ABSENT = 9

/** A dashed curve from one card up to the next; an amber spark travels along it. */
function Connector({ delay }: { delay: string }) {
  return (
    <span className="lp-link" aria-hidden="true">
      <svg viewBox="0 0 72 56">
        <path d="M0 56C36 56 36 0 72 0" />
      </svg>
      <i className="lp-run" style={vars({ '--d': delay })} />
    </span>
  )
}

/** Friday's lesson, Saturday's check, Monday's draft: each step feeds the next. */
export async function Continuity() {
  const t = await getTranslations('landing')
  return (
    <Play className="lp-track">
      <div className="lp-stop">
        <span className="lp-meta lp-num">{t('loop.s1.when')}</span>
        <span className="lp-stop-t">{t('loop.s1.title')}</span>
        <div className="lp-att" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <i key={i} className={i === ABSENT ? 'lp-x' : undefined} />
          ))}
        </div>
        <span className="lp-proof">{t('loop.s1.proof')}</span>
        <Connector delay=".3s" />
      </div>

      <div className="lp-stop">
        <span className="lp-meta">{t('loop.s2.when')}</span>
        <span className="lp-stop-t">{t('need')}</span>
        <Faces initials={t('faces')} />
        <p className="lp-quote">{t('loop.s2.quote')}</p>
        <Connector delay="1.15s" />
      </div>

      <div className="lp-stop">
        <span className="lp-meta lp-num">{t('loop.s3.when')}</span>
        <span className="lp-stop-t">{t('plan.title')}</span>
        <span>
          <span className="lp-chip lp-c-green lp-ready-chip">{t('loop.s3.ready')}</span>
        </span>
        <p className="lp-line">
          <Spark />
          {t('loop.s3.line')}
        </p>
      </div>
    </Play>
  )
}
