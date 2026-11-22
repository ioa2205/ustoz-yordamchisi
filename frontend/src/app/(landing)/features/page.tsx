import { permanentRedirect } from 'next/navigation'

/** Backwards-compatible route kept for old bookmarks and indexed links. */
export default function FeaturesCompatibilityPage() {
  permanentRedirect('/product')
}
