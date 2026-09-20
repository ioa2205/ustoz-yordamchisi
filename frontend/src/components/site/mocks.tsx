import type { CSSProperties } from 'react'
import { getTranslations } from 'next-intl/server'
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Circle,
  Clock,
  FileText,
  Folder,
  HeartHandshake,
  HelpCircle,
  Home,
  ListChecks,
  MoreHorizontal,
  Presentation,
  PenLine,
  Save,
  Search,
  Settings,
  Target,
  Users,
  Waves,
} from 'lucide-react'
import { BrandMark } from './primitives'

/**
 * Product "screenshots", drawn in HTML.
 *
 * Real screenshots would be stale within a sprint, would need a light and a
 * dark capture, three language variants and a 2× asset each, and would blur on
 * a phone. These are built from the same tokens as the rest of the page, so
 * they translate, they theme, they stay sharp, and they cost no image weight.
 * Every one is `aria-hidden` with a text caption nearby: they are illustration,
 * not content a screen reader should read out cell by cell.
 */

/**
 * The product's real navigation, from the design system sheet: three named
 * groups, then settings and help pinned under a divider. Marketing screenshots
 * that invent a simpler menu than the product has are a promise the first login
 * immediately breaks, so this mirrors the app.
 */
const RAIL_GROUPS = [
  {
    group: 'daily',
    items: [
      { icon: Home, key: 'today', active: true },
      { icon: CalendarDays, key: 'calendar' },
    ],
  },
  {
    group: 'prep',
    items: [
      { icon: FileText, key: 'lessons' },
      { icon: Folder, key: 'materials' },
      { icon: BookMarked, key: 'library' },
      { icon: Waves, key: 'scribe' },
    ],
  },
  {
    group: 'students',
    items: [
      { icon: Users, key: 'classes' },
      { icon: BarChart3, key: 'grades' },
      { icon: HeartHandshake, key: 'support' },
    ],
  },
] as const

const RAIL_FOOT = [
  { icon: Settings, key: 'settings' },
  { icon: HelpCircle, key: 'help' },
] as const

const STAGES = ['open', 'teach', 'practice', 'check', 'close'] as const

