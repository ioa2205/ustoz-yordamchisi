import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { KitSpecimen } from './KitSpecimen'

export const metadata: Metadata = {
  title: 'Yorug‘ Desk — Kit specimen',
  robots: { index: false, follow: false },
}

export default function KitPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <KitSpecimen />
}
