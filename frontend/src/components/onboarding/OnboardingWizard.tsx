'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Info,
  Monitor,
  Moon,
  PenLine,
  School,
  Sun,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { toast } from '@app/ui'
import { LanguageMenu } from '@/components/site/controls'
import { Field } from '@/components/account/fields'
import { useUpdateProfile, useCompleteOnboarding } from '@/features/users/hooks/useProfile'
import { useUiStore, type ThemeMode } from '@/stores/ui-store'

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

const THEME_OPTIONS: { value: ThemeMode; labelKey: string; Icon: LucideIcon }[] = [
  { value: 'light', labelKey: 'themeLight', Icon: Sun },
  { value: 'dark', labelKey: 'themeDark', Icon: Moon },
  { value: 'system', labelKey: 'themeSystem', Icon: Monitor },
]

const RAIL_KEYS = ['subject', 'school', 'look', 'done'] as const
const LAST = RAIL_KEYS.length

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
  const railPosition = step === 0 ? 0 : step - 1
  const summary = [
    resolvedSubject ? { label: t('steps.subject'), value: resolvedSubject } : null,
    experienceKey
      ? { label: t('steps.experience'), value: t(`experienceBands.${experienceKey}`) }
      : null,
    school.trim() ? { label: t('steps.school'), value: school.trim() } : null,
    { label: t('themeLabel'), value: t(themeOption.labelKey) },
  ].filter((item): item is { label: string; value: string } => item !== null)

  return (
    <div className="uy-ob" data-step={step} data-complete={step === LAST ? 'true' : undefined}>
      <header className="uy-ob-masthead">
        <Link href="/" className="uy-ac-wordmark" aria-label="Ustoz-Yordamchisi">
          Ustoz-Yordamchisi
        </Link>
        <div className="uy-ob-mast-actions">
          {step < LAST ? (
            <button
              type="button"
              className="uy-ob-skip"
              onClick={() => void complete('/dashboard')}
              disabled={submitting}
            >
              {t('skip')}
            </button>
          ) : null}
          <LanguageMenu />
        </div>
      </header>

      <aside className="uy-ob-rail" aria-label={t('railTitle')}>
        <div>
          <p className="uy-ob-rail-title">{t('railTitle')}</p>
          <ol className="uy-ob-steps">
            {RAIL_KEYS.map((key, index) => {
              const state = index < railPosition ? 'done' : index === railPosition ? 'current' : 'todo'
              return (
                <li
                  key={key}
                  className="uy-ob-step"
                  data-state={state}
                  aria-current={state === 'current' ? 'step' : undefined}
                >
                  <span className="uy-ob-badge" aria-hidden="true">
                    {state === 'done' ? <Check size={14} strokeWidth={3} /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{t(`steps.${key}`)}</span>
                </li>
              )
            })}
          </ol>
        </div>
        <p className="uy-ob-rail-foot">
          <Clock3 size={18} aria-hidden="true" />
          {step === LAST ? t('setupComplete') : t('estimate')}
        </p>
      </aside>

      <main className="uy-ob-main">
        <div className="uy-ob-stage uy-ob-slide" key={step}>
          <section className="uy-ob-content">
            {step === 0 ? (
              <>
                <Head
                  eyebrow={t('welcomeEyebrow')}
                  lead={firstName ? t('welcomeLead') : t('welcomeTitleAnon')}
                  tail={firstName ? `${firstName}.` : undefined}
                  body={t('welcomeBody')}
                />
                <ul className="uy-ob-promises">
                  {(['subject', 'look', 'edit'] as const).map((key) => (
                    <li key={key}>{t(`welcomePromises.${key}`)}</li>
                  ))}
                </ul>
                <button type="button" className="uy-btn uy-ob-primary" onClick={() => setStep(1)}>
                  {t('welcomeStart')}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <Head
                  eyebrow={t('profileEyebrow')}
                  progress={t('progress', { current: 1, total: RAIL_KEYS.length })}
                  lead={t('subjectLead')}
                  tail={t('subjectTail')}
                  body={t('subjectBody')}
                />
                <div
                  className="uy-ob-choices"
                  role="group"
                  aria-label={`${t('subjectLead')} ${t('subjectTail')}`}
                >
                  {SUBJECTS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className="uy-ob-choice"
                      aria-pressed={subjectKey === key}
                      onClick={() => setSubjectKey(key)}
                    >
                      <span>{t(`subjects.${key}`)}</span>
                      {subjectKey === key ? <Check size={16} aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
                {subjectKey === 'other' ? (
                  <div className="uy-ob-extra">
                    <Field
                      label={t('subjectOtherLabel')}
                      autoFocus
                      value={subjectOther}
                      onChange={(event) => setSubjectOther(event.target.value)}
                      placeholder={t('subjectOtherPlaceholder')}
                      maxLength={120}
                    />
                  </div>
                ) : null}
                <div className="uy-ob-experience">
                  <span className="uy-ob-group-label" id="ob-experience-label">
                    {t('experienceLabel')}
                  </span>
                  <div className="uy-ob-options" role="radiogroup" aria-labelledby="ob-experience-label">
                    {EXPERIENCE_BANDS.map(({ key }) => (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={experienceKey === key}
                        className="uy-ob-option"
                        onClick={() => setExperienceKey(key)}
                      >
                        {t(`experienceBands.${key}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <Nav step={step} onBack={() => setStep(0)} onNext={() => setStep(2)} />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <Head
                  eyebrow={t('profileEyebrow')}
                  progress={t('progress', { current: 2, total: RAIL_KEYS.length })}
                  lead={t('schoolLead')}
                  tail={t('schoolTail')}
                  body={t('schoolBody')}
                />
                <Field
                  label={t('schoolLabel')}
                  autoFocus
                  value={school}
                  onChange={(event) => setSchool(event.target.value)}
                  placeholder={t('schoolPlaceholder')}
                  maxLength={200}
                />
                <Note>{t('changeLater')}</Note>
                <Nav step={step} onBack={() => setStep(1)} onNext={() => setStep(3)} />
              </>
            ) : null}

            {step === 3 ? (
              <>
                <Head
                  eyebrow={t('personalizeEyebrow')}
                  progress={t('progress', { current: 3, total: RAIL_KEYS.length })}
                  lead={t('personalizeLead')}
                  tail={t('personalizeTail')}
                  body={t('personalizeBody')}
                />
                <div className="uy-ob-group">
                  <span className="uy-ob-group-label" id="ob-theme-label">
                    {t('themeLabel')}
                  </span>
                  <div className="uy-ob-themes" role="group" aria-labelledby="ob-theme-label">
                    {THEME_OPTIONS.map(({ value, labelKey, Icon }) => (
                      <button
                        key={value}
                        type="button"
                        className="uy-ob-theme"
                        aria-pressed={theme === value}
                        onClick={() => setTheme(value)}
                      >
                        <span className="uy-ob-theme-preview" data-mode={value} aria-hidden="true">
                          <Icon size={19} />
                        </span>
                        {t(labelKey)}
                      </button>
                    ))}
                  </div>
                </div>
                <Note>{t('changeLater')}</Note>
                <Nav step={step} onBack={() => setStep(2)} onNext={() => setStep(4)} />
              </>
            ) : null}

            {step === 4 ? (
              <div className="uy-ob-done">
                <Head
                  eyebrow={t('doneEyebrow')}
                  progress={t('progress', { current: 4, total: RAIL_KEYS.length })}
                  lead={firstName ? t('doneLead') : t('doneTitleAnon')}
                  tail={firstName ? `${firstName}.` : undefined}
                  body={t('doneBody')}
                />
                <dl className="uy-ob-summary">
                  {summary.map((item) => (
                    <div key={item.label}>
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="uy-ob-done-actions">
                  <button
                    type="button"
                    className="uy-btn"
                    onClick={() => void complete('/lessons/new')}
                    disabled={submitting}
                  >
                    <PenLine size={17} aria-hidden="true" />
                    {submitting ? t('saving') : t('generateLesson')}
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="uy-ob-dashboard"
                    onClick={() => void complete('/dashboard')}
                    disabled={submitting}
                  >
                    {t('enterStudio')}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <aside className="uy-ob-context" aria-hidden="true">
            <div className="uy-ob-context-rule"><span /></div>
            {step === 0 ? <strong>01</strong> : null}
            {step > 0 && step < LAST ? (
              <>
                <span className="uy-ob-context-number">0{step}</span>
                <p>{t('changeLater')}</p>
              </>
            ) : null}
          </aside>
        </div>
      </main>
    </div>
  )
}

function Head({
  eyebrow,
  progress,
  lead,
  tail,
  body,
}: {
  eyebrow: string
  progress?: string | undefined
  lead: string
  tail?: string | undefined
  body: string
}) {
  return (
    <div className="uy-ob-head">
      <p className="uy-ob-kicker">
        {eyebrow}
        {progress ? <span>{progress}</span> : null}
      </p>
      <h1 className="uy-ob-title">
        {lead}
        {tail ? <> {tail}</> : null}
      </h1>
      <p className="uy-ob-sub">{body}</p>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="uy-ac-note">
      <Info size={15} aria-hidden="true" />
      {children}
    </p>
  )
}

function Nav({ step, onBack, onNext }: { step: number; onBack: () => void; onNext: () => void }) {
  const t = useTranslations('onboarding')
  return (
    <div className="uy-ob-nav">
      <button type="button" className="uy-ob-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t('back')}
      </button>
      <span className="uy-ob-mobile-progress">
        {t('progress', { current: step, total: RAIL_KEYS.length })}
      </span>
      <button type="button" className="uy-btn" onClick={onNext}>
        {t('continue')}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </div>
  )
}