/** The app sidebar: brand, collapse affordance, grouped sections. */
async function AppRail() {
  const t = await getTranslations('site.mock.rail')
  return (
    <div className="uy-app-rail">
      <div className="uy-app-rail-top">
        <BrandMark />
        <ChevronsLeft size={15} />
      </div>
      <div className="uy-app-rail-scroll">
        {RAIL_GROUPS.map((section) => (
          <div key={section.group} className="uy-app-group">
            <p className="uy-app-group-label">{t(`groups.${section.group}`)}</p>
            {section.items.map((item) => (
              <span
                key={item.key}
                className="uy-app-item"
                data-active={'active' in item && item.active ? 'true' : 'false'}
              >
                <item.icon size={17} />
                {t(item.key)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="uy-app-rail-foot">
        {RAIL_FOOT.map((item) => (
          <span key={item.key} className="uy-app-item">
            <item.icon size={17} />
            {t(item.key)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The app top bar: command search, locale, notifications, the teacher. */
async function AppTopBar() {
  const t = await getTranslations('site.mock.topbar')
  return (
    <div className="uy-app-top">
      <span className="uy-app-search">
        <Search size={15} />
        <span>{t('search')}</span>
        <kbd>⌘K</kbd>
      </span>
      <span className="uy-app-top-locale">
        {t('locale')}
        <ChevronDown size={13} />
      </span>
      <span className="uy-app-bell">
        <Bell size={16} />
        <i />
      </span>
      <span className="uy-app-user">
        <span className="uy-app-avatar">{t('initials')}</span>
        <b>{t('user')}</b>
        <ChevronDown size={13} />
      </span>
    </div>
  )
}

/** Hero: the lesson composer, inside the real app shell. */
export async function LessonComposerMock() {
  const t = await getTranslations('site.mock')

  return (
    // `.uy-mock` owns `container-type`, and a container query cannot style the
    // container it measures — so the shell grid is a child of the sheet.
    <div className="uy-sheet uy-sheet-lift uy-mock" aria-hidden="true">
      <div className="uy-app">
        <AppRail />

        <div className="uy-app-main">
          <AppTopBar />

          <div className="uy-mock-bar">
            <div className="uy-mock-title">
              {t('composer.title')}
              <span className="uy-tag uy-tag-mute">{t('composer.draft')}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="uy-field-box" style={{ padding: '6px 11px', fontSize: 12.5 }}>
                <Save size={14} />
                {t('composer.save')}
              </span>
              <MoreHorizontal size={16} style={{ color: 'var(--uy-ink-3)' }} />
            </div>
          </div>

          <div className="uy-mock-body" data-panes="2">
            <div
              className="uy-mock-pane"
              style={{ display: 'grid', gap: 12, alignContent: 'start' }}
            >
              <Field label={t('composer.subject')} value={t('composer.subjectValue')} select />
              <Field label={t('composer.grade')} value={t('composer.gradeValue')} select />
              <Field label={t('composer.topic')} value={t('composer.topicValue')} />
              <Field label={t('composer.length')} value={t('composer.lengthValue')} select />
              <span className="uy-generate">
                <PenLine size={15} />
                {t('composer.generate')}
              </span>
            </div>

            <div
              className="uy-mock-pane"
              style={{ display: 'grid', gap: 14, alignContent: 'start' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div className="uy-tabs">
                  <span className="uy-tab" data-active="true">
                    <FileText size={14} />
                    {t('composer.tabs.plan')}
                  </span>
                  <span className="uy-tab">
                    <Presentation size={14} />
                    {t('composer.tabs.slides')}
                  </span>
                  <span className="uy-tab">
                    <ListChecks size={14} />
                    {t('composer.tabs.quiz')}
                  </span>
                </div>
                <span className="uy-tag">
                  <CheckCircle2 size={13} />
                  {t('composer.ready')}
                </span>
              </div>

              <p
                style={{
                  fontFamily: 'var(--uy-display)',
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: 'var(--uy-ink)',
                }}
              >
                {t('composer.topicValue')}
              </p>

              <div className="uy-callout">
                <Target size={16} />
                <span>
                  <b>{t('composer.objective')}</b>
                  <p>{t('composer.objectiveText')}</p>
                </span>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--uy-ink)',
                    }}
                  >
                    <Clock size={14} style={{ color: 'var(--uy-ink-3)' }} />
                    {t('composer.stagesTitle')}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--uy-ink-3)' }}>
                    {t('composer.lengthValue')}
                  </span>
                </div>
                <ol className="uy-steps">
                  {STAGES.map((stage) => (
                    <li key={stage} className="uy-step">
                      <span className="uy-step-dot" />
                      <time>{t(`composer.stages.${stage}.time`)}</time>
                      <span>
                        <b>{t(`composer.stages.${stage}.name`)}</b>
                        <p>{t(`composer.stages.${stage}.text`)}</p>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, value, select }: { label: string; value: string; select?: boolean }) {
  return (
    <span className="uy-field">
      <span>{label}</span>
      <span className="uy-field-box">
        {value}
        {select ? <ChevronDown size={15} /> : null}
      </span>
    </span>
  )
}

/**
 * The home hero's artefact: one lesson, drawn to the scale of the clock.
 *
 * Not the application window. A screenshot of an app is a picture of software;
 * this is the thing the software makes, and the only thing a teacher actually
 * cares whether we get right. Each stage's rule is as long as the stage is
 * long, so the shape of a 45-minute period — twenty minutes of practice
 * carrying the middle of it — is legible before a word is read. Every string
 * comes from the same `composer` block the product mocks use, so the lesson on
 * the home page and the lesson inside the app can never say different things.
 */
export async function LessonPlanMock() {
  const t = await getTranslations('site.mock.composer')
  const stages = [
    { key: 'open', min: 5 },
    { key: 'teach', min: 10 },
    { key: 'practice', min: 20 },
    { key: 'check', min: 7 },
    { key: 'close', min: 3 },
  ] as const
  const outputs = [
    { key: 'plan', icon: FileText },
    { key: 'slides', icon: Presentation },
    { key: 'quiz', icon: ListChecks },
  ] as const

  return (
    <article className="uy-sheet uy-sheet-lift uy-plan-sheet" aria-hidden="true">
      <header className="uy-plan-head">
        <span>
          {t('subjectValue')} · {t('gradeValue')}
        </span>
        <span className="uy-num">{t('lengthValue')}</span>
      </header>

      <div className="uy-plan-body">
        <h3 className="uy-plan-title">{t('topicValue')}</h3>
        <p className="uy-plan-aim">
          <b>{t('objective')}</b> {t('objectiveText')}
        </p>

        <ol className="uy-plan-stages">
          {stages.map((stage) => (
            <li key={stage.key} style={{ '--min': stage.min } as CSSProperties}>
              <span className="uy-plan-min uy-num">{t(`stages.${stage.key}.time`)}</span>
              <span className="uy-plan-rule" />
              <span className="uy-plan-stage">
                <b>{t(`stages.${stage.key}.name`)}</b>
                <em>{t(`stages.${stage.key}.text`)}</em>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <footer className="uy-plan-foot">
        {outputs.map((output) => (
          <span key={output.key}>
            <output.icon size={15} />
            {t(`tabs.${output.key}`)}
          </span>
        ))}
        <span className="uy-tag">
          <CheckCircle2 size={14} />
          {t('ready')}
        </span>
      </footer>
    </article>
  )
}

/** Workflow step 1 — the brief. */
export async function BriefMock() {
  const t = await getTranslations('site.mock')
  return (
    <div className="uy-sheet uy-mock" aria-hidden="true">
      <div className="uy-mock-pane" style={{ display: 'grid', gap: 10 }}>
        <Field label={t('composer.subject')} value={t('composer.subjectValue')} select />
        <Field label={t('composer.grade')} value={t('composer.gradeValue')} select />
        <Field label={t('composer.topic')} value={t('composer.topicValue')} />
      </div>
    </div>
  )
}

/** Workflow step 2 — what comes out. */
export async function MaterialsMock() {
  const t = await getTranslations('site.mock')
  const rows = [
    { icon: FileText, key: 'plan' },
    { icon: Presentation, key: 'slides' },
    { icon: ListChecks, key: 'quiz' },
  ] as const
  return (
    <div className="uy-sheet uy-mock" aria-hidden="true">
      <div className="uy-mock-pane">
        <div className="uy-rows">
          {rows.map((row) => (
            <span key={row.key}>
              <row.icon size={16} />
              {t(`materials.${row.key}`)}
              <ChevronRight size={15} className="uy-rows-end" />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Workflow step 3 — the class, after the lesson. */
export async function ClassStatusMock() {
  const t = await getTranslations('site.mock')
  return (
    <div className="uy-sheet uy-mock" aria-hidden="true">
      <div className="uy-mock-pane" style={{ display: 'grid', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <b style={{ fontSize: 13.5, color: 'var(--uy-ink)' }}>{t('status.title')}</b>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--uy-accent-text)',
            }}
          >
            {t('status.all')}
            <ChevronRight size={13} />
          </span>
        </div>
        <dl style={{ display: 'grid', gap: 10 }}>
          <StatusRow icon={<Users size={15} />} label={t('status.students')} value="24" />
          <StatusRow
            icon={<Circle size={11} fill="var(--uy-ok)" stroke="none" />}
            label={t('status.attendance')}
            value="22 / 24"
          />
          <StatusRow icon={<BarChart3 size={15} />} label={t('status.average')} value="4.1" />
          <StatusRow
            icon={<Circle size={11} fill="var(--uy-coral)" stroke="none" />}
            label={t('status.attention')}
            value="3"
          />
        </dl>
      </div>
    </div>
  )
}

function StatusRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 16,
          color: 'var(--uy-ink-3)',
        }}
      >
        {icon}
      </span>
      <dt style={{ fontSize: 13, color: 'var(--uy-ink-2)' }}>{label}</dt>
      <dd
        style={{
          marginInlineStart: 'auto',
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--uy-ink)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </dd>
    </div>
  )
}

const WAVE = [
  0.3, 0.6, 0.9, 0.45, 0.75, 1, 0.5, 0.35, 0.8, 0.6, 0.95, 0.4, 0.7, 0.55, 0.85, 0.3, 0.65, 0.9,
  0.5, 0.75, 0.4, 0.6, 0.95, 0.45, 0.8, 0.35, 0.7, 1, 0.55, 0.3,
]

/** ClassScribe, live. Sits inside a dark band, so it uses band tokens. */
export async function ScribeMock() {
  const t = await getTranslations('site.mock')
  const lines = ['a', 'b', 'c'] as const
  const next = [
    { icon: Circle, key: 'students', tone: 'coral' },
    { icon: FileText, key: 'practice', tone: 'ink' },
    { icon: Users, key: 'parents', tone: 'ink' },
  ] as const

  return (
    <div
      aria-hidden="true"
      className="uy-mock uy-dark-panel"
      style={{
        border: '1px solid var(--uy-line-band)',
        borderRadius: 'var(--uy-r-lg)',
        background: 'var(--uy-band-2)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 16px',
          borderBottom: '1px solid var(--uy-line-band)',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontFamily: 'var(--uy-display)',
            fontWeight: 800,
            fontSize: 15,
            letterSpacing: '-0.028em',
            color: 'var(--uy-on-band)',
          }}
        >
          <BarChart3 size={16} style={{ color: 'var(--uy-accent)' }} />
          ClassScribe
        </span>
        <span
          className="uy-num"
          style={{
            fontSize: 12.5,
            color: 'var(--uy-on-band-2)',
            marginInlineStart: 'auto',
          }}
        >
          32:18
        </span>
        <span className="uy-rec" />
        <span className="uy-wave" style={{ flex: 1, minWidth: 0, maxWidth: 220 }}>
          {WAVE.map((h, i) => (
            <i key={i} style={{ '--h': h, '--i': i } as React.CSSProperties} />
          ))}
        </span>
      </div>

      <div className="uy-scribe-body">
        <div style={{ padding: 16, minWidth: 0 }}>
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--uy-on-band-2)',
              marginBottom: 14,
            }}
          >
            {t('scribe.transcript')}
          </p>
          <ul style={{ display: 'grid', gap: 14 }}>
            {lines.map((line) => (
              <li key={line} style={{ display: 'flex', gap: 11 }}>
                <span
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: 'var(--uy-band)',
                    color: 'var(--uy-accent)',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {t(`scribe.lines.${line}.badge`)}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span
                    style={{
                      display: 'flex',
                      gap: 8,
                      fontSize: 12,
                      color: 'var(--uy-on-band-2)',
                    }}
                  >
                    <span className="uy-num">{t(`scribe.lines.${line}.time`)}</span>
                    <span>{t(`scribe.lines.${line}.who`)}</span>
                  </span>
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--uy-on-band)',
                      marginTop: 2,
                    }}
                  >
                    {t(`scribe.lines.${line}.text`)}
                  </p>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          style={{
            padding: 16,
            minWidth: 0,
            borderTop: '1px solid var(--uy-line-band)',
          }}
        >
          <p
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--uy-on-band-2)',
              marginBottom: 14,
            }}
          >
            {t('scribe.next')}
          </p>
          <ul style={{ display: 'grid', gap: 8 }}>
            {next.map((item) => (
              <li
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '11px 13px',
                  borderRadius: 10,
                  background: 'var(--uy-band)',
                  fontSize: 13,
                  color: 'var(--uy-on-band)',
                }}
              >
                {item.tone === 'coral' ? (
                  <Circle size={10} fill="var(--uy-coral)" stroke="none" />
                ) : (
                  <item.icon size={15} style={{ color: 'var(--uy-on-band-2)' }} />
                )}
                <span style={{ minWidth: 0 }}>{t(`scribe.items.${item.key}`)}</span>
                <ChevronRight
                  size={15}
                  style={{
                    marginInlineStart: 'auto',
                    color: 'var(--uy-on-band-2)',
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** Gradebook — used on the features page. */
export async function GradebookMock() {
  const t = await getTranslations('site.mock')
  const students = ['a', 'b', 'c', 'd'] as const
  const marks: Record<(typeof students)[number], string[]> = {
    a: ['5', '4', '5', '5'],
    b: ['4', '4', '3', '4'],
    c: ['3', '3', '4', '3'],
    d: ['5', '5', '5', '4'],
  }
  const averages = { a: '4.8', b: '3.8', c: '3.3', d: '4.8' }

  return (
    <div className="uy-sheet uy-mock" aria-hidden="true">
      <div className="uy-mock-bar">
        <span className="uy-mock-title" style={{ fontSize: 15 }}>
          {t('gradebook.title')}
        </span>
        <span className="uy-tag uy-tag-mute">{t('gradebook.term')}</span>
      </div>
      <div className="uy-mock-pane" style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            minWidth: 320,
            borderCollapse: 'collapse',
            fontSize: 13,
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  textAlign: 'start',
                  fontWeight: 500,
                  fontSize: 11.5,
                  color: 'var(--uy-ink-3)',
                  paddingBottom: 10,
                }}
              >
                {t('gradebook.student')}
              </th>
              {['w1', 'w2', 'w3', 'w4'].map((week) => (
                <th
                  key={week}
                  style={{
                    fontWeight: 500,
                    fontSize: 11.5,
                    color: 'var(--uy-ink-3)',
                    paddingBottom: 10,
                    width: 42,
                  }}
                >
                  {t(`gradebook.${week}`)}
                </th>
              ))}
              <th
                style={{
                  fontWeight: 500,
                  fontSize: 11.5,
                  color: 'var(--uy-ink-3)',
                  paddingBottom: 10,
                  width: 54,
                }}
              >
                {t('gradebook.average')}
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student} style={{ borderTop: '1px solid var(--uy-line-2)' }}>
                <td
                  style={{
                    padding: '11px 8px 11px 0',
                    fontWeight: 500,
                    color: 'var(--uy-ink)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t(`gradebook.names.${student}`)}
                </td>
                {marks[student].map((mark, index) => (
                  <td
                    key={index}
                    className="uy-num"
                    style={{ textAlign: 'center', color: 'var(--uy-ink-2)' }}
                  >
                    {mark}
                  </td>
                ))}
                <td
                  className="uy-num"
                  style={{
                    textAlign: 'center',
                    fontWeight: 700,
                    color: Number(averages[student]) < 3.5 ? 'var(--uy-coral)' : 'var(--uy-ink)',
                  }}
                >
                  {averages[student]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** The week, as an agenda — used on the how-it-works page. */
export async function WeekMock() {
  const t = await getTranslations('site.mock')
  const days = ['mon', 'tue', 'wed'] as const
  return (
    <div className="uy-sheet uy-mock" aria-hidden="true">
      <div className="uy-mock-bar">
        <span className="uy-mock-title" style={{ fontSize: 15 }}>
          {t('week.title')}
        </span>
        <span className="uy-tag">
          <CalendarPlus size={13} />
          {t('week.synced')}
        </span>
      </div>
      <div className="uy-mock-pane" style={{ display: 'grid', gap: 16 }}>
        {days.map((day) => (
          <div key={day}>
            <p
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.13em',
                textTransform: 'uppercase',
                color: 'var(--uy-ink-3)',
                marginBottom: 8,
              }}
            >
              {t(`week.days.${day}.label`)}
            </p>
            <div className="uy-rows">
              <span>
                <BookOpen size={15} />
                {t(`week.days.${day}.lesson`)}
                <span className="uy-rows-end">{t(`week.days.${day}.time`)}</span>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
