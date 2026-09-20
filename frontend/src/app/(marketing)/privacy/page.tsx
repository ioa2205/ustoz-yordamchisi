import type { Metadata } from 'next'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { LegalPage } from '@/components/site/LegalPage'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('privacy')
}

const SECTIONS = ['collect', 'why', 'students', 'ai', 'keep', 'rights', 'contact'] as const

export default function PrivacyPage() {
  return <LegalPage doc="privacy" sections={SECTIONS} />
}
