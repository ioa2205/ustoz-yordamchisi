import { getTranslations } from 'next-intl/server'
import { Icon, Spark, vars } from './kit'
import { Play } from './Play'

const STEPS = ['s1', 's2', 's3', 's4'] as const
const ANSWERS = ['a', 'b', 'c', 'd'] as const
const EQUATIONS = ['x² − 4x + 3 = 0', 'x² + 2x − 8 = 0', '2x² − 18 = 0', 'x² − 6x + 9 = 0'] as const

/**
 * One topic, four outputs: plan, slides, quiz and worksheet fan out from a
 * single stack. On narrow screens the fan becomes a swipeable strip. The cards
 * are illustrations (hidden from assistive tech); the caption below carries
 * the point in text.
 */
export async function OutputFan() {
  const t = await getTranslations('landing')
  return (
    <>
      <div aria-hidden="true">
        <Play className="lp-fan">
          <article className="lp-doc" style={vars({ '--c': 'var(--lp-amber)' })}>
            <span className="lp-doc-tag">
              <i />
              {t('plan.kicker')}
            </span>
            <p className="lp-doc-t">{t('plan.title')}</p>
            <p className="lp-meta">{t('fan.planMeta')}</p>
            <div className="lp-rows">
              {STEPS.map((id) => (
                <div key={id}>
                  {t(`plan.steps.${id}.n`)}
                  <span className="lp-m lp-num">{t(`plan.steps.${id}.m`)}</span>
                </div>
              ))}
            </div>
            <p className="lp-doc-foot">
              <Spark />
              {t('fan.planFoot')}
            </p>
          </article>

          <article className="lp-doc" style={vars({ '--c': 'var(--lp-sky)' })}>
            <span className="lp-doc-tag">
              <i />
              {t('fan.slides')}
            </span>
            <div className="lp-slide">
              <b>x² + 5x + 6 = 0</b>
              <svg viewBox="0 0 200 100" aria-hidden="true">
                <path d="M8 70H192" stroke="#B9D7F3" strokeWidth="2" />
                <path d="M22 8Q100 190 178 8" fill="none" stroke="#2F9BF0" strokeWidth="3" strokeLinecap="round" />
                <circle cx="56" cy="70" r="5" fill="#0A64B8" />
                <circle cx="144" cy="70" r="5" fill="#0A64B8" />
              </svg>
              <small>(x + 2)(x + 3) = 0</small>
            </div>
            <div className="lp-thumbs">
              <i />
              <i />
              <i className="lp-on" />
              <i />
            </div>
            <p className="lp-doc-foot lp-num">{t('fan.slidesFoot')}</p>
          </article>

          <article className="lp-doc" style={vars({ '--c': 'var(--lp-green)' })}>
            <span className="lp-doc-tag">
              <i />
              {t('fan.quiz')}
            </span>
            <p className="lp-doc-t">{t('fan.quizTitle')}</p>
            <p className="lp-meta">{t('fan.quizMeta')}</p>
            <div className="lp-rows">
              {ANSWERS.map((k) =>
                k === 'a' ? (
                  <div key={k} className="lp-ok">
                    {t(`fan.answers.${k}`)}
                    <Icon name="check" />
                  </div>
                ) : (
                  <div key={k}>{t(`fan.answers.${k}`)}</div>
                ),
              )}
            </div>
            <p className="lp-doc-foot lp-num">{t('fan.quizFoot')}</p>
          </article>

          <article className="lp-doc" style={vars({ '--c': 'var(--lp-red)' })}>
            <span className="lp-doc-tag">
              <i />
              {t('fan.sheet')}
            </span>
            <p className="lp-doc-t">{t('fan.sheetTitle')}</p>
            <p className="lp-meta">{t('fan.sheetMeta')}</p>
            <div className="lp-rows">
              {EQUATIONS.map((equation, i) => (
                <div key={equation} className="lp-num">{`${i + 1}. ${equation}`}</div>
              ))}
            </div>
            <p className="lp-doc-foot">{t('fan.sheetFoot')}</p>
          </article>
        </Play>
      </div>
      <p className="lp-fan-cap">
        <Spark />
        {t('fan.caption')}
      </p>
    </>
  )
}
