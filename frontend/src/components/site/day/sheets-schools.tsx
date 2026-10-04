import { getTranslations } from 'next-intl/server'
import { Reveal } from '../Reveal'
import { Node, Sheet } from './kit'

export async function SchoolWeekSheet() {
  const t = await getTranslations('site.mock.school')
  const counts = [
    { key: 'teachers', value: '32' },
    { key: 'classes', value: '18' },
    { key: 'materials', value: '146' },
  ] as const
  return (
    <Sheet className="uyd-product-sheet" aria-hidden="true">
      <header>
        <h3 className="uyd-sheet-title">{t('thisWeek')}</h3>
        <span className="uyd-sheet-caps">{t('date')}</span>
      </header>
      <div className="uyd-school-counts">
        {counts.map((count) => (
          <div key={count.key}>
            <strong>{count.value}</strong>
            <span>{t(count.key)}</span>
          </div>
        ))}
      </div>
    </Sheet>
  )
}
export async function SharedLibrarySheet() {
  const t = await getTranslations('site.mock.school')
  const items = [
    { key: 'One', date: '12.04.2026' },
    { key: 'Two', date: '4.04.2026' },
    { key: 'Three', date: '28.03.2026' },
  ] as const
  return (
    <Sheet className="uyd-product-sheet uyd-library" aria-hidden="true">
      <header>
        <strong className="uyd-sheet-title">{t('sharedLibrary')}</strong>
        {(['subject', 'grade', 'type'] as const).map((key) => (
          <span className="uyd-sheet-caps" key={key}>
            {t(key)}
          </span>
        ))}
      </header>
      <div>
        {items.map((item) => (
          <article key={item.key}>
            <div>
              <strong>{t(`library${item.key}`)}</strong>
              <small>{t(`library${item.key}Meta`)}</small>
            </div>
            <time>{item.date}</time>
          </article>
        ))}
      </div>
    </Sheet>
  )
}
export async function PilotThread() {
  const t = await getTranslations('site.schools.rollout')
  return (
    <div className="uyd-pilot uyd-section-sheet">
      <Reveal>
        <Sheet className="uyd-thr-card">
          <ol>
            {(['one', 'two', 'three'] as const).map((key, i) => (
              <li key={key}>
                <Node state={i === 0 ? 'now' : 'next'} />
                <h3>{t(`steps.${key}.name`)}</h3>
                <p className="uyd-what">{t(`steps.${key}.text`)}</p>
              </li>
            ))}
          </ol>
        </Sheet>
      </Reveal>
    </div>
  )
}
