'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from '@app/ui'
import { cx } from '@/lib/cx'
import { Icon, Spark, vars, type IconName } from '@/components/landing/kit'
import { AccountFrame, AccountTitle, WallPanel } from '@/components/account/AccountShell'
import { Field } from '@/components/account/fields'
import { useUpdateProfile, useCompleteOnboarding } from '@/features/users/hooks/useProfile'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'
import { routes } from '@/lib/routes'

const SUBJECTS = [
  'math',
  'physics',
  'chemistry',
  'biology',
  'english',
  'uzbek',
  'history',
  'informatics',
  'russian',
  'geography',
  'art',
  'music',
  'pe',
  'other',
] as const

const EXPERIENCE_BANDS = [
  { key: 'new', years: 0 },
  { key: 'early', years: 2 },
  { key: 'mid', years: 6 },
  { key: 'veteran', years: 12 },
] as const

const THEME_OPTIONS: { value: ThemeMode; labelKey: string; icon: IconName }[] = [
  { value: 'light', labelKey: 'themeLight', icon: 'sun' },
  { value: 'dark', labelKey: 'themeDark', icon: 'moon' },
  { value: 'system', labelKey: 'themeSystem', icon: 'monitor' },
]

const RAIL_KEYS = ['subject', 'school', 'look', 'done'] as const
const LAST = RAIL_KEYS.length

/**
 * First run, in the landing's language. The questions sit on the white side;
 * on the wall beside them the teacher's own workspace card assembles itself
 * from the answers — their name, then the subject, the school, the theme —
 * so every answer visibly does something.
 */
