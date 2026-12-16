import {useInfiniteQuery} from '@tanstack/react-query'

import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {createQueryKey} from '#/state/queries/util'
import {useAppviewClient, useSession} from '#/state/session'
import {legacyTimeline, timeline} from './activityTimeline'

const initialActivityPage: {version: 1 | 2; cursor?: string} = {version: 2}

export function useAtmosphereActivityQuery(active = true) {
  const client = useAppviewClient()
  const {hasSession} = useSession()
  return useInfiniteQuery({
    queryKey: createQueryKey('atmosphereActivity', {did: client.did}),
    enabled: hasSession && active,
    initialPageParam: initialActivityPage,
    queryFn: async ({pageParam, signal}) => {
      if (pageParam.version === 2) {
        try {
          const data = await client.call(
            timeline,
            {cursor: pageParam.cursor},
            {signal},
          )
          return {version: 2 as const, data}
        } catch (error) {
          if (pageParam.cursor || !isUnsupportedMethodError(error)) throw error
        }
      }

      const data = await client.call(
        legacyTimeline,
        {cursor: pageParam.cursor},
        {signal},
      )
      return {version: 1 as const, data}
    },
    getNextPageParam: (page, _, __, pageParams) =>
      page.data.cursor &&
      !pageParams.some(param => param.cursor === page.data.cursor)
        ? {version: page.version, cursor: page.data.cursor}
        : undefined,
  })
}
