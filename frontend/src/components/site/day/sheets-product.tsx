import { getTranslations } from 'next-intl/server'
import { Node, Sheet } from './kit'

export async function TodaySheet() {
  const t = await getTranslations('site.mock.dashboard')
  const lessons = [
    { time: '07:30', name: 'lessonOne', state: 'done' },
    { time: '09:00', name: 'lessonTwo', state: 'now' },
    { time: '11:00', name: 'lessonThree', state: 'next' },
  ] as const
  return (
    <Sheet className="uyd-product-sheet" aria-hidden="true">
      <header>
        <p className="uyd-sheet-caps">{t('today')}</p>
        <h3 className="uyd-sheet-title">{t('greeting')}</h3>
        <p className="uyd-body">{t('summary')}</p>
      </header>
      <ol className="uyd-today-thread">
        {lessons.map((lesson) => (
          <li key={lesson.time}>
            <Node state={lesson.state} />
            <time className="uyd-sheet-caps">{lesson.time}</time>
            <strong>{t(lesson.name)}</strong>
            {lesson.state === 'now' ? (
              <p>
                {t('topic')} · {t('room')}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
export async function BriefSheet() {
  const t = await getTranslations('site.mock')
  return (
    <Sheet className="uyd-product-sheet" aria-hidden="true">
      <header>
        <p className="uyd-sheet-caps">{t('dashboard.brief')}</p>
        <h3 className="uyd-sheet-title">7-B · {t('composer.subjectValue')}</h3>
        <p className="uyd-body">{t('composer.topicValue')}</p>
      </header>
      <div className="uyd-sheet-facts">
        <span>{t('composer.lengthValue')}</span>
        <span>28 {t('status.students').toLowerCase()}</span>
      </div>
      <p className="uyd-attention">
        <Node state="now" />
        <span>6 {t('dashboard.needExample')}</span>
      </p>
      <span className="uyd-note-open">{t('dashboard.prepareLesson')} →</span>
      <p className="uyd-sheet-caps uyd-section-sheet">{t('dashboard.outputs')}</p>
      <div className="uyd-output-list">
        {(['plan', 'slides', 'quiz'] as const).map((key) => (
          <span key={key}>{t(`materials.${key}`)}</span>
        ))}
      </div>
    </Sheet>
  )
}
export async function LiveSheet() {
  const t = await getTranslations('site.mock')
  return (
    <Sheet className="uyd-product-sheet" aria-hidden="true">
      <header>
        <p className="uyd-sheet-caps">{t('dashboard.class')}</p>
        <h3 className="uyd-sheet-title">7-B · {t('composer.subjectValue')}</h3>
      </header>
      <div className="uyd-live-blocks">
        <div>
          <span className="uyd-sheet-caps">{t('status.attendance')}</span>
          <strong>28 / 28</strong>
          <p>{t('dashboard.allPresent')}</p>
        </div>
        <div>
          <span className="uyd-sheet-caps">ClassScribe</span>
          <strong>{t('dashboard.recording')}</strong>
          <p>{t('dashboard.liveNotes')}</p>
        </div>
        <div>
          <span className="uyd-sheet-caps">{t('dashboard.teacherNotes')}</span>
          <p>{t('dashboard.notePrompt')}</p>
        </div>
      </div>
    </Sheet>
  )
}
export async function ResultsSheet() {
  const t = await getTranslations('site.mock')
  const names = await getTranslations('site.home.register.names')
  return (
    <Sheet className="uyd-product-sheet" aria-hidden="true">
      <header>
        <p className="uyd-sheet-caps">{t('rail.grades')}</p>
        <h3 className="uyd-sheet-title">7-B · {t('composer.subjectValue')}</h3>
      </header>
      <div className="uyd-result-summary">
        <div>
          <strong>28</strong>
          <span>{t('status.students')}</span>
        </div>
        <div>
          <strong>78%</strong>
          <span>{t('dashboard.wholeClass')}</span>
        </div>
        <div>
          <strong>6</strong>
          <span>
            <i className="uyd-sun-dot" /> {t('dashboard.needExample')}
          </span>
        </div>
      </div>
      <div className="uyd-result-table">
        <div className="uyd-sheet-caps">
          <span>{t('gradebook.student')}</span>
          <span>{t('dashboard.mark')}</span>
          <span>{t('dashboard.notes')}</span>
        </div>
        <div>
          <strong>{names('a')}</strong>
          <span>92%</span>
          <span>{t('dashboard.goodWork')}</span>
        </div>
        <div>
          <strong>{names('e')}</strong>
          <span>56%</span>
          <span>{t('dashboard.needExample')}</span>
        </div>
      </div>
    </Sheet>
  )
}
