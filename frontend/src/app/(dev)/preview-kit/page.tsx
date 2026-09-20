import { notFound } from 'next/navigation'
import { AppShell } from '@/components/app-shell/AppShell'
import { PreviewSeed } from '../preview-dashboard/PreviewSeed'
import { KitGallery } from './KitGallery'

/**
 * DEV-ONLY gallery of the `.ua` kit inside the real shell — every piece a
 * rebuilt page is made of, in one place, for eyes and axe. 404s in production.
 */
export const metadata = { robots: { index: false, follow: false } }

export default function KitPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <PreviewSeed empty={false}>
      <AppShell user={{ fullName: 'Madina Rahimova', email: 'madina@maktab.uz', image: null }}>
        <KitGallery />
      </AppShell>
    </PreviewSeed>
  )
}
