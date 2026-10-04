import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Reveal } from '../Reveal'
import { DecisionChips } from './DecisionChips'
import { Node, Sheet } from './kit'

const RICH = {
  b: (chunks: ReactNode) => <b>{chunks}</b>,
  mark: (chunks: ReactNode) => <mark>{chunks}</mark>,
}
export async function MorningNote() {
  const t = await getTranslations('site.home.note')
  const tm = await getTranslations('site.mock.dashboard')
  return (
    <Sheet className="uyd-note" aria-hidden="true">
      <p className="uyd-sheet-caps">{tm('date')} · 07:40</p>
      <p className="uyd-hello">{tm('greeting')}</p>
      <p className="uyd-today">{t.rich('today', RICH)}</p>
      <ol className="uyd-memo">
        <li>
          <Node state="done" />
          <span>{t.rich('taught', RICH)}</span>
        </li>
        <li>
          <Node state="now" />
          <span>{t.rich('checked', RICH)}</span>
        </li>
        <li>
          <Node state="next" />
          <span>{t('next')}</span>
        </li>
      </ol>
      <div className="uyd-note-foot">
        <span className="uyd-sheet-caps">{t('facts')}</span>
        <span className="uyd-note-open">
          {t('open')} <span className="uyd-arr">→</span>
        </span>
      </div>
    </Sheet>
  )
}

