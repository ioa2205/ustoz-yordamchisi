import { useTranslations } from 'next-intl'
import { Faces, Icon, LogoMark, Spark, vars } from '@/components/landing/kit'

/**
 * What stands on the wall beside each account screen. Like the landing hero,
 * these are the product's own objects, not illustrations of it, and each one
 * tells that screen's story: signing in returns you to Friday's register and
 * the draft you left; signing up starts with one class and a blank lesson;
 * recovery is the email that is on its way.
 *
 * All of it is decoration for sighted visitors (`aria-hidden`); the statement
 * and the note around it carry the same meaning in text.
 */

const ROWS = [
  { name: 'a', mark: 5 },
  { name: 'b', mark: 3 },
  { name: 'e', mark: 5 },
  { name: 'h', mark: 4 },
] as const
const PLAN_STEPS = ['s1', 's2', 's3'] as const

/** Sign in: Friday's register, the draft you left on top of it, Monday waiting. */
export function LoginScene() {
  const t = useTranslations('landing')
  const reg = useTranslations('site.home.register')
  return (
    <div className="ac-stage ac-stage-login" aria-hidden="true">
      <div className="ac-card ac-reg">
        <div className="ac-card-top">
          <div>
            <b>{reg('title')}</b>
            <span className="lp-meta">{reg('kind')}</span>
          </div>
          <span className="lp-chip lp-c-sky">{t('results.friday')}</span>
        </div>
        <ul className="ac-reg-rows">
          {ROWS.map((row, i) => (
            <li key={row.name}>
              <span>{reg(`names.${row.name}`)}</span>
              <span className={`lp-mk lp-m${row.mark}`} style={vars({ '--d': `${0.5 + i * 0.07}s` })}>
                {row.mark}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="ac-card ac-draft">
        <div className="lp-plan-top">
          <span className="lp-plan-k">
            <Spark />
            {t('plan.kicker')}
          </span>
          <span className="lp-chip lp-c-green">{t('loop.s3.ready')}</span>
        </div>
        <p className="lp-plan-t">{t('plan.title')}</p>
        <p className="lp-meta ac-draft-meta">{t('control.edited')}</p>
        <ol className="lp-steps">
          {PLAN_STEPS.map((id) => (
            <li key={id}>
              <span className="lp-m lp-num">{t(`plan.steps.${id}.m`)}</span>
              <span className="lp-n">{t(`plan.steps.${id}.n`)}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="ac-card ac-pill">
        <span className="ac-pill-i">
          <Icon name="clock" />
        </span>
        <span>
          <span className="lp-meta">{t('stage.nextLabel')}</span>
          <b className="lp-num">{t('loop.s3.when')}</b>
        </span>
      </div>
    </div>
  )
}

/** Sign up: one class, and the first lesson already half typed. */
export function RegisterScene() {
  const t = useTranslations('landing')
  const reg = useTranslations('site.home.register')
  return (
    <div className="ac-stage ac-stage-register" aria-hidden="true">
      <div className="ac-card ac-roster">
        <Faces initials={t('faces')} />
        <b>{t('vs.chips.roster')}</b>
      </div>
      <div className="ac-card ac-newl">
        <p className="lp-newl-t">{t('closing.card')}</p>
        <div className="lp-field">
          <span>{t('closing.classLabel')}</span>
          <div>
            {reg('title')}
            <Icon name="chev" className="lp-field-chev" />
          </div>
        </div>
        <div className="lp-field">
          <span>{t('closing.topicLabel')}</span>
          <div>
            <span>
              {t('plan.title')}
              <span className="lp-caret" />
            </span>
          </div>
        </div>
        <div className="lp-field">
          <span>{t('closing.lengthLabel')}</span>
          <div className="lp-num">{t('closing.length')}</div>
        </div>
        <span className="lp-btn lp-btn-ink">
          <Spark />
          {t('closing.draft')}
        </span>
      </div>
    </div>
  )
}

/** Phone code: the text message as it lands, the digits kept out of sight. */
export function VerifyScene() {
  const t = useTranslations('auth.scene.verify')
  return (
    <div className="ac-stage ac-stage-verify" aria-hidden="true">
      <div className="ac-card ac-msg ac-msg-back" />
      <div className="ac-card ac-msg">
        <div className="ac-msg-top">
          <LogoMark size={30} />
          <b>Ustoz-Yordamchisi</b>
          <span className="lp-meta">{t('now')}</span>
        </div>
        <p className="ac-msg-t">{t('title')}</p>
        <div className="ac-msg-code">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} style={vars({ '--d': `${0.55 + i * 0.08}s` })} />
          ))}
        </div>
        <p className="lp-meta">{t('body')}</p>
      </div>
    </div>
  )
}

/** Forgot password: the reset email, addressed to whoever asked for it. */
export function ForgotScene({ email }: { email?: string | undefined }) {
  const t = useTranslations('auth.scene.forgot')
  const auth = useTranslations('auth')
  return (
    <div className="ac-stage ac-stage-mail" aria-hidden="true">
      <div className="ac-card ac-mail">
        <div className="ac-msg-top">
          <LogoMark size={34} />
          <span className="ac-mail-from">
            <b>Ustoz-Yordamchisi</b>
            <span className="lp-meta">
              {t('to')}: {email || auth('emailPlaceholder')}
            </span>
          </span>
        </div>
        <p className="ac-mail-s">{t('subject')}</p>
        <p className="ac-mail-b">{t('body')}</p>
        <span className="lp-btn lp-btn-ink ac-mail-btn">
          <Icon name="key" />
          {t('button')}
        </span>
        <p className="ac-mail-foot lp-meta">
          <Icon name="clock" />
          {auth('asides.forgot.note')}
        </p>
      </div>
    </div>
  )
}

const DEVICES = [
  { key: 'laptop', icon: 'laptop', here: true },
  { key: 'phone', icon: 'phone', here: false },
  { key: 'school', icon: 'monitor', here: false },
] as const

/** New password: every other device signed out, this one kept. */
export function ResetScene() {
  const t = useTranslations('auth.scene.reset')
  return (
    <div className="ac-stage ac-stage-devices" aria-hidden="true">
      <div className="ac-card ac-devices">
        <p className="ac-devices-t">{t('title')}</p>
        <ul>
          {DEVICES.map((device, i) => (
            <li key={device.key} style={vars({ '--d': `${0.5 + i * 0.12}s` })}>
              <span className="ac-dev-i">
                <Icon name={device.icon} />
              </span>
              <span className="ac-dev-n">{t(device.key)}</span>
              <span className={device.here ? 'lp-chip lp-c-sky' : 'lp-chip ac-chip-out'}>
                {device.here ? t('here') : t('out')}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
