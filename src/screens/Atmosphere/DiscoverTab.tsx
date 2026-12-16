import {useEffect, useRef} from 'react'
import {FlatList, RefreshControl, View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {useNonReactiveCallback} from '#/lib/hooks/useNonReactiveCallback'
import {moderateExternalView} from '#/lib/moderation/moderateExternalView'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {useAnalytics} from '#/analytics'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {ActivityRow} from './ActivityTab'
import {AtmosphereNux} from './components/AtmosphereNux'
import {useAtmosphereRecommendedActivityQuery} from './data/useAtmosphereRecommendedActivityQuery'
import {useAtmosphereFeedback} from './feedback'
import {getAtmosphereContentIdentity} from './metrics'

export function AtmosphereDiscoverTab({
  active,
  onPressExplore,
}: {
  active: boolean
  onPressExplore: () => void
}) {
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const moderationOpts = useModerationOpts()
  const {data, isPending, isError, isRefetching, refetch} =
    useAtmosphereRecommendedActivityQuery(active)
  const reqId = data?.recIdStr
  const getFeedback = useAtmosphereFeedback('discover', reqId)
  const seen = new Set<string>()
  const items = (data?.items ?? []).flatMap(({view, feedContext}) => {
    const isGallery = bsky.isType(app.bsky.embed.external.viewGallery, view)
    if (!isGallery && !bsky.isType(app.bsky.embed.external.viewArticle, view))
      return []
    if (seen.has(view.uri)) return []
    if (
      !moderationOpts ||
      moderateExternalView(
        {...view, associatedRefs: view.associatedRefs ?? []},
        moderationOpts,
      ).ui('contentList').filter
    ) {
      return []
    }
    seen.add(view.uri)
    return [
      {
        uri: view.uri,
        reqId,
        feedContext,
        view,
        collection: isGallery
          ? ('social.grain.gallery' as const)
          : ('site.standard.document' as const),
      },
    ]
  })
  const impressed = useRef<{reqId?: string; uris: Set<string>}>({
    uris: new Set(),
  })
  const logged = useRef(new Set<string>())
  const visible = useRef<{item: (typeof items)[number]}[]>([])
  const sendImpressions = useNonReactiveCallback(() => {
    if (!active) return
    if (impressed.current.reqId !== reqId) {
      impressed.current = {reqId, uris: new Set()}
    }
    for (const {item} of visible.current) {
      if (item.reqId !== reqId) continue
      const identity = getAtmosphereContentIdentity(
        item.collection,
        item.view.associatedRefs,
      )
      if (!identity) continue
      if (!logged.current.has(identity.uri)) {
        logged.current.add(identity.uri)
        ax.metric('atmosphere:content:impression', {
          ...identity,
          tab: 'discover',
        })
      }
      const send = getFeedback(item.view, item.collection, item.feedContext)
      if (!send || impressed.current.uris.has(identity.uri)) continue
      impressed.current.uris.add(identity.uri)
      send('app.bsky.feed.defs#interactionSeen')
    }
  })
  const onViewableItemsChanged = useNonReactiveCallback(
    ({viewableItems}: {viewableItems: typeof visible.current}) => {
      visible.current = viewableItems
      sendImpressions()
    },
  )
  useEffect(() => {
    sendImpressions()
  }, [active, reqId, sendImpressions])

  return (
    <FlatList
      testID="atmosphereDiscoverTab"
      data={items}
      keyExtractor={item => item.uri}
      contentContainerStyle={[a.px_lg, a.py_md, a.gap_md]}
      onViewableItemsChanged={onViewableItemsChanged}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
        />
      }
      ListHeaderComponent={<AtmosphereNux active={active} />}
      ListEmptyComponent={
        isPending || (!moderationOpts && !isError) ? (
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
      renderItem={({item}) => (
        <ActivityRow
          tab="discover"
          item={item}
          sendFeedback={getFeedback(
            item.view,
            item.collection,
            item.feedContext,
          )}
        />
      )}
    />
  )
}