export async function CompareSheets() {
  const t = await getTranslations('site.home.compare')
  const th = await getTranslations('site.home.hero')
  return (
    <div className="uyd-diff-stage" aria-hidden="true">
      <Reveal className="uyd-generic-slot">
        <Sheet variant="quiet" className="uyd-generic">
          <p className="uyd-sheet-caps">{t('generic.label')}</p>
          <p className="uyd-ask-row">{t('prompt')}</p>
          <p className="uyd-reply">{t('generic.ask')}</p>
          <ol>
            {(['a', 'b', 'c'] as const).map((key) => (
              <li key={key}>{t(`generic.steps.${key}`)}</li>
            ))}
          </ol>
        </Sheet>
      </Reveal>
      <Reveal className="uyd-know-slot" delay={160}>
        <Sheet className="uyd-know">
          <p className="uyd-sheet-caps">Ustoz-Yordamchisi</p>
          <p className="uyd-ask-row">{t('prompt')}</p>
          <div className="uyd-fields">
            <p className="uyd-sheet-caps uyd-cap">{th('caption')}</p>
            <dl className="uyd-fields">
              {(['class', 'lesson', 'result', 'note'] as const).map((key) => (
                <div
                  key={key}
                  className="uyd-field"
                  data-flag={key === 'result' ? 'true' : undefined}
                >
                  <dt>{t(`fields.${key}.label`)}</dt>
                  <dd>
                    {key === 'result' ? <i className="uyd-sun-dot" /> : null}
                    <span>{t(`fields.${key}.value`)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="uyd-plan">
            <h3>{t('plan.title')}</h3>
            <ol>
              {(['a', 'b', 'c', 'd'] as const).map((key) => (
                <li key={key}>
                  <span>{t(`plan.steps.${key}.name`)}</span>
                  <span className="uyd-m">{t(`plan.steps.${key}.time`)}</span>
                  {key === 'a' ? (
                    <span className="uyd-why">
                      <i className="uyd-sun-dot" />
                      <span>{t('plan.steps.a.why')}</span>
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </Sheet>
      </Reveal>
    </div>
  )
}

export async function ThreadCard() {
  const t = await getTranslations('site.home.thread')
  const tm = await getTranslations('site.mock.dashboard')
  return (
    <div className="uyd-thr-row" aria-hidden="true">
      <div className="uyd-thr-side uyd-past">
        {['7.09', '9.09'].map((date) => (
          <span className="uyd-tick" key={date}>
            <i />
            {date}
          </span>
        ))}
      </div>
      <Reveal delay={120}>
        <Sheet className="uyd-thr-card">
          <ol>
            <li>
              <Node state="done" />
              <h3>{tm('taught')}</h3>
              <p className="uyd-what">{tm('taughtText')}</p>
              <p className="uyd-proof uyd-sheet-caps">{t('taughtProof')}</p>
            </li>
            <li>
              <Node state="now" />
              <h3>{tm('checked')}</h3>
              <p className="uyd-what">{tm('checkedText')}</p>
              <div className="uyd-proof">
                <span className="uyd-six">
                  {t('initials')
                    .split(',')
                    .map((initials) => (
                      <span key={initials}>{initials}</span>
                    ))}
                </span>
              </div>
            </li>
            <li>
              <Node state="next" />
              <h3>{tm('nextStep')}</h3>
              <p className="uyd-what">{tm('nextText')}</p>
              <p className="uyd-proof uyd-sheet-caps">
                <span>{t('nextProof')}</span>
                <i className="uyd-caret" />
              </p>
            </li>
          </ol>
        </Sheet>
      </Reveal>
      <div className="uyd-thr-side uyd-future">
        {['16.09', '18.09'].map((date) => (
          <span className="uyd-tick" key={date}>
            <i />
            {date}
          </span>
        ))}
      </div>
    </div>
  )
}

// Four lessons, followed by the check; flags are the prototype's example data.
const MARKS = [
  [4, 3, 4, 3, 3, true],
  [5, 5, 4, 5, 5],
  [4, 4, 5, 4, 4],
  [3, 4, 3, 3, 3, true],
  [4, 3, '–', 3, 2, true],
  [5, 4, 5, 5, 5],
  [4, 5, 4, 4, 4],
  [3, 3, 4, 3, 3, true],
] as const
export async function RegisterSheet() {
  const t = await getTranslations('site.home.register')
  const tm = await getTranslations('site.mock.dashboard')
  return (
    <Sheet className="uyd-journal">
      <div aria-hidden="true">
        <header>
          <h3 className="uyd-sheet-title">{t('title')}</h3>
          <span className="uyd-sheet-caps">{t('kind')}</span>
        </header>
        <div className="uyd-jr uyd-head">
          <span />
          <span />
          {['4.09', '7.09', '9.09', '11.09'].map((date) => (
            <span key={date}>{date}</span>
          ))}
          <span className="uyd-chk">{t('check')}</span>
        </div>
        <div className="uyd-rows">
          {MARKS.map((marks, i) => (
            <div
              className="uyd-jr"
              key={i}
              data-flag={marks[5] ? 'true' : undefined}
              style={{ '--i': i } as React.CSSProperties}
            >
              <span className="uyd-n">{i + 1}</span>
              <span className="uyd-who">{t(`names.${'abcdefgh'[i]}`)}</span>
              {marks.slice(0, 4).map((mark, j) => (
                <span className="uyd-mk" key={j}>
                  {String(mark)}
                </span>
              ))}
              <span className="uyd-chk">
                <b>{marks[4]}</b>
              </span>
            </div>
          ))}
        </div>
        <p className="uyd-more">{t('more')}</p>
        <div className="uyd-tally">
          <div>
            <span>{tm('wholeClass')}</span>
            <i>
              <b style={{ width: '78%' }} />
            </i>
            <strong>78%</strong>
          </div>
          <div>
            <span>{t('need')}</span>
            <i>
              <b style={{ width: '21%' }} />
            </i>
            <strong>6</strong>
          </div>
        </div>
      </div>
      <DecisionChips />
    </Sheet>
  )
}

export async function DraftSheet() {
  const t = await getTranslations('site.home.draft')
  return (
    <Sheet variant="lamp" className="uyd-draft" aria-hidden="true">
      <header>
        <span className="uyd-sheet-caps">{t('kind')}</span>
        <h3 className="uyd-sheet-title">{t('title')}</h3>
      </header>
      <ol>
        <li>
          <span>{t('steps.a')}</span>
        </li>
        <li>
          <span>{t('steps.b')}</span>
        </li>
        <li>
          <span>
            <span className="uyd-struck">
              <span>{t('steps.c')}</span>
              <svg viewBox="0 0 100 14" preserveAspectRatio="none">
                <path pathLength="1" d="M0 8 C 14 4, 26 11, 42 7 S 72 4, 100 8" />
              </svg>
            </span>
            <span className="uyd-hand">{t('pen')}</span>
          </span>
        </li>
        <li>
          <span>{t('steps.d')}</span>
        </li>
      </ol>
    </Sheet>
  )
}
