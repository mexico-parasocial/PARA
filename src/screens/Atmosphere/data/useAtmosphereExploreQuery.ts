import {type Client} from '@atproto/lex'
import {useQuery} from '@tanstack/react-query'

import {
  aggregateUserInterests,
  createBskyTopicsHeader,
} from '#/lib/api/feed/utils'
import {useLanguagePrefs} from '#/state/preferences/languages'
import {STALE} from '#/state/queries'
import {usePreferencesQuery} from '#/state/queries/preferences'
import {createQueryKey} from '#/state/queries/util'
import {useAppviewClient} from '#/state/session'
import {app} from '#/lexicons'

export const useAtmosphereExploreQueryRoot = 'useAtmosphereExploreQuery'

export function useAtmosphereExploreQuery(active = true) {
  const client = useAppviewClient()
  const {contentLanguages} = useLanguagePrefs()
  const {data: preferences} = usePreferencesQuery()
  const userInterests = aggregateUserInterests(preferences)
  const acceptLanguage = contentLanguages.join(',')

  return useQuery({
    queryKey: createQueryKey(useAtmosphereExploreQueryRoot, {
      did: client.did,
      acceptLanguage,
      userInterests,
    }),
    enabled: active,
    staleTime: STALE.MINUTES.FIVE,
    retry: 1,
    queryFn: ({signal}) =>
      fetchAtmosphereExplore(client, contentLanguages, userInterests, signal),
  })
}

export function fetchAtmosphereExplore(
  client: Client,
  contentLanguages: string[],
  userInterests: string,
  signal: AbortSignal,
) {
  return client.call(
    app.bsky.unspecced.getAtmosphereExploreTab,
    contentLanguages.length ? {langs: contentLanguages} : {},
    {
      signal,
      headers: {
        ...createBskyTopicsHeader(userInterests),
        'Accept-Language': contentLanguages.join(','),
      },
    },
  )
}
