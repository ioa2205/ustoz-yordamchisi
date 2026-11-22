import type { Metadata } from 'next'
import { buildMarketingMetadata } from '@/lib/marketing/seo'
import { LegalDoc } from '@/components/landing/LegalDoc'

export function generateMetadata(): Promise<Metadata> {
  return buildMarketingMetadata('terms')
}

const SECTIONS = [
  'accounts',
  'use',
  'content',
  'ai',
  'availability',
  'payment',
  'ending',
  'changes',
] as const

export default function TermsPage() {
  return <LegalDoc doc="terms" sections={SECTIONS} />
}
