import { getTranslations } from 'next-intl/server'
import { Faces, Spark } from './kit'

const STEPS = ['s1', 's2', 's3', 's4'] as const

/**
 * The hero's product objects, on the wall: a teacher's Monday, the students who
 * need another example, and the lesson plan that appears when "Prepare lesson"
 * is pressed. Purely illustrative, so the whole stage is hidden from assistive
 * tech; the hero copy carries the meaning. Choreography lives in landing.css.
 */
export async function HeroStage() {
  const t = await getTranslations('landing')
  const home = await getTranslations('site.home')
  return (
    <div className="lp-stage" aria-hidden="true">
      <div className="lp-card lp-today">
        <div className="lp-hello">
          <span className="lp-av lp-a1">{t('stage.avatar')}</span>
          <div>
            <p className="lp-hello-t">{t('stage.hello')}</p>
            <p className="lp-hello-d">{t('stage.day')}</p>
          </div>
        </div>
        <div className="lp-next">
          <div className="lp-next-top">
            <span>{t('stage.nextLabel')}</span>
            <span className="lp-chip lp-c-white">{t('stage.nextIn')}</span>
          </div>
          <div className="lp-time lp-num">09:00 – 09:45</div>
          <div className="lp-cls">{home('register.title')}</div>
          <div className="lp-meta">{t('stage.nextMeta')}</div>
        </div>
        <ul className="lp-day">
          <li data-past="">
            <span className="lp-t lp-num">07:30</span>
            <span>{t('stage.lessonA')}</span>
            <span className="lp-chip lp-c-green">{t('stage.done')}</span>
          </li>
          <li data-now="">
            <span className="lp-t lp-num">09:00</span>
            <span>{home('register.title')}</span>
            <span className="lp-chip lp-c-sky">{t('stage.next')}</span>
          </li>
          <li>
            <span className="lp-t lp-num">11:00</span>
            <span>{t('stage.lessonC')}</span>
            <span />
          </li>
        </ul>
        <span className="lp-btn lp-btn-ink lp-prep">
          <Spark />
          {t('stage.prepare')}
        </span>
      </div>

      <div className="lp-card lp-check">
        <Faces initials={t('faces')} />
        <b>{t('need')}</b>
        <span className="lp-meta">{t('stage.checkMeta')}</span>
      </div>

      <div className="lp-card lp-plan">
        <div className="lp-plan-top">
          <span className="lp-plan-k">
            <Spark />
            {t('plan.kicker')}
          </span>
          <span className="lp-status">
            <span className="lp-chip lp-c-amber lp-s-draft">{t('stage.drafting')}</span>
            <span className="lp-chip lp-c-green lp-s-ready">{t('stage.ready')}</span>
          </span>
        </div>
        <p className="lp-plan-t">{t('plan.title')}</p>
        <p className="lp-meta">{t('stage.planMeta')}</p>
        <ol className="lp-steps">
          {STEPS.map((id) => (
            <li key={id}>
              <span className="lp-m lp-num">{t(`plan.steps.${id}.m`)}</span>
              <span className="lp-n">{t(`plan.steps.${id}.n`)}</span>
              {id === 's1' ? (
                <span className="lp-why">
                  <Spark />
                  {t('plan.why')}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        <div className="lp-plan-foot">
          <span className="lp-btn lp-btn-soft lp-btn-sm">{t('stage.edit')}</span>
          <span className="lp-btn lp-btn-ink lp-btn-sm">{t('stage.accept')}</span>
        </div>
      </div>
    </div>
  )
}
