import { permanentRedirect } from 'next/navigation'

/** The approved product page now carries the complete before/during/after flow. */
export default function HowItWorksCompatibilityPage() {
  permanentRedirect('/product#before-the-bell')
}
