'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Award,
  BookMarked,
  BookOpen,
  BookText,
  Calculator,
  Check,
  Cpu,
  Dumbbell,
  FlaskConical,
  GraduationCap,
  Globe2,
  Landmark,
  Languages,
  Leaf,
  Monitor,
  Moon,
  Music,
  Palette,
  Shapes,
  Sparkles,
  Sprout,
  Sun,
  TrendingUp,
} from 'lucide-react'
import { AppButton, Input, Label, cn, toast } from '@app/ui'
import { MarketingThemeToggle } from '@/components/marketing/MarketingThemeToggle'
import { MarketingLocaleSwitcher } from '@/components/marketing/MarketingLocaleSwitcher'
import { Stagger, StaggerItem, spring } from '@/lib/motion'
import { useUpdateProfile, useCompleteOnboarding } from '@/features/users/hooks/useProfile'
import {
  accents,
  accentHex,
  useUiStore,
  type Accent,
  type ThemeMode,
} from '@/stores/ui-store'

/** Subject choices, rendered as large tactile cards (plan.md §2 — one decision
 *  per step). Icons are structural (lucide), selection uses the switchable accent
 *  — coral stays reserved for AI. */
const SUBJECTS = [
  { key: 'math', Icon: Calculator },
  { key: 'physics', Icon: Atom },
  { key: 'chemistry', Icon: FlaskConical },
  { key: 'biology', Icon: Leaf },
  { key: 'english', Icon: Languages },
  { key: 'russian', Icon: BookMarked },
  { key: 'uzbek', Icon: BookText },
  { key: 'history', Icon: Landmark },
  { key: 'geography', Icon: Globe2 },
  { key: 'informatics', Icon: Cpu },
  { key: 'art', Icon: Palette },
  { key: 'music', Icon: Music },
  { key: 'pe', Icon: Dumbbell },
  { key: 'other', Icon: Shapes },
] as const

/** Experience bands map to a representative `experienceYears` integer so the
 *  existing profile PATCH shape is preserved. */
const EXPERIENCE_BANDS = [
  { key: 'new', years: 0, Icon: Sprout },
  { key: 'early', years: 2, Icon: GraduationCap },
  { key: 'mid', years: 6, Icon: TrendingUp },
  { key: 'veteran', years: 12, Icon: Award },
] as const

const THEME_OPTIONS: { value: ThemeMode; labelKey: string; Icon: typeof Sun }[] = [
  { value: 'light', labelKey: 'themeLight', Icon: Sun },
  { value: 'dark', labelKey: 'themeDark', Icon: Moon },
  { value: 'system', labelKey: 'themeSystem', Icon: Monitor },
]

// welcome · subject · experience · school · look · done
const TOTAL_CONTENT_STEPS = 6

