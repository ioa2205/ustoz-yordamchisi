'use client'

import { signOut } from 'next-auth/react'

export function LogoutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: '/login' })}
      className="rounded border border-gray-900 px-3 py-1.5 text-sm hover:bg-gray-900 hover:text-white"
    >
      Log out
    </button>
  )
}
