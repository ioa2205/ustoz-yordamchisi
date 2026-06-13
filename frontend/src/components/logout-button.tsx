'use client'

import { signOut } from 'next-auth/react'
import { Button } from '@app/ui'

export function LogoutButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => signOut({ callbackUrl: '/login' })}
    >
      Log out
    </Button>
  )
}
