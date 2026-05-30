'use client'

import { useQuery } from '@tanstack/react-query'
import type { AuthResultUser } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useMe() {
  return useQuery({
    queryKey: qk.me(),
    queryFn: async (): Promise<{ user: AuthResultUser }> =>
      call(api.GET('/users/me', {})),
    staleTime: 5 * 60_000,
  })
}
