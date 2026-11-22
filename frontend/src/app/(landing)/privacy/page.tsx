import type { Metadata } from 'next'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { LegalDoc } from '@/components/landing/LegalDoc'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('privacy')
}

const SECTIONS = ['collect', 'why', 'students', 'ai', 'keep', 'rights', 'contact'] as const

export default function PrivacyPage() {
  return <LegalDoc doc="privacy" sections={SECTIONS} />
}
