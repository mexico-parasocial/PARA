import {FlatList, View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useQuery} from '@tanstack/react-query'

import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {useLanguagePrefs} from '#/state/preferences/languages'
import {useAppviewClient} from '#/state/session'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {ActivityRow} from './ActivityTab'
import {AtmosphereNux} from './components/AtmosphereNux'

export function AtmosphereDiscoverTab({
  active,
  onPressExplore,
}: {
  active: boolean
  onPressExplore: () => void
}) {
  const {t: l} = useLingui()
  const client = useAppviewClient()
  const {contentLanguages} = useLanguagePrefs()
  const {data, isPending, isError, refetch} = useQuery({
    queryKey: ['atmosphereDiscover', client.did, contentLanguages],
    enabled: active,
    queryFn: async ({signal}) => {
      try {
        return await client.call(
          app.bsky.unspecced.getAtmosphereRecommendedActivity,
          {
            limit: 25,
            langs: contentLanguages.length ? contentLanguages : undefined,
          },
          {signal},
        )
      } catch (error) {
        if (isUnsupportedMethodError(error)) return null
        throw error
      }
    },
  })
  const seen = new Set<string>()
  const items = (data?.items ?? []).flatMap(({view}) => {
    const isGallery = bsky.isType(app.bsky.embed.external.viewGallery, view)
    if (!isGallery && !bsky.isType(app.bsky.embed.external.viewArticle, view))
      return []
    if (seen.has(view.uri)) return []
    seen.add(view.uri)
    return [
      {
        uri: view.uri,
        view,
        collection: isGallery
          ? ('social.grain.gallery' as const)
          : ('site.standard.document' as const),
      },
    ]
  })

  return (
    <FlatList
      testID="atmosphereDiscoverTab"
      data={items}
      keyExtractor={item => item.uri}
      contentContainerStyle={[a.px_lg, a.py_md, a.gap_md]}
      ListHeaderComponent={<AtmosphereNux active={active} />}
      ListEmptyComponent={
        isPending ? (
          <Loader size="lg" />
        ) : isError ? (
          <View style={a.gap_sm}>
            <Text>
              <Trans>Could not load recommendations.</Trans>
            </Text>
            <Button label={l`Try again`} onPress={() => void refetch()}>
              <ButtonText>
                <Trans>Try again</Trans>
              </ButtonText>
            </Button>
          </View>
        ) : (
          <View style={a.gap_sm}>
            <Text>
              <Trans>No recommendations available.</Trans>
            </Text>
            <Button label={l`Explore`} onPress={onPressExplore}>
              <ButtonText>
                <Trans>Explore</Trans>
              </ButtonText>
            </Button>
          </View>
        )
      }
      renderItem={({item}) => <ActivityRow tab="discover" item={item} />}
    />
  )
}
