import { getTranslations } from 'next-intl/server'
import { cx } from '@/lib/cx'
import { Icon, Spark, vars } from './kit'
import { Play } from './Play'

/* Product-page objects. Every one is an illustration of the product, not a
   control, so each is `aria-hidden` except the day strip (real links). */

export const CHAPTERS = [
  { id: 'before-the-bell', key: 'copilot', time: '08:15' },
  { id: 'while-you-teach', key: 'scribe', time: '09:00' },
  { id: 'after-the-bell', key: 'gradebook', time: '14:30' },
] as const

const PLAN_MINUTES = [8, 15, 12, 10]
const WAVE = [
  0.34, 0.58, 0.82, 0.5, 0.92, 0.66, 0.4, 0.74, 1, 0.62, 0.36, 0.7, 0.88, 0.52, 0.3, 0.64, 0.84,
  0.46, 0.72, 0.56, 0.38, 0.8, 0.6, 0.42,
]
const STRIP_MARKS = [5, 4, 3, 5, 4, 2, 5] as const

/** The three moments of the day as linked cards (the page's table of contents). */
export async function DayStrip() {
  const f = await getTranslations('site.features')
  const t = await getTranslations('landing')
  const mock = await getTranslations('site.mock')
  const visuals = [
    <span className="lp-sv-plan" key="plan">
      {PLAN_MINUTES.map((m) => (
        <span key={m}>
          <span className="lp-num">{m}′</span>
          <i style={vars({ '--w': `${(m / 15) * 100}%` })} />
        </span>
      ))}
    </span>,
    <span className="lp-sv-rec" key="rec">
      <span className="lp-rec">
        <i />
        {mock('dashboard.recording')}
      </span>
      <span className="lp-wave">
        {WAVE.slice(0, 18).map((h, i) => (
          <i key={i} style={vars({ '--h': h, '--i': i })} />
        ))}
      </span>
    </span>,
    <span className="lp-sv-marks" key="marks">
      {STRIP_MARKS.map((m, i) => (
        <span key={i} className={`lp-mk lp-m${m}`}>
          {m}
        </span>
      ))}
    </span>,
  ]
  return (
    <nav className="lp-strip" aria-label={t('pages.product.stripLabel')}>
      {CHAPTERS.map((chapter, i) => (
        <a
          key={chapter.id}
          href={`#${chapter.id}`}
          className="lp-strip-c"
          style={vars({ '--k': i })}
        >
          <span className="lp-strip-top">
            <span className="lp-num lp-strip-time">{chapter.time}</span>
            <span className="lp-strip-go" aria-hidden="true">
              <Icon name="arrow" />
            </span>
          </span>
          <span className="lp-strip-t">{f(`${chapter.key}.eyebrow`)}</span>
          <span className="lp-strip-v" aria-hidden="true">
            {visuals[i]}
          </span>
        </a>
      ))}
    </nav>
  )
}

const STAGES = ['open', 'teach', 'practice', 'check', 'close'] as const