export function OnboardingWizard({ firstName }: { firstName: string }) {
  const t = useTranslations('onboarding')
  const router = useRouter()
  const theme = useUiStore((state) => state.theme)
  const setTheme = useUiStore((state) => state.setTheme)
  const updateProfile = useUpdateProfile()
  const completeOnboarding = useCompleteOnboarding()

  // Welcome is an introduction. Steps 1–4 are the four actual setup states.
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [subjectKey, setSubjectKey] = useState<string>('')
  const [subjectOther, setSubjectOther] = useState('')
  const [experienceKey, setExperienceKey] = useState<string>('')
  const [school, setSchool] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  // A new step is a new question: take focus to its heading, so keyboard and
  // screen-reader users start reading from the top (never on first load).
  useEffect(() => {
    if (!moved.current) {
      moved.current = true
      return
    }
    title.current?.focus()
  }, [step])

  const resolvedSubject = useMemo(() => {
    if (!subjectKey) return ''
    if (subjectKey === 'other') return subjectOther.trim()
    return t(`subjects.${subjectKey}`)
  }, [subjectKey, subjectOther, t])

  async function complete(destination: string) {
    if (submitting) return
    setSubmitting(true)

    const patch: Record<string, unknown> = {}
    if (resolvedSubject) patch.subject = resolvedSubject
    if (school.trim()) patch.schoolName = school.trim()
    const band = EXPERIENCE_BANDS.find((item) => item.key === experienceKey)
    if (band) patch.experienceYears = band.years

    try {
      if (Object.keys(patch).length > 0) await updateProfile.mutateAsync(patch)
    } catch {
      toast.error(t('saveError'))
    }

    try {
      await completeOnboarding.mutateAsync()
    } catch {
      // Do not trap a new teacher if only the completion flag fails to save.
    }

    toast.success(t('savedToast'))
    router.push(destination)
    router.refresh()
  }

  const themeOption = THEME_OPTIONS.find((option) => option.value === theme) ?? THEME_OPTIONS[2]!
  const experience = experienceKey ? t(`experienceBands.${experienceKey}`) : ''
  const summary = [
    resolvedSubject ? { label: t('steps.subject'), value: resolvedSubject } : null,
    experience ? { label: t('steps.experience'), value: experience } : null,
    school.trim() ? { label: t('steps.school'), value: school.trim() } : null,
    { label: t('themeLabel'), value: t(themeOption.labelKey) },
  ].filter((item): item is { label: string; value: string } => item !== null)

  const heads = [
    {
      eyebrow: t('welcomeEyebrow'),
      lead: firstName ? t('welcomeLead') : undefined,
      text: firstName ? `${firstName}.` : t('welcomeTitleAnon'),
      body: t('welcomeBody'),
    },
    { eyebrow: t('profileEyebrow'), lead: t('subjectLead'), text: t('subjectTail'), body: t('subjectBody') },
    { eyebrow: t('profileEyebrow'), lead: t('schoolLead'), text: t('schoolTail'), body: t('schoolBody') },
    {
      eyebrow: t('personalizeEyebrow'),
      lead: t('personalizeLead'),
      text: t('personalizeTail'),
      body: t('personalizeBody'),
    },
    {
      eyebrow: t('doneEyebrow'),
      lead: firstName ? t('doneLead') : undefined,
      text: firstName ? `${firstName}.` : t('doneTitleAnon'),
      body: t('doneBody'),
    },
  ] as const
  const head = heads[step] ?? heads[0]

  const skip =
    step < LAST ? (
      <button
        type="button"
        className="ob-skip"
        onClick={() => void complete(routes.today({ welcome: true }))}
        disabled={submitting}
      >
        <span className="ob-skip-long">{t('skip')}</span>
        <span className="ob-skip-short">
          {t('skipShort')}
        </span>
      </button>
    ) : null

  return (
    <AccountFrame
      light="morning"
      actions={skip}
      wallNode={
        <WallPanel
          light="morning"
          say={<p className="ob-wall-k">{t('preview.label')}</p>}
          scene={
            <WorkspaceCard
              firstName={firstName}
              subject={resolvedSubject}
              school={school.trim()}
              experience={experience}
              theme={theme}
              done={step === LAST}
            />
          }
          note={
            <>
              <Icon name="info" />
              {t('changeLater')}
            </>
          }
        />
      }
      head={
        <>
          <ol className="ob-rail" aria-label={t('railTitle')}>
            {RAIL_KEYS.map((key, index) => {
              const state =
                step === 0 || index > step - 1 ? 'todo' : index === step - 1 ? 'current' : 'done'
              return (
                <li
                  key={key}
                  data-state={state}
                  aria-current={state === 'current' ? 'step' : undefined}
                >
                  <span>{t(`steps.${key}`)}</span>
                </li>
              )
            })}
          </ol>
          <div className="ob-in" key={step}>
            <span className="lp-kick">
              {head.eyebrow}
              {step > 0 ? (
                <>
                  <i aria-hidden="true" />
                  <span className="lp-num">
                    {t('preview.step', { current: step, total: LAST })}
                  </span>
                </>
              ) : null}
            </span>
            <h1 className="ac-title" ref={title} tabIndex={-1}>
              <AccountTitle lead={head.lead} text={head.text} />
            </h1>
            <p className="ac-sub">{head.body}</p>
          </div>
        </>
      }
    >
      <div className="ob-in ob-body" key={step}>
        {step === 0 ? (
          <>
            <ul className="ob-promises">
              {(['subject', 'look', 'edit'] as const).map((key) => (
                <li key={key}>
                  <Icon name="check" />
                  {t(`welcomePromises.${key}`)}
                </li>
              ))}
            </ul>
            <button type="button" className="lp-btn lp-btn-ink lp-submit" onClick={() => setStep(1)}>
              {t('welcomeStart')}
              <Icon name="arrow" className="lp-arr" />
            </button>
            <p className="ac-note">
              <Icon name="clock" />
              {t('estimate')}
            </p>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <div className="ob-groups">
              <Choices
                name="subject"
                label={`${t('subjectLead')} ${t('subjectTail')}`}
                hideLabel
                value={subjectKey}
                onChange={setSubjectKey}
                options={SUBJECTS.map((key) => ({ value: key, label: t(`subjects.${key}`) }))}
              />
              {subjectKey === 'other' ? (
                <Field
                  label={t('subjectOtherLabel')}
                  autoFocus
                  value={subjectOther}
                  onChange={(event) => setSubjectOther(event.target.value)}
                  placeholder={t('subjectOtherPlaceholder')}
                  maxLength={120}
                />
              ) : null}
              <Choices
                name="experience"
                label={t('experienceLabel')}
                value={experienceKey}
                onChange={setExperienceKey}
                options={EXPERIENCE_BANDS.map(({ key }) => ({
                  value: key,
                  label: t(`experienceBands.${key}`),
                }))}
              />
            </div>
            <Nav onBack={() => setStep(0)} onNext={() => setStep(2)} />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Field
              label={t('schoolLabel')}
              autoComplete="organization"
              value={school}
              onChange={(event) => setSchool(event.target.value)}
              placeholder={t('schoolPlaceholder')}
              maxLength={200}
            />
            <Note>{t('changeLater')}</Note>
            <Nav onBack={() => setStep(1)} onNext={() => setStep(3)} />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <div className="ob-group">
              <p className="ob-group-l" id="ob-theme-l">
                {t('themeLabel')}
              </p>
              <div className="ob-themes" role="radiogroup" aria-labelledby="ob-theme-l">
                {THEME_OPTIONS.map(({ value, labelKey, icon }) => (
                  <label key={value} className="ob-theme">
                    <input
                      type="radio"
                      name="ob-theme"
                      value={value}
                      checked={theme === value}
                      onChange={() => setTheme(value)}
                    />
                    <span className="ob-theme-pv" data-mode={value} aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="ob-theme-l">
                      <Icon name={icon} />
                      {t(labelKey)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <Note>{t('changeLater')}</Note>
            <Nav onBack={() => setStep(2)} onNext={() => setStep(4)} />
          </>
        ) : null}

        {step === 4 ? (
          <>
            <dl className="ob-summary">
              {summary.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
            <div className="ob-done">
              <button
                type="button"
                className="lp-btn lp-btn-ink lp-submit"
                onClick={() => void complete(routes.create({ kind: 'lesson' }))}
                disabled={submitting}
              >
                <Spark />
                {submitting ? t('saving') : t('generateLesson')}
              </button>
              <button
                type="button"
                className="lp-btn lp-btn-soft lp-submit"
                onClick={() => void complete(routes.today({ welcome: true }))}
                disabled={submitting}
              >
                {t('enterStudio')}
                <Icon name="arrow" className="lp-arr" />
              </button>
            </div>
          </>
        ) : null}
      </div>
    </AccountFrame>
  )
}

/** A single choice drawn as pills: real radios, so arrow keys move the choice. */
function Choices({
  name,
  label,
  hideLabel = false,
  value,
  onChange,
  options,
}: {
  name: string
  label: string
  hideLabel?: boolean
  value: string
  onChange: (next: string) => void
  options: { value: string; label: string }[]
}) {
  const id = `ob-${name}-l`
  return (
    <div className="ob-group">
      <p className={hideLabel ? 'lp-sr' : 'ob-group-l'} id={id}>
        {label}
      </p>
      <div className="ob-chips" role="radiogroup" aria-labelledby={id}>
        {options.map((option) => (
          <label key={option.value} className="ob-chip">
            <input
              type="radio"
              name={`ob-${name}`}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <Icon name="check" />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  )
}

/**
 * The teacher's workspace card, built from the answers so far. Unanswered
 * parts are quiet placeholders; an answer drops into place as it is given,
 * and the card takes the chosen theme.
 */
function WorkspaceCard({
  firstName,
  subject,
  school,
  experience,
  theme,
  done,
}: {
  firstName: string
  subject: string
  school: string
  experience: string
  theme: ThemeMode
  done: boolean
}) {
  const t = useTranslations('onboarding')
  const initial = firstName.trim().charAt(0).toUpperCase()
  return (
    <div className="ob-ws" data-theme={theme} aria-hidden="true">
      <div className="ob-ws-top">
        <span className="lp-av lp-a1">{initial || <Icon name="users" />}</span>
        <div className="ob-ws-who">
          <b>{firstName ? t('preview.hello', { name: firstName }) : t('preview.helloAnon')}</b>
          <span className="lp-meta">
            <Slot value={subject} width={86} />
            <span className="ob-ws-sep">·</span>
            <Slot value={school} width={110} />
          </span>
        </div>
      </div>
      <div className="ob-ws-next">
        <div className="lp-next-top">
          <span>{t('preview.next')}</span>
          <span className="lp-chip lp-c-white lp-num">09:00</span>
        </div>
        <p className="ob-ws-cls">
          <Slot value={subject ? `9-A · ${subject}` : ''} width={170} tall />
        </p>
        <p className="lp-meta">
          <Slot value={school} width={128} />
        </p>
      </div>
      <div className="ob-ws-foot">
        <Slot value={experience} width={92} chip />
        {done ? (
          <span className="lp-chip lp-c-green ob-fill">
            <Icon name="check" />
            {t('preview.ready')}
          </span>
        ) : null}
      </div>
      {done ? (
        <span className="lp-btn lp-btn-ink ob-ws-go ob-fill">
          <Spark />
          {t('generateLesson')}
        </span>
      ) : null}
    </div>
  )
}

/** An answer, or the grey bar it will replace. */
function Slot({
  value,
  width,
  tall = false,
  chip = false,
}: {
  value: string
  width: number
  tall?: boolean
  chip?: boolean
}) {
  if (!value) {
    return <i className={cx('ob-sk', tall && 'ob-sk-tall', chip && 'ob-sk-chip')} style={vars({ '--w': `${width}px` })} />
  }
  return (
    <span key={value} className={cx('ob-fill', chip && 'lp-chip ob-ws-chip')}>
      {value}
    </span>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="ac-note ob-note">
      <Icon name="info" />
      {children}
    </p>
  )
}

function Nav({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const t = useTranslations('onboarding')
  return (
    <div className="ob-nav">
      <button type="button" className="lp-btn lp-btn-soft ob-back" onClick={onBack}>
        <Icon name="back" />
        {t('back')}
      </button>
      <button type="button" className="lp-btn lp-btn-ink ob-next" onClick={onNext}>
        {t('continue')}
        <Icon name="arrow" className="lp-arr" />
      </button>
    </div>
  )
}