/** Compact serif wordmark + accent monogram (matches the auth/landing chrome). */
function Wordmark({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-700 text-[0.95rem] font-semibold text-accent-foreground shadow-[0_8px_20px_-8px_hsl(var(--accent)/0.5)]"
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
  const [experienceKey, setExperienceKey] = useState<string>('')
  const [school, setSchool] = useState('')

  const go = (next: number) => {
    setDirection(next > step ? 1 : -1)
    setStep(next)
  }

  const resolvedSubject = useMemo(() => {
    if (!subjectKey) return ''
    if (subjectKey === 'other') return subjectOther.trim()
    return t(`subjects.${subjectKey}`)
  }, [subjectKey, subjectOther, t])

  // Persist whatever the teacher entered, mark onboarding complete, then route to
  // `destination`. Empty fields are omitted so we never overwrite with blanks.
  // Theme/accent auto-persist via the ui-store, so they aren't part of this patch.
  async function complete(destination: string) {
    if (submitting) return
    setSubmitting(true)

    const patch: Record<string, unknown> = {}
    if (resolvedSubject) patch.subject = resolvedSubject
    if (school.trim()) patch.schoolName = school.trim()
    const band = EXPERIENCE_BANDS.find((b) => b.key === experienceKey)
    if (band) patch.experienceYears = band.years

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
    router.push(destination)
    router.refresh()
  }

  const variants = {
    enter: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * 32 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: reduceMotion ? 0 : dir * -32 }),
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-background">
      {/* Quiet atmosphere: one soft accent bloom. No lines. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[34rem] w-[52rem] -translate-x-1/2 -translate-y-1/3 rounded-full bg-accent/10 blur-[130px]" />
      </div>

      {/* Top chrome */}
      <header className="relative flex items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-6">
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
      <div className="relative mx-auto w-full max-w-xl px-6">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {t('stepOf', { current: step + 1, total: TOTAL_CONTENT_STEPS })}
          </span>
          {step < TOTAL_CONTENT_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => complete('/dashboard')}
              disabled={submitting}
              className="rounded-md text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {t('skip')}
            </button>
          ) : null}
        </div>
        <SpringProgress step={step} total={TOTAL_CONTENT_STEPS} reduceMotion={!!reduceMotion} />
      </div>

      {/* Step body */}
      <div className="relative flex flex-1 items-center justify-center px-6 py-8 sm:px-10">
        <div className="w-full max-w-xl">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={reduceMotion ? { duration: 0 } : spring.standard}
            >
              {step === 0 ? <WelcomeStep firstName={firstName} onNext={() => go(1)} /> : null}

              {step === 1 ? (
                <Stagger className="space-y-7">
                  <StaggerItem>
                    <StepHeading
                      eyebrow={t('profileEyebrow')}
                      title={t('subjectTitle')}
                      body={t('subjectBody')}
                      optional={t('optional')}
                    />
                  </StaggerItem>
                  <StaggerItem className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {SUBJECTS.map(({ key, Icon }) => (
                        <ChoiceCard
                          key={key}
                          active={subjectKey === key}
                          onClick={() => setSubjectKey(key)}
                          Icon={Icon}
                          label={t(`subjects.${key}`)}
                        />
                      ))}
                    </div>
                    {subjectKey === 'other' ? (
                      <div className="space-y-2">
                        <Label htmlFor="ob-subject-other">{t('subjectOtherLabel')}</Label>
                        <Input
                          id="ob-subject-other"
                          autoFocus
                          value={subjectOther}
                          onChange={(e) => setSubjectOther(e.target.value)}
                          placeholder={t('subjectOtherPlaceholder')}
                          maxLength={120}
                        />
                      </div>
                    ) : null}
                  </StaggerItem>
                  <StaggerItem>
                    <NavRow onBack={() => go(0)} onNext={() => go(2)} submitting={submitting} />
                  </StaggerItem>
                </Stagger>
              ) : null}

              {step === 2 ? (
                <Stagger className="space-y-7">
                  <StaggerItem>
                    <StepHeading
                      eyebrow={t('profileEyebrow')}
                      title={t('experienceTitle')}
                      body={t('experienceBody')}
                      optional={t('optional')}
                    />
                  </StaggerItem>
                  <StaggerItem>
                    <div className="grid grid-cols-2 gap-2.5">
                      {EXPERIENCE_BANDS.map(({ key, Icon }) => (
                        <ChoiceCard
                          key={key}
                          active={experienceKey === key}
                          onClick={() => setExperienceKey(key)}
                          Icon={Icon}
                          label={t(`experienceBands.${key}`)}
                        />
                      ))}
                    </div>
                  </StaggerItem>
                  <StaggerItem>
                    <NavRow onBack={() => go(1)} onNext={() => go(3)} submitting={submitting} />
                  </StaggerItem>
                </Stagger>
              ) : null}

              {step === 3 ? (
                <Stagger className="space-y-7">
                  <StaggerItem>
                    <StepHeading
                      eyebrow={t('profileEyebrow')}
                      title={t('schoolTitle')}
                      body={t('schoolBody')}
                      optional={t('optional')}
                    />
                  </StaggerItem>
                  <StaggerItem className="space-y-2">
                    <Label htmlFor="ob-school">{t('schoolLabel')}</Label>
                    <Input
                      id="ob-school"
                      autoFocus
                      value={school}
                      onChange={(e) => setSchool(e.target.value)}
                      placeholder={t('schoolPlaceholder')}
                      maxLength={200}
                    />
                  </StaggerItem>
                  <StaggerItem>
                    <NavRow onBack={() => go(2)} onNext={() => go(4)} submitting={submitting} />
                  </StaggerItem>
                </Stagger>
              ) : null}

              {step === 4 ? (
                <Stagger className="space-y-7">
                  <StaggerItem>
                    <StepHeading
                      eyebrow={t('personalizeEyebrow')}
                      title={t('personalizeTitle')}
                      body={t('personalizeBody')}
                    />
                  </StaggerItem>
                  <StaggerItem className="space-y-6">
                    {/* Theme */}
                    <div className="space-y-2.5">
                      <Label>{t('themeLabel')}</Label>
                      <div className="grid grid-cols-3 gap-2.5">
                        {THEME_OPTIONS.map(({ value, labelKey, Icon }) => (
                          <ChoiceCard
                            key={value}
                            active={theme === value}
                            onClick={() => setTheme(value)}
                            Icon={Icon}
                            label={t(labelKey)}
                            compact
                          />
                        ))}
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
                                'grid size-11 place-items-center rounded-full ring-offset-2 ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                active && 'ring-2 ring-ring',
                              )}
                            >
                              <span
                                className="grid size-8 place-items-center rounded-full transition-transform"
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
                  </StaggerItem>
                  <StaggerItem>
                    <NavRow onBack={() => go(3)} onNext={() => go(5)} submitting={submitting} />
                  </StaggerItem>
                </Stagger>
              ) : null}

              {step === 5 ? (
                <DoneStep
                  firstName={firstName}
                  submitting={submitting}
                  onGenerate={() => complete('/lessons/new')}
                  onDashboard={() => complete('/dashboard')}
                  onBack={() => go(4)}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

/** Segmented progress bar; each segment fills with a spring when reached. */
function SpringProgress({
  step,
  total,
  reduceMotion,
}: {
  step: number
  total: number
  reduceMotion: boolean
}) {
  return (
    <div className="mt-3 flex gap-1.5" aria-hidden>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-border">
          <motion.span
            className="absolute inset-0 origin-left rounded-full bg-accent"
            initial={false}
            animate={{ scaleX: i <= step ? 1 : 0 }}
            transition={reduceMotion ? { duration: 0 } : spring.gentle}
          />
        </span>
      ))}
    </div>
  )
}

