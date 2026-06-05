import type { Metadata } from 'next'
import { Hero } from '@/components/marketing/Hero'
import { EveningSection } from '@/components/marketing/EveningSection'
import { ProductSection } from '@/components/marketing/ProductSection'
import { LocalSection } from '@/components/marketing/LocalSection'
import { ProofSection } from '@/components/marketing/ProofSection'
import { ClosingInvitation } from '@/components/marketing/ClosingInvitation'
import { buildMarketingMetadata } from '@/lib/marketing/seo'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('home')
}

/**
 * Marketing home — "The Teacher's Almanac". An editorial broadsheet read as a
 * short essay: the hidden hours of teaching (01–02), what the product does shown
 * through real artifacts (03), why it fits Uzbek classrooms (04), honest proof
 * (05), and a quiet invitation to start (06).
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <EveningSection />
      <ProductSection />
      <LocalSection />
      <ProofSection />
      <ClosingInvitation />
    </>
  )
}
