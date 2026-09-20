import { getTranslations } from 'next-intl/server'
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock3,
  FileText,
  Folder,
  GraduationCap,
  Headphones,
  HelpCircle,
  Home,
  ListChecks,
  MapPin,
  MoreHorizontal,
  Play,
  Presentation,
  Search,
  Settings,
  Users,
  Video,
  Waves,
} from 'lucide-react'

type RailKey =
  | 'today'
  | 'calendar'
  | 'lessons'
  | 'materials'
  | 'presentations'
  | 'quizzes'
  | 'library'
  | 'scribe'
  | 'classes'
  | 'grades'
  | 'support'

const RAIL = [
  {
    group: 'daily',
    items: [
      { key: 'today', icon: Home },
      { key: 'calendar', icon: CalendarDays },
    ],
  },
  {
    group: 'prep',
    items: [
      { key: 'lessons', icon: FileText },
      { key: 'materials', icon: BookOpen },
      { key: 'presentations', icon: Presentation },
      { key: 'quizzes', icon: ListChecks },
      { key: 'library', icon: Folder },
      { key: 'scribe', icon: Waves },
    ],
  },
  {
    group: 'students',
    items: [
      { key: 'classes', icon: Users },
      { key: 'grades', icon: BarChart3 },
      { key: 'support', icon: GraduationCap },
    ],
  },
] as const

