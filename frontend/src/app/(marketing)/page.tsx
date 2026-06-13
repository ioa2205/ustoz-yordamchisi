import type { Metadata } from 'next'
import { Hero } from '@/components/marketing/Hero'
import { EveningSection } from '@/components/marketing/EveningSection'
import { BentoGrid } from '@/components/marketing/BentoGrid'
import { ProductSection } from '@/components/marketing/ProductSection'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { LocalSection } from '@/components/marketing/LocalSection'
import { ProofSection } from '@/components/marketing/ProofSection'
import { HomeFaq } from '@/components/marketing/FaqColumn'
import { PricingPeek } from '@/components/marketing/PricingPeek'
import { ClosingInvitation } from '@/components/marketing/ClosingInvitation'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

/**
 * Marketing home — "Daylight". A study in light: the dawn (hero), the night the
 * product gives back (the second shift), what it does at a glance (bento) and in
 * depth (the tools), the 60-second workflow, why it fits Uzbek classrooms, honest
 * proof on a Dusk panel, the questions teachers ask, simple pricing, and the
 * luminous invitation where daylight returns. Liquid glass catches a cobalt
 * gleam; coral marks only the AI.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <EveningSection />
      <BentoGrid />
      <ProductSection />
      <HowItWorks />
      <LocalSection />
      <ProofSection />
      <HomeFaq />
      <PricingPeek />
      <ClosingInvitation />
    </>
  )
}
