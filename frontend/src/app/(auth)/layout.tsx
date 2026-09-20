import '@/styles/site.css'
import '@/styles/account.css'
import type { ReactNode } from 'react'

/**
 * Every account screen runs inside the public design system rather than the
 * app's. Signing in is the last step of the marketing journey, not the first
 * step of the product: a teacher who has just read the pricing page should not
 * feel handed to a different company at the moment they type a password.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="uy">{children}</div>
}
