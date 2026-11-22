import { getTranslations } from 'next-intl/server'
import { cx } from '@/lib/cx'
import { Icon, vars, type IconName } from './kit'
import { Play } from './Play'

/* For-schools objects: illustrations of the product, so `aria-hidden`. */

const STATS = [
  { key: 'teachers', value: '24' },
  { key: 'classes', value: '31' },
  { key: 'materials', value: '412' },
] as const
/** Share of the week's peak, Monday to Saturday. */
const BARS = [0.62, 0.8, 0.7, 1, 0.56, 0.32]
const TODAY = 3

/** The school's week at a glance: people, classes, and lessons prepared. */
export async function SchoolWeekCard() {
  const s = await getTranslations('site.mock.school')
  const p = await getTranslations('landing.pages.schools')
  const days = p('days').split(' ')
  return (
    <div className="lp-obj lp-school" aria-hidden="true">
      <div className="lp-obj-top">
        <b>{s('thisWeek')}</b>
        <span className="lp-av lp-a5">
          <Icon name="school" />
        </span>
      </div>
      <div className="lp-stats">
        {STATS.map((stat) => (
          <div key={stat.key}>
            <b className="lp-num">{stat.value}</b>
            <span>{s(stat.key)}</span>
          </div>
        ))}
      </div>
      <div className="lp-bars-box">
        <span className="lp-meta">{p('weekLabel')}</span>
        <div className="lp-bars">
          {BARS.map((h, i) => (
            <span key={i} data-today={i === TODAY ? '' : undefined}>
              <i style={vars({ '--h': h, '--i': i })} />
              <small>{days[i]}</small>
            </span>
          ))}
        </div>
      </div>
      <div className="lp-school-lib">
        <Icon name="layers" />
        <b>{s('sharedLibrary')}</b>
        <span className="lp-chip lp-c-sky">{p('libraryNew')}</span>
      </div>
    </div>
  )
}

const ITEMS = [
  { key: 'One', c: 'var(--lp-amber)', by: 'DK', tone: 'lp-a1' },
  { key: 'Two', c: 'var(--lp-sky)', by: 'AR', tone: 'lp-a3' },
  { key: 'Three', c: 'var(--lp-red)', by: 'NS', tone: 'lp-a2' },
] as const

/** The shared library, as wide as the page. */
export async function SharedLibraryCard() {
  const s = await getTranslations('site.mock.school')
  const m = await getTranslations('site.mock')
  return (
    <Play className="lp-reveal" threshold={0.2}>
      <div className="lp-obj lp-shared" aria-hidden="true">
        <div className="lp-shared-top">
          <b>{s('sharedLibrary')}</b>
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
        </div>
        <ul className="lp-lib-list">
          {ITEMS.map((item, i) => (
            <li key={item.key} style={vars({ '--c': item.c, '--d': `${0.15 + i * 0.12}s` })}>
              <span className="lp-file">
                <Icon name="note" />
              </span>
              <span>
                <b>{s(`library${item.key}`)}</b>
                <small>{s(`library${item.key}Meta`)}</small>
              </span>
              <span className={cx('lp-av', item.tone)}>{item.by}</span>
            </li>
          ))}
        </ul>
      </div>
    </Play>
  )
}

export const VALUE: { key: 'consistency' | 'library' | 'visibility' | 'roles'; icon: IconName }[] = [
  { key: 'consistency', icon: 'book' },
  { key: 'library', icon: 'layers' },
  { key: 'visibility', icon: 'chart' },
  { key: 'roles', icon: 'users' },
]

export const ROLES: { key: 'teacher' | 'head' | 'admin'; icon: IconName }[] = [
  { key: 'teacher', icon: 'book' },
  { key: 'head', icon: 'layers' },
  { key: 'admin', icon: 'school' },
]

export const ROLLOUT = ['one', 'two', 'three'] as const

export const ASSURANCE: { key: 'data' | 'exit' | 'pricing'; icon: IconName }[] = [
  { key: 'data', icon: 'shield' },
  { key: 'exit', icon: 'download' },
  { key: 'pricing', icon: 'calendar' },
]
