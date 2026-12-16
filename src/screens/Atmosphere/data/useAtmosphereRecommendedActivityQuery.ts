import {useQuery} from '@tanstack/react-query'

import {
  aggregateUserInterests,
  createBskyTopicsHeader,
} from '#/lib/api/feed/utils'
import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {useLanguagePrefs} from '#/state/preferences/languages'
import {usePreferencesQuery} from '#/state/queries/preferences'
import {createQueryKey} from '#/state/queries/util'
import {useAppviewClient} from '#/state/session'
import {app} from '#/lexicons'
import {fetchAtmosphereExplore} from './useAtmosphereExploreQuery'

export function useAtmosphereRecommendedActivityQuery(
  active: boolean,
  limit = 25,
) {
  const client = useAppviewClient()
  const {contentLanguages} = useLanguagePrefs()
  const {data: preferences} = usePreferencesQuery()
  const userInterests = aggregateUserInterests(preferences)

  return useQuery({
    queryKey: createQueryKey('atmosphereDiscover', {
      did: client.did,
      limit,
      contentLanguages,
      userInterests,
    }),
    enabled: active,
    retry: 1,
    queryFn: async ({signal}) => {
      try {
        return await client.call(
          app.bsky.unspecced.getAtmosphereRecommendedActivity,
          {
            limit,
            langs: contentLanguages.length ? contentLanguages : undefined,
          },
          {
            signal,
            headers: {
              ...createBskyTopicsHeader(userInterests),
              'Accept-Language': contentLanguages.join(','),
            },
          },
        )
      } catch (error) {
        if (signal.aborted || !isUnsupportedMethodError(error)) throw error
      }

      try {
        const explore = await fetchAtmosphereExplore(
          client,
          contentLanguages,
          userInterests,
          signal,
        )
        const articles = explore.articles.items
        const photos = explore.photos.items
        const items: app.bsky.unspecced.getAtmosphereRecommendedActivity.Item[] =
          []
        const seen = new Set<string>()
        for (let i = 0; i < Math.max(articles.length, photos.length); i++) {
          const article = articles[i]
          const photo = photos[i]
          if (article && !seen.has(article.view.uri)) {
            seen.add(article.view.uri)
            items.push({
              view: {
                ...article.view,
                $type: 'app.bsky.embed.external#viewArticle',
              },
            })
          }
          if (photo && !seen.has(photo.view.uri)) {
            seen.add(photo.view.uri)
            items.push({
              view: {
                ...photo.view,
                $type: 'app.bsky.embed.external#viewGallery',
              },
            })
          }
          if (items.length >= limit) break
        }
        // Explore lists have their own feedback destinations and request IDs.
        return {items: items.slice(0, limit), recIdStr: undefined}
      } catch (error) {
        if (signal.aborted || !isUnsupportedMethodError(error)) throw error
        return null
      }
    },
  })
}
