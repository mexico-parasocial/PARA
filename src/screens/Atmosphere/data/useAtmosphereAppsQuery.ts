import {useQuery} from '@tanstack/react-query'

import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {useAppviewClient} from '#/state/session'
import {app} from '#/lexicons'

export const useAtmosphereAppsQueryRoot = 'useAtmosphereAppsQuery'

/**
 * Fetches the full curated apps catalog. The endpoint also accepts a
 * `category`, but we omit it and filter the response in memory instead.
 */
export function useAtmosphereAppsQuery(active: boolean) {
  const client = useAppviewClient()

  return useQuery({
    enabled: active,
    queryKey: [useAtmosphereAppsQueryRoot, client.did],
    retry: 1,
    queryFn: async ({signal}) => {
      try {
        return await client.call(
          app.bsky.unspecced.getAtmosphereApps,
          {},
          {signal},
        )
      } catch (error) {
        if (isUnsupportedMethodError(error)) return null
        throw error
      }
    },
  })
}