/** Before the lesson: the brief becomes a timed plan with its materials. */
export async function ComposerCard() {
  const c = await getTranslations('site.mock.composer')
  const t = await getTranslations('landing')
  return (
    <Play className="lp-reveal">
      <div className="lp-obj lp-comp" aria-hidden="true">
        <div className="lp-brief">
          <span>{c('subjectValue')}</span>
          <span>{c('gradeValue')}</span>
          <span>{c('lengthValue')}</span>
        </div>
        <div className="lp-comp-top">
          <span className="lp-plan-k">
            <Spark />
            {t('plan.kicker')}
          </span>
          <span className="lp-chip lp-c-green lp-comp-ready">{c('ready')}</span>
        </div>
        <p className="lp-comp-t">{c('topicValue')}</p>
        <div className="lp-tabs">
          {(['plan', 'slides', 'quiz'] as const).map((tab, i) => (
            <span key={tab} data-on={i === 0 ? '' : undefined}>
              {c(`tabs.${tab}`)}
            </span>
          ))}
        </div>
        <div className="lp-goal">
          <span>{c('objective')}</span>
          <p>{c('objectiveText')}</p>
        </div>
        <ol className="lp-stages">
          {STAGES.map((stage, i) => (
            <li key={stage} style={vars({ '--d': `${0.25 + i * 0.09}s` })}>
              <span className="lp-num">{c(`stages.${stage}.time`)}</span>
              <span>
                <b>{c(`stages.${stage}.name`)}</b>
                <small>{c(`stages.${stage}.text`)}</small>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Play>
  )
}

const LINES = ['a', 'b', 'c'] as const
const NEXT = ['students', 'practice', 'parents'] as const

/** While you teach: attendance, a live transcript and what to do next. */
export async function ScribeCard() {
  const m = await getTranslations('site.mock')
  const c = await getTranslations('site.mock.composer')
  return (
    <Play className="lp-reveal">
      <div className="lp-obj lp-scribe" aria-hidden="true">
        <div className="lp-obj-top">
          <div>
            <b>7-B · {c('subjectValue')}</b>
            <span className="lp-meta">{m('dashboard.room')}</span>
          </div>
          <span className="lp-rec lp-rec-pill">
            <i />
            <span className="lp-num">15:03</span>
          </span>
        </div>
        <div className="lp-wave lp-wave-lg">
          {WAVE.map((h, i) => (
            <i key={i} style={vars({ '--h': h, '--i': i })} />
          ))}
        </div>
        <div className="lp-present">
          <Icon name="users" />
          {m('dashboard.allPresent')}
          <span className="lp-num">28 / 28</span>
        </div>
        <p className="lp-obj-h">{m('scribe.transcript')}</p>
        <ul className="lp-lines">
          {LINES.map((line, i) => (
            <li key={line} style={vars({ '--d': `${0.3 + i * 0.18}s` })}>
              <span className="lp-num">{m(`scribe.lines.${line}.time`)}</span>
              <span className={cx('lp-av', line === 'b' ? 'lp-a2' : 'lp-a1')}>
                {m(`scribe.lines.${line}.badge`)}
              </span>
              <span>{m(`scribe.lines.${line}.text`)}</span>
            </li>
          ))}
        </ul>
        <div className="lp-next-steps">
          <p className="lp-plan-k">
            <Spark />
            {m('scribe.next')}
          </p>
          <ul>
            {NEXT.map((item) => (
              <li key={item}>
                <Icon name="check" />
                {m(`scribe.items.${item}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Play>
  )
}

const MARKS: { name: 'a' | 'b' | 'c' | 'd'; marks: (2 | 3 | 4 | 5)[]; flag?: boolean }[] = [
  { name: 'a', marks: [5, 5, 4, 5] },
  { name: 'b', marks: [4, 3, 4, 4] },
  { name: 'c', marks: [5, 4, 5, 5] },
  { name: 'd', marks: [3, 3, 2, 3], flag: true },
]
const avg = (marks: number[]) => (marks.reduce((a, b) => a + b, 0) / marks.length).toFixed(1)

/** After the lesson: marks over four weeks, the trend, and the next step. */
export async function MarksCard() {
  const g = await getTranslations('site.mock.gradebook')
  const p = await getTranslations('landing.pages.product')
  const w = ['w1', 'w2', 'w3', 'w4'] as const
  return (
    <Play className="lp-reveal" threshold={0.2}>
      <div className="lp-obj lp-marks" aria-hidden="true">
        <div className="lp-obj-top">
          <b>{g('title')}</b>
          <span className="lp-chip lp-c-sky">{g('term')}</span>
        </div>
        <div className="lp-gb">
          <div className="lp-gb-r lp-gb-h">
            <span>{g('student')}</span>
            {w.map((k) => (
              <span key={k}>{g(k)}</span>
            ))}
            <span>{g('average')}</span>
          </div>
          {MARKS.map((row, r) => (
            <div key={row.name} className={cx('lp-gb-r', row.flag && 'lp-flag')}>
              <span className="lp-nm">
                <span>{g(`names.${row.name}`)}</span>
              </span>
              {row.marks.map((mark, i) => (
                <span key={i}>
                  <span
                    className={`lp-mk lp-m${mark}`}
                    style={vars({ '--d': `${(r * 4 + i) * 40}ms` })}
                  >
                    {mark}
                  </span>
                </span>
              ))}
              <span className="lp-num lp-gb-avg">{avg(row.marks)}</span>
            </div>
          ))}
        </div>
        <div className="lp-trend">
          <div>
            <span className="lp-meta">{p('average')}</span>
            <b className="lp-num">4.1</b>
          </div>
          <svg viewBox="0 0 220 56" preserveAspectRatio="none">
            <path className="lp-trend-a" d="M2 44C30 40 44 30 72 32S118 18 146 20 190 8 218 6V56H2Z" />
            <path className="lp-trend-l" pathLength={1} d="M2 44C30 40 44 30 72 32S118 18 146 20 190 8 218 6" />
          </svg>
        </div>
        <div className="lp-marks-foot">
          <p className="lp-line">
            <Spark />
            {p('suggestion')}
          </p>
          <span className="lp-btn lp-btn-soft lp-btn-sm">
            <Icon name="download" />
            {p('download')}
          </span>
        </div>
      </div>
    </Play>
  )
}

const LIBRARY = [
  { key: 'One', c: 'var(--lp-amber)' },
  { key: 'Two', c: 'var(--lp-sky)' },
  { key: 'Three', c: 'var(--lp-red)' },
] as const
const WEEK = ['mon', 'tue', 'wed'] as const

/** Saved work: the library, with the week's calendar laid over its corner. */
export async function LibraryStage() {
  const s = await getTranslations('site.mock.school')
  const m = await getTranslations('site.mock')
  return (
    <Play className="lp-lib-stage" threshold={0.2}>
      <div aria-hidden="true" className="lp-lib">
        <div className="lp-search">
          <Icon name="search" />
          <span>{m('topbar.search')}</span>
        </div>
        <div className="lp-filters">
          <span data-on="">
            {s('subject')}: {m('composer.subjectValue')}
          </span>
          <span>
            {s('grade')}
            <Icon name="chev" />
          </span>
          <span>
            {s('type')}
            <Icon name="chev" />
          </span>
        </div>
        <ul className="lp-lib-list">
          {LIBRARY.map((item, i) => (
            <li key={item.key} style={vars({ '--c': item.c, '--d': `${0.2 + i * 0.12}s` })}>
              <span className="lp-file">
                <Icon name="note" />
              </span>
              <span>
                <b>{s(`library${item.key}`)}</b>
                <small>{s(`library${item.key}Meta`)}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden="true" className="lp-week">
        <div className="lp-obj-top">
          <b>{m('week.title')}</b>
          <span className="lp-chip lp-c-green">
            <Icon name="calendar" />
            {m('week.synced')}
          </span>
        </div>
        <ul>
          {WEEK.map((day) => (
            <li key={day}>
              <span className="lp-meta">{m(`week.days.${day}.label`)}</span>
              <b>{m(`week.days.${day}.lesson`)}</b>
              <span className="lp-num lp-meta">{m(`week.days.${day}.time`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Play>
  )
}
