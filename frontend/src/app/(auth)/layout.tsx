import '@/styles/landing.css'
import '@/styles/account.css'
import type { ReactNode } from 'react'
import { ClientMessages } from '@/components/i18n/ClientMessages'

/**
 * Every account screen speaks the landing's "Yorug‘" language: Onest, white
 * paper, the shaded wall lit by window light, no borders. Signing in is the
 * last step of the public journey, not the first screen of the product: a
 * teacher who has just read the pricing page should not feel handed to a
 * different company at the moment they type a password.
 *
 * `landing.css` brings the tokens, buttons, chips, inputs and the light;
 * `account.css` adds only the account layout and its objects.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <ClientMessages>
      <div className="lp">{children}</div>
    </ClientMessages>
  )
}