async function ProductRail({ active = 'today' }: { active?: RailKey }) {
  const t = await getTranslations('site.mock.rail')

  return (
    <aside className="uya-product-rail">
      <p className="uya-product-wordmark">Ustoz</p>
      <div className="uya-product-rail-groups">
        {RAIL.map((group) => (
          <div className="uya-product-rail-group" key={group.group}>
            <p>{t(`groups.${group.group}`)}</p>
            {group.items.map((item) => (
              <span key={item.key} data-active={active === item.key ? 'true' : undefined}>
                <item.icon aria-hidden="true" />
                {t(item.key)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="uya-product-rail-foot">
        <span>
          <Settings aria-hidden="true" /> {t('settings')}
        </span>
        <span>
          <HelpCircle aria-hidden="true" /> {t('help')}
        </span>
      </div>
    </aside>
  )
}

async function ProductTopbar() {
  const t = await getTranslations('site.mock.topbar')

  return (
    <div className="uya-product-topbar">
      <span className="uya-product-search">
        <Search aria-hidden="true" />
        {t('search')}
      </span>
      <span className="uya-product-locale">
        {t('locale')} <ChevronDown aria-hidden="true" />
      </span>
      <span className="uya-product-bell">
        <Bell aria-hidden="true" /> <i />
      </span>
      <span className="uya-product-avatar">{t('initials')}</span>
    </div>
  )
}

/** The approved, calmer dashboard: one dominant next lesson, an open timeline,
 * four quiet actions, and only the two students who need attention now. */
export async function DashboardPreview() {
  const t = await getTranslations('site.mock.dashboard')

  const lessons = [
    { time: '07:30', name: t('lessonOne'), state: t('done'), tone: 'done' },
    { time: '09:00', name: t('lessonTwo'), state: t('next'), tone: 'next' },
    { time: '11:00', name: t('lessonThree'), state: '', tone: 'later' },
  ]

  const actions = [
    { icon: FileText, label: t('createLesson') },
    { icon: BookOpen, label: t('prepareMaterial') },
    { icon: BarChart3, label: t('enterGrades') },
    { icon: Video, label: t('recordLesson') },
  ]

  return (
    <div className="uya-dashboard" aria-hidden="true">
      <ProductRail />
      <div className="uya-product-main">
        <ProductTopbar />
        <div className="uya-dashboard-body">
          <header className="uya-dashboard-welcome">
            <h3>{t('greeting')}</h3>
            <p>{t('date')}</p>
            <p>{t('summary')}</p>
          </header>

          <div className="uya-dashboard-primary">
            <section className="uya-next-lesson">
              <p>{t('nextLesson')}</p>
              <time>09:00 – 09:45</time>
              <h4>{t('lessonTwo')}</h4>
              <strong>{t('topic')}</strong>
              <span><MapPin aria-hidden="true" /> {t('room')}</span>
              <span><Clock3 aria-hidden="true" /> {t('starts')}</span>
              <div>
                <button type="button" tabIndex={-1}><Play aria-hidden="true" /> {t('openClass')}</button>
                <button type="button" tabIndex={-1}><FileText aria-hidden="true" /> {t('prepareLesson')}</button>
              </div>
            </section>

            <section className="uya-today-list">
              <h4>{t('today')}</h4>
              <ol>
                {lessons.map((lesson) => (
                  <li key={lesson.time} data-tone={lesson.tone}>
                    <time>{lesson.time}</time>
                    <i />
                    <strong>{lesson.name}</strong>
                    {lesson.state ? <span>{lesson.state}</span> : null}
                  </li>
                ))}
              </ol>
              <p>{t('oneMore')} <ChevronRight aria-hidden="true" /></p>
            </section>
          </div>

          <section className="uya-dashboard-actions">
            <h4>{t('start')}</h4>
            <div>
              {actions.map((action) => (
                <span key={action.label}>
                  <action.icon aria-hidden="true" /> {action.label}
                </span>
              ))}
            </div>
          </section>

          <section className="uya-attention">
            <h4>{t('attention')}</h4>
            <div className="uya-attention-row">
              <i /> <strong>Sardor Abrorov</strong> <span>9-A</span>
              <span>{t('missing')}</span> <span>{t('recent')} 42%</span>
            </div>
            <div className="uya-attention-row">
              <i /> <strong>Dilnoza Nurmatova</strong> <span>9-A</span>
              <span>{t('attendance')} 78%</span> <span>{t('recent')} 56%</span>
            </div>
            <p>{t('viewAll')} <ChevronRight aria-hidden="true" /></p>
          </section>
        </div>
      </div>
    </div>
  )
}

async function MiniShell({
  active,
  title,
  children,
}: {
  active: RailKey
  title: string
  children: React.ReactNode
}) {
  const t = await getTranslations('site.mock.rail')
  return (
    <div className="uya-mini-shell" aria-hidden="true">
      <aside>
        <p>Ustoz</p>
        <span data-active={active === 'today' ? 'true' : undefined}><Home /> {t('today')}</span>
        <span data-active={active === 'lessons' ? 'true' : undefined}><FileText /> {t('lessons')}</span>
        <span data-active={active === 'scribe' ? 'true' : undefined}><Waves /> {t('scribe')}</span>
        <span data-active={active === 'grades' ? 'true' : undefined}><BarChart3 /> {t('grades')}</span>
      </aside>
      <div className="uya-mini-main">
        <header><h4>{title}</h4><MoreHorizontal aria-hidden="true" /></header>
        {children}
      </div>
    </div>
  )
}

export async function ClassBriefPreview() {
  const t = await getTranslations('site.mock')
  return (
    <MiniShell active="lessons" title={t('dashboard.brief')}>
      <div className="uya-brief-card">
        <span className="uya-file-icon"><FileText /></span>
        <div>
          <strong>7-B · {t('composer.subjectValue')}</strong>
          <p>{t('composer.topicValue')}</p>
          <small><Clock3 /> {t('composer.lengthValue')} <Users /> 28 {t('status.students').toLowerCase()}</small>
        </div>
        <span className="uya-warning"><Circle /> 6 {t('dashboard.needExample')}</span>
        <button type="button" tabIndex={-1}>{t('dashboard.prepareLesson')}</button>
      </div>
      <div className="uya-output-line">
        <span>{t('dashboard.outputs')}</span>
        <span><FileText /> {t('materials.plan')}</span>
        <span><Presentation /> {t('materials.slides')}</span>
        <span><ListChecks /> {t('materials.quiz')}</span>
      </div>
    </MiniShell>
  )
}

export async function LiveLessonPreview() {
  const t = await getTranslations('site.mock')
  return (
    <MiniShell active="scribe" title={`7-B · ${t('composer.subjectValue')}`}>
      <div className="uya-live-tabs"><span data-active="true">{t('dashboard.class')}</span><span>{t('rail.materials')}</span><span>{t('rail.students')}</span></div>
      <div className="uya-live-grid">
        <div><small>{t('status.attendance')}</small><strong>28 / 28</strong><i><b /></i><p>{t('dashboard.allPresent')}</p></div>
        <div><small>ClassScribe</small><strong><Waves /> {t('dashboard.recording')}</strong><i className="uya-wave-line" /><p>{t('dashboard.liveNotes')}</p></div>
        <div><small>{t('dashboard.teacherNotes')}</small><p>{t('dashboard.notePrompt')}</p></div>
      </div>
    </MiniShell>
  )
}

export async function ResultsPreview() {
  const t = await getTranslations('site.mock')
  return (
    <MiniShell active="grades" title={`7-B · ${t('composer.subjectValue')}`}>
      <div className="uya-result-summary">
        <span><Users /> <b>28</b> {t('status.students')}</span>
        <span><BarChart3 /> <b>78%</b> {t('dashboard.wholeClass')}</span>
        <span className="uya-result-warn"><Circle /> <b>6</b> {t('dashboard.needExample')}</span>
      </div>
      <div className="uya-result-table">
        <div><small>{t('gradebook.student')}</small><small>{t('dashboard.mark')}</small><small>{t('dashboard.notes')}</small></div>
        <div><strong>Sardor Abrorov</strong><span>92%</span><span>{t('dashboard.goodWork')}</span></div>
        <div><strong>Dilnoza Nurmatova</strong><span>56%</span><span>{t('dashboard.needExample')}</span></div>
      </div>
    </MiniShell>
  )
}

export async function ContinuityPreview() {
  const t = await getTranslations('site.mock.dashboard')
  const points = [
    { state: 'done', title: t('taught'), text: t('taughtText') },
    { state: 'active', title: t('checked'), text: t('checkedText') },
    { state: 'next', title: t('nextStep'), text: t('nextText') },
  ]
  return (
    <div className="uya-continuity" aria-hidden="true">
      {points.map((point) => (
        <div key={point.state} data-state={point.state}>
          <span>{point.state === 'done' ? <Check /> : null}</span>
          <strong>{point.title}</strong>
          <p>{point.text}</p>
        </div>
      ))}
    </div>
  )
}

export async function ResultBarsPreview() {
  const t = await getTranslations('site.mock.dashboard')
  return (
    <div className="uya-result-bars" aria-hidden="true">
      <div><span>{t('wholeClass')}</span><i><b style={{ width: '78%' }} /></i><strong>78%</strong></div>
      <div><span>{t('needExample')}</span><i><b style={{ width: '24%' }} /></i><strong>6</strong></div>
    </div>
  )
}

export async function SchoolOverviewPreview() {
  const t = await getTranslations('site.mock.school')
  const rows = [
    { icon: Users, value: '32', label: t('teachers') },
    { icon: Presentation, value: '18', label: t('classes') },
    { icon: FileText, value: '146', label: t('materials') },
  ]
  return (
    <div className="uya-school-overview" aria-hidden="true">
      <aside><p>Ustoz</p><span data-active="true"><Users /> {t('teachers')}</span><span><Presentation /> {t('classes')}</span><span><BookOpen /> {t('sharedLibrary')}</span></aside>
      <section>
        <header><h4>{t('thisWeek')}</h4><time>{t('date')}</time></header>
        <div>{rows.map((row) => <span key={row.label}><i><row.icon /></i><b>{row.value}</b> {row.label}<ChevronRight /></span>)}</div>
      </section>
    </div>
  )
}

export async function SharedLibraryPreview() {
  const t = await getTranslations('site.mock.school')
  const items = [
    { title: t('libraryOne'), meta: t('libraryOneMeta'), date: '12 Apr 2026', tone: 'blue' },
    { title: t('libraryTwo'), meta: t('libraryTwoMeta'), date: '4 Apr 2026', tone: 'gold' },
    { title: t('libraryThree'), meta: t('libraryThreeMeta'), date: '28 Mar 2026', tone: 'ink' },
  ]
  return (
    <div className="uya-library" aria-hidden="true">
      <header><strong>Ustoz <i>/</i> {t('sharedLibrary')}</strong><span>{t('subject')} <ChevronDown /></span><span>{t('grade')} <ChevronDown /></span><span>{t('type')} <ChevronDown /></span><button type="button" tabIndex={-1}><Search /></button></header>
      <div>{items.map((item) => <article key={item.title}><i data-tone={item.tone}><FileText /></i><span><strong>{item.title}</strong><small>{item.meta}</small></span><time>{item.date}</time><MoreHorizontal /></article>)}</div>
    </div>
  )
}

export function PilotTimeline({ labels }: { labels: [string, string, string] }) {
  return (
    <div className="uya-pilot" aria-hidden="true">
      {labels.map((label, index) => <span key={label} data-step={index + 1}><i>{index + 1}</i><b>{label}</b></span>)}
    </div>
  )
}
