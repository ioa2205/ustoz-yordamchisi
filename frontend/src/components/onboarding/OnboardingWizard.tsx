'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Library,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react'
import {
  AppButton,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  toast,
} from '@app/ui'
import { MarketingThemeToggle } from '@/components/marketing/MarketingThemeToggle'
import { MarketingLocaleSwitcher } from '@/components/marketing/MarketingLocaleSwitcher'
import { useUpdateProfile, useCompleteOnboarding } from '@/features/users/hooks/useProfile'
import {
  accents,
  accentHex,
  useUiStore,
  type Accent,
  type ThemeMode,
} from '@/stores/ui-store'

const SUBJECT_KEYS = [
  'math',
  'physics',
  'chemistry',
  'biology',
  'english',
  'russian',
  'uzbek',
  'history',
  'geography',
  'informatics',
  'art',
  'music',
  'pe',
  'other',
] as const

const THEME_OPTIONS: { value: ThemeMode; labelKey: string; Icon: typeof Sun }[] = [
  { value: 'light', labelKey: 'themeLight', Icon: Sun },
  { value: 'dark', labelKey: 'themeDark', Icon: Moon },
  { value: 'system', labelKey: 'themeSystem', Icon: Monitor },
]

const TOTAL_CONTENT_STEPS = 4 // welcome, profile, personalize, done

/** Compact serif wordmark + accent monogram (matches the auth/landing chrome). */
function Wordmark({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl bg-accent text-[0.95rem] font-semibold text-accent-foreground shadow-[var(--shadow-panel)]"
      >
        U
      </span>
      <span className="font-serif text-lg tracking-tight">{label}</span>
    </span>
  )
}

