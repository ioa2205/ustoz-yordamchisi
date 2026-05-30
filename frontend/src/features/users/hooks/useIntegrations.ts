'use client'

import { useQuery } from '@tanstack/react-query'
import type { IntegrationsListResponse } from '@app/types'
import { api, call } from '@/lib/api/client'
import { qk } from '@/lib/query/keys'

export function useIntegrations() {
  return useQuery({
    queryKey: qk.integrations(),
    queryFn: async (): Promise<IntegrationsListResponse> =>
      call(api.GET('/users/me/integrations', {})),
  })
}
