import { getTranslations } from 'next-intl/server'
import { BarChart3, Check, Languages, Mic, Sparkles, Timer } from 'lucide-react'
import { MotionGroup, RevealItem, Reveal } from './Reveal'
import { SectionHeading, Eyebrow } from './SectionHeading'
import { GlassCard } from './GlassCard'

/**
 * "What it does, at a glance" (the dense substance moment, DESIGN_GUIDE §7). A
 * deliberately ASYMMETRIC bento — never three identical icon cards (§1). One
 * tall coral glass-AI flagship tile (Lesson Copilot, the generative surface),
 * the rest warm-paper tiles of varied content: a live gradebook stat, a scribe
 * waveform, the trilingual badge, the national curriculum, and the hours saved.
 * Each tile is bespoke, so the grid shows the product, not adjectives.
 */
export async function BentoGrid() {
  const t = await getTranslations('marketing')

  return (
    <section id="what-it-does" className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24 scroll-mt-24">
      <Reveal>
        <SectionHeading
          eyebrow={t('home.bento.marker')}
          title={t('home.bento.title')}
          subtitle={t('home.bento.subtitle')}
        />
      </Reveal>

      <MotionGroup className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.06}>
        {/* Flagship — Lesson Copilot. The one coral glass-AI tile, spanning 2×2. */}
        <RevealItem className="sm:col-span-2 lg:col-span-2 lg:row-span-2">
          <GlassCard variant="glass-ai" className="flex h-full flex-col gap-6 p-7 sm:p-8">
            <div className="flex items-center justify-between">
              <Eyebrow tone="ai">{t('home.product.items.copilot.name')}</Eyebrow>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ai-soft px-2.5 py-1 text-[0.7rem] font-semibold text-ai-strong ring-1 ring-ai/20">
                <Sparkles className="size-3.5" aria-hidden />
                AI
              </span>
            </div>
            <p className="text-balance font-serif text-2xl leading-tight tracking-[-0.01em] text-foreground sm:text-[1.75rem]">
              {t('home.bento.tiles.copilot.tag')}
            </p>
            <ul className="mt-auto space-y-2.5">
              {(['a', 'b', 'c'] as const).map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-[0.92rem] leading-snug text-muted-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-ai" aria-hidden />
                  {t(`home.product.items.copilot.points.${p}`)}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {['Slaydlar', 'Test', 'Tarqatma'].map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-ai/25 bg-ai-soft/60 px-3 py-1 text-[0.72rem] font-medium text-ai-strong"
                >
                  {chip}
                </span>
              ))}
            </div>
          </GlassCard>
        </RevealItem>

        {/* Gradebook — a live class-average stat. */}
        <RevealItem className="lg:col-span-1">
          <GlassCard variant="paper" className="flex h-full flex-col gap-3 p-6">
            <Eyebrow>{t('home.product.items.gradebook.name')}</Eyebrow>
            <div className="flex items-baseline gap-2">
              <BarChart3 className="size-5 text-accent" aria-hidden />
              <span className="font-serif text-3xl tracking-tight text-foreground">+6%</span>
              <span className="text-sm text-muted-foreground">o&apos;rtacha</span>
            </div>
            <span aria-hidden className="flex items-end gap-1">
              {[40, 58, 52, 70, 64, 82].map((h, i) => (
                <span
                  key={i}
                  className="w-2.5 rounded-sm bg-accent/25 last:bg-accent"
                  style={{ height: `${h * 0.4}px` }}
                />
              ))}
            </span>
            <p className="mt-auto text-[0.92rem] leading-snug text-muted-foreground">
              {t('home.bento.tiles.gradebook.tag')}
            </p>
          </GlassCard>
        </RevealItem>

        {/* ClassScribe — a live waveform. */}
        <RevealItem className="lg:col-span-1">
          <GlassCard variant="paper" className="flex h-full flex-col gap-3 p-6">
            <Eyebrow>{t('home.product.items.scribe.name')}</Eyebrow>
            <span aria-hidden className="flex h-9 items-center gap-1">
              {[10, 18, 9, 22, 14, 26, 12, 20, 16, 24, 11, 19].map((h, i) => (
                <span key={i} className="w-1 rounded-full bg-accent/60" style={{ height: `${h}px` }} />
              ))}
              <Mic className="ml-1 size-4 text-accent" aria-hidden />
            </span>
            <p className="mt-auto text-[0.92rem] leading-snug text-muted-foreground">
              {t('home.bento.tiles.scribe.tag')}
            </p>
          </GlassCard>
        </RevealItem>

        {/* Trilingual badge. */}
        <RevealItem className="lg:col-span-1">
          <GlassCard variant="paper" className="flex h-full flex-col gap-3 p-6">
            <Languages className="size-5 text-accent" aria-hidden />
            <p className="font-serif text-2xl tracking-tight text-foreground">
              UZ <span className="text-border-strong">·</span> RU <span className="text-border-strong">·</span> EN
            </p>
            <p className="mt-auto text-[0.92rem] leading-snug text-muted-foreground">
              {t('home.local.points.p1.lead')}
            </p>
          </GlassCard>
        </RevealItem>

        {/* National curriculum. */}
        <RevealItem className="lg:col-span-1">
          <GlassCard variant="paper" className="flex h-full flex-col gap-2 p-6">
            <Eyebrow>{t('home.local.points.p2.lead')}</Eyebrow>
            <p className="mt-1 text-[0.92rem] leading-snug text-muted-foreground">
              {t('home.local.points.p2.text')}
            </p>
          </GlassCard>
        </RevealItem>

        {/* Hours saved — the headline number. */}
        <RevealItem className="lg:col-span-1">
          <GlassCard variant="paper" className="flex h-full flex-col gap-2 p-6">
            <Timer className="size-5 text-accent" aria-hidden />
            <span className="font-serif text-4xl tracking-tight text-foreground">
              {t('home.proof.stats.s3.value')}
            </span>
            <p className="mt-auto text-[0.92rem] leading-snug text-muted-foreground">
              {t('home.proof.stats.s3.label')}
            </p>
          </GlassCard>
        </RevealItem>
      </MotionGroup>
    </section>
  )
}