export function OnboardingWizard({ firstName }: { firstName: string }) {
  const t = useTranslations('onboarding')
  const router = useRouter()
  const reduceMotion = useReducedMotion()

  const theme = useUiStore((s) => s.theme)
  const accent = useUiStore((s) => s.accent)
  const setTheme = useUiStore((s) => s.setTheme)
  const setAccent = useUiStore((s) => s.setAccent)

  const updateProfile = useUpdateProfile()
  const completeOnboarding = useCompleteOnboarding()

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [submitting, setSubmitting] = useState(false)

  // Collected profile fields (all optional).
  const [subjectKey, setSubjectKey] = useState<string>('')
  const [subjectOther, setSubjectOther] = useState('')
  const [school, setSchool] = useState('')
  const [experience, setExperience] = useState('')

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1)
    setStep(next)
  }

  const resolvedSubject = useMemo(() => {
    if (!subjectKey) return ''
    if (subjectKey === 'other') return subjectOther.trim()
    return t(`subjects.${subjectKey}`)
  }, [subjectKey, subjectOther, t])

  async function finish() {
    if (submitting) return
    setSubmitting(true)

    // Persist whatever the teacher entered. Empty fields are omitted so we never
    // overwrite anything with blanks. Theme/accent already auto-persist via the
    // ui-store, so they are not part of this patch.
    const patch: Record<string, unknown> = {}
    if (resolvedSubject) patch.subject = resolvedSubject
    if (school.trim()) patch.schoolName = school.trim()
    const years = Number.parseInt(experience, 10)
    if (Number.isFinite(years) && years >= 0) patch.experienceYears = years

    try {
      if (Object.keys(patch).length > 0) {
        await updateProfile.mutateAsync(patch)
      }
    } catch {
      // Non-fatal: let them into the app and surface a gentle note.
      toast.error(t('saveError'))
    }

    try {
      await completeOnboarding.mutateAsync()
    } catch {
      // Even if the flag write fails we don't trap the user on this screen.
    }

    toast.success(t('savedToast', { name: firstName }))
    router.push('/dashboard')
    router.refresh()
  }

  const variants = {
    enter: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * 24 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * -24 }),
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      {/* Quiet atmosphere: one soft accent bloom. No lines. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[34rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/10 blur-[130px]" />
      </div>

      {/* Top chrome */}
      <header className="relative flex items-center justify-between gap-4 px-6 py-6 sm:px-10">
        <Link
          href="/"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Wordmark label={t('brand')} />
        </Link>
        <div className="flex items-center gap-2">
          <MarketingThemeToggle />
          <MarketingLocaleSwitcher />
        </div>
      </header>

      {/* Progress */}
      <div className="relative mx-auto w-full max-w-xl px-6 sm:px-0">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {t('stepOf', { current: step + 1, total: TOTAL_CONTENT_STEPS })}
          </span>
          {step < TOTAL_CONTENT_STEPS - 1 ? (
            <button
              type="button"
              onClick={finish}
              disabled={submitting}
              className="rounded-md text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {t('skip')}
            </button>
          ) : null}
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {Array.from({ length: TOTAL_CONTENT_STEPS }).map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-500',
                i <= step ? 'bg-accent' : 'bg-border',
              )}
            />
          ))}
        </div>
      </div>

      {/* Step body */}
      <div className="relative flex flex-1 items-center justify-center px-6 pb-16 pt-6 sm:px-10">
        <div className="w-full max-w-xl">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {step === 0 ? (
                <WelcomeStep firstName={firstName} onNext={() => go(1)} />
              ) : null}

              {step === 1 ? (
                <div className="space-y-7">
                  <StepHeading eyebrow={t('profileEyebrow')} title={t('profileTitle')} body={t('profileBody')} />
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <Label>{t('subjectLabel')}</Label>
                      <Select value={subjectKey} onValueChange={setSubjectKey}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('subjectPlaceholder')} />
                        </SelectTrigger>
                        <SelectContent>
                          {SUBJECT_KEYS.map((key) => (
                            <SelectItem key={key} value={key}>
                              {t(`subjects.${key}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {subjectKey === 'other' ? (
                        <Input
                          autoFocus
                          value={subjectOther}
                          onChange={(e) => setSubjectOther(e.target.value)}
                          placeholder={t('subjectOtherPlaceholder')}
                          maxLength={120}
                        />
                      ) : null}
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="ob-school">{t('schoolLabel')}</Label>
                        <Input
                          id="ob-school"
                          value={school}
                          onChange={(e) => setSchool(e.target.value)}
                          placeholder={t('schoolPlaceholder')}
                          maxLength={200}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ob-exp">{t('experienceLabel')}</Label>
                        <Input
                          id="ob-exp"
                          type="number"
                          min={0}
                          max={80}
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          placeholder={t('experiencePlaceholder')}
                          inputMode="numeric"
                        />
                      </div>
                    </div>
                  </div>
                  <NavRow onBack={() => go(0)} onNext={() => go(2)} nextLabel={t('continue')} />
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-7">
                  <StepHeading eyebrow={t('personalizeEyebrow')} title={t('personalizeTitle')} body={t('personalizeBody')} />
                  <div className="space-y-6">
                    {/* Theme */}
                    <div className="space-y-2.5">
                      <Label>{t('themeLabel')}</Label>
                      <div className="grid grid-cols-3 gap-2">
                        {THEME_OPTIONS.map(({ value, labelKey, Icon }) => {
                          const active = theme === value
                          return (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setTheme(value)}
                              aria-pressed={active}
                              className={cn(
                                'flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                active
                                  ? 'border-accent bg-accent/10 text-foreground shadow-[var(--shadow-panel)]'
                                  : 'border-border text-muted-foreground hover:border-accent/50 hover:text-foreground',
                              )}
                            >
                              <Icon className="size-5" aria-hidden />
                              {t(labelKey)}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Accent */}
                    <div className="space-y-2.5">
                      <Label>{t('accentLabel')}</Label>
                      <div className="flex flex-wrap gap-2.5">
                        {accents.map((item) => {
                          const active = accent === item
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setAccent(item as Accent)}
                              aria-label={item}
                              aria-pressed={active}
                              className={cn(
                                'grid size-9 place-items-center rounded-full ring-offset-2 ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                active && 'ring-2 ring-ring',
                              )}
                            >
                              <span
                                className="grid size-7 place-items-center rounded-full"
                                style={{ backgroundColor: accentHex[item as Accent] }}
                              >
                                {active ? <Check className="size-4 text-white" aria-hidden /> : null}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <PreviewCard />
                  </div>
                  <NavRow onBack={() => go(1)} onNext={() => go(3)} nextLabel={t('continue')} />
                </div>
              ) : null}

              {step === 3 ? (
                <DoneStep
                  firstName={firstName}
                  submitting={submitting}
                  onFinish={finish}
                  onBack={() => go(2)}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function StepHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <div className="space-y-2.5">
      <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">{eyebrow}</p>
      <h1 className="font-serif text-[2rem] leading-tight tracking-tight">{title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

function NavRow({
  onBack,
  onNext,
  nextLabel,
}: {
  onBack: () => void
  onNext: () => void
  nextLabel: string
}) {
  const t = useTranslations('onboarding')
  return (
    <div className="flex items-center justify-between pt-2">
      <button
        type="button"
        onClick={onBack}
        className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        {t('back')}
      </button>
      <AppButton type="button" onClick={onNext} className="min-w-32">
        {nextLabel}
        <ArrowRight className="size-4" aria-hidden />
      </AppButton>
    </div>
  )
}

function WelcomeStep({ firstName, onNext }: { firstName: string; onNext: () => void }) {
  const t = useTranslations('onboarding')
  return (
    <div className="space-y-8 text-center">
      <div
        aria-hidden
        className="mx-auto grid size-16 place-items-center rounded-2xl bg-accent/12 text-accent shadow-[var(--shadow-panel)]"
      >
        <Sparkles className="size-7" />
      </div>
      <div className="space-y-3">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">
          {t('welcomeEyebrow')}
        </p>
        <h1 className="font-serif text-[2.4rem] leading-[1.1] tracking-tight">
          {t('welcomeTitle', { name: firstName })}
        </h1>
        <p className="mx-auto max-w-md text-base leading-relaxed text-muted-foreground">
          {t('welcomeBody')}
        </p>
      </div>
      <AppButton type="button" onClick={onNext} className="min-w-44">
        {t('welcomeStart')}
        <ArrowRight className="size-4" aria-hidden />
      </AppButton>
    </div>
  )
}

/** Small lesson-plan card that reflects the chosen accent/theme live. */
function PreviewCard() {
  const t = useTranslations('onboarding')
  return (
    <div className="rounded-2xl border border-border bg-card/80 p-5 shadow-[var(--shadow-panel)]">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-2.5 py-1 font-mono text-[0.65rem] uppercase tracking-[0.16em] text-accent">
          {t('previewBadge')}
        </span>
        <BookOpen className="size-4 text-muted-foreground" aria-hidden />
      </div>
      <p className="mt-4 font-serif text-lg tracking-tight">{t('previewTitle')}</p>
      <p className="text-sm text-muted-foreground">{t('previewSubtitle')}</p>
      <div className="mt-4 flex items-center gap-2">
        <span className="size-2 rounded-full bg-accent" aria-hidden />
        <span className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground">
          {t('previewMeta')}
        </span>
      </div>
    </div>
  )
}

function DoneStep({
  firstName,
  submitting,
  onFinish,
  onBack,
}: {
  firstName: string
  submitting: boolean
  onFinish: () => void
  onBack: () => void
}) {
  const t = useTranslations('onboarding')
  const links = [
    { href: '/classrooms', Icon: Users, title: t('nextClassroomTitle'), desc: t('nextClassroomDesc') },
    { href: '/lessons/new', Icon: GraduationCap, title: t('nextLessonTitle'), desc: t('nextLessonDesc') },
    { href: '/library', Icon: Library, title: t('nextLibraryTitle'), desc: t('nextLibraryDesc') },
  ]
  return (
    <div className="space-y-8">
      <div className="space-y-2.5 text-center">
        <div
          aria-hidden
          className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/15 text-success shadow-[var(--shadow-panel)]"
        >
          <Check className="size-7" />
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">
          {t('doneEyebrow')}
        </p>
        <h1 className="font-serif text-[2.1rem] leading-tight tracking-tight">
          {t('doneTitle', { name: firstName })}
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
          {t('doneBody')}
        </p>
      </div>

      <div className="space-y-2.5">
        {links.map(({ href, Icon, title, desc }) => (
          <Link
            key={href}
            href={href}
            onClick={(e) => {
              // Mark onboarding complete first, then follow the link.
              e.preventDefault()
              onFinish()
            }}
            className="group flex items-center gap-4 rounded-xl border border-border bg-card/60 p-4 text-left transition-all hover:border-accent/50 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent" aria-hidden>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium tracking-tight">{title}</span>
              <span className="block truncate text-sm text-muted-foreground">{desc}</span>
            </span>
            <ArrowRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          {t('back')}
        </button>
        <AppButton type="button" onClick={onFinish} disabled={submitting} className="min-w-44">
          {submitting ? t('saving') : t('enterStudio')}
        </AppButton>
      </div>
    </div>
  )
}