function StepHeading({
  eyebrow,
  title,
  body,
  optional,
}: {
  eyebrow: string
  title: string
  body: string
  optional?: string
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">
          {eyebrow}
        </p>
        {optional ? (
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {optional}
          </span>
        ) : null}
      </div>
      <h1 className="font-serif text-[2rem] leading-tight tracking-tight">{title}</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  )
}

/** Large tactile choice card with springy press feedback and an accent-checked
 *  selected state. Structural (accent), never coral. 44px+ touch target. */
function ChoiceCard({
  active,
  onClick,
  Icon,
  label,
  compact,
}: {
  active: boolean
  onClick: () => void
  Icon: typeof Sun
  label: string
  compact?: boolean
}) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      {...(reduceMotion ? {} : { whileTap: { scale: 0.97 } })}
      transition={spring.snappy}
      className={cn(
        'group relative flex flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        compact ? 'min-h-[4.5rem]' : 'min-h-[5.5rem]',
        active
          ? 'border-accent bg-accent/10 text-foreground shadow-[var(--shadow-panel)]'
          : 'border-border bg-card/60 text-muted-foreground hover:border-accent/50 hover:bg-card hover:text-foreground',
      )}
    >
      <Icon
        className={cn(
          'size-6 transition-colors',
          active ? 'text-accent' : 'text-muted-foreground group-hover:text-foreground',
        )}
        aria-hidden
      />
      <span className="leading-tight">{label}</span>
      <AnimatePresence>
        {active ? (
          <motion.span
            key="check"
            initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            {...(reduceMotion ? {} : { exit: { scale: 0, opacity: 0 } })}
            transition={spring.bouncy}
            className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <Check className="size-3" aria-hidden />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.button>
  )
}

function NavRow({
  onBack,
  onNext,
  submitting,
}: {
  onBack: () => void
  onNext: () => void
  submitting: boolean
}) {
  const t = useTranslations('onboarding')
  return (
    <div className="flex items-center justify-between pt-2">
      <button
        type="button"
        onClick={onBack}
        disabled={submitting}
        className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
        {t('back')}
      </button>
      <AppButton type="button" onClick={onNext} disabled={submitting} className="min-w-32">
        {t('continue')}
        <ArrowRight className="size-4" aria-hidden />
      </AppButton>
    </div>
  )
}

function WelcomeStep({ firstName, onNext }: { firstName: string; onNext: () => void }) {
  const t = useTranslations('onboarding')
  return (
    <Stagger className="space-y-8 text-center">
      <StaggerItem>
        <div
          aria-hidden
          className="mx-auto grid size-16 place-items-center rounded-2xl bg-accent/12 text-accent shadow-[var(--shadow-panel)]"
        >
          <Sparkles className="size-7" />
        </div>
      </StaggerItem>
      <StaggerItem className="space-y-3">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-muted-foreground">
          {t('welcomeEyebrow')}
        </p>
        <h1 className="font-serif text-[2.4rem] leading-[1.1] tracking-tight">
          {t('welcomeTitle', { name: firstName })}
        </h1>
        <p className="mx-auto max-w-md text-base leading-relaxed text-muted-foreground">
          {t('welcomeBody')}
        </p>
      </StaggerItem>
      <StaggerItem>
        <AppButton type="button" onClick={onNext} className="min-w-44">
          {t('welcomeStart')}
          <ArrowRight className="size-4" aria-hidden />
        </AppButton>
      </StaggerItem>
    </Stagger>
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
  onGenerate,
  onDashboard,
  onBack,
}: {
  firstName: string
  submitting: boolean
  onGenerate: () => void
  onDashboard: () => void
  onBack: () => void
}) {
  const t = useTranslations('onboarding')
  return (
    <Stagger className="space-y-8 text-center">
      <StaggerItem className="space-y-2.5">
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
      </StaggerItem>

      {/* Coral finale — the only AI-accented surface in onboarding. Hands off to
          the lesson Copilot (§2.3: coral means intelligence). */}
      <StaggerItem className="space-y-2.5">
        <AppButton
          type="button"
          variant="ai"
          onClick={onGenerate}
          disabled={submitting}
          className="h-12 w-full text-base"
        >
          <Sparkles className="size-5" aria-hidden />
          {submitting ? t('saving') : t('generateLesson')}
        </AppButton>
        <p className="text-xs text-muted-foreground">{t('generateLessonHint')}</p>
      </StaggerItem>

      <StaggerItem className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <ArrowLeft
            className="size-4 transition-transform group-hover:-translate-x-0.5"
            aria-hidden
          />
          {t('back')}
        </button>
        <button
          type="button"
          onClick={onDashboard}
          disabled={submitting}
          className="rounded-md text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {t('enterStudio')}
        </button>
      </StaggerItem>
    </Stagger>
  )
}
