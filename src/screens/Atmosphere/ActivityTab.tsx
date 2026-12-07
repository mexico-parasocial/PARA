import {useEffect, useRef} from 'react'
import {FlatList, RefreshControl, View} from 'react-native'
import {AtUri} from '@atproto/syntax'
import {moderatePost, moderateProfile} from '@bsky/sdk/moderation'
import {Plural, Trans, useLingui} from '@lingui/react/macro'
import {useInfiniteQuery} from '@tanstack/react-query'

import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {useNonReactiveCallback} from '#/lib/hooks/useNonReactiveCallback'
import {moderateExternalView} from '#/lib/moderation/moderateExternalView'
import {useGetTimeAgo} from '#/lib/hooks/useTimeAgo'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {useAppviewClient, useSession} from '#/state/session'
import {atoms as a, useAlf, useTheme} from '#/alf'
import {useNativeFontScale} from '#/alf/util/dimensions'
import {Button, ButtonText} from '#/components/Button'
import {Link} from '#/components/Link'
import {matchStandardSitePublisherByUri} from '#/components/Post/Embed/StandardSiteEmbed/publishers'
import {Streamplace} from '#/components/icons/community/Streamplace'
import {Loader} from '#/components/Loader'
import {ContentHider} from '#/components/moderation/ContentHider'
import {Text} from '#/components/Typography'
import {useAnalytics} from '#/analytics'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {AtmosphereNux} from './components/AtmosphereNux'
import {ActivityGroupDialog} from './components/ActivityGroupDialog'
import * as Dialog from '#/components/Dialog'
import {
  getActivityRows,
  legacyTimeline,
  timeline,
  type Activity,
} from './data/activityTimeline'

export function AtmosphereActivityTab({active = true}: {active?: boolean}) {
  const client = useAppviewClient()
  const {hasSession} = useSession()
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const seen = useRef(new Set<string>())
  const visible = useRef<{item: Activity}[]>([])
  const logVisible = useNonReactiveCallback(() => {
    if (!active) return
    for (const {item} of visible.current) {
      if (!seen.current.has(item.record.uri)) {
        seen.current.add(item.record.uri)
        ax.metric('atmosphere:content:impression', {
          tab: 'activity',
          collection: item.collection,
        })
      }
    }
  })
  const onViewableItemsChanged = useNonReactiveCallback(
    ({viewableItems}: {viewableItems: {item: Activity}[]}) => {
      visible.current = viewableItems
      logVisible()
    },
  )
  useEffect(() => {
    if (active) logVisible()
    else seen.current.clear()
  }, [active, logVisible])
  const query = useInfiniteQuery({
    queryKey: ['atmosphereActivity', client.did],
    enabled: hasSession,
    initialPageParam: {version: 2, cursor: undefined} as {
      version: 1 | 2
      cursor?: string
    },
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
  const rows = getActivityRows(query.data?.pages ?? [])

  return (
    <FlatList
      testID="atmosphereActivityTab"
      data={rows}
      contentContainerStyle={[a.px_lg, a.py_md, a.gap_md]}
      keyExtractor={item => item.record.uri}
      onViewableItemsChanged={onViewableItemsChanged}
      renderItem={({item}) => <ActivityRow item={item} />}
      ListHeaderComponent={
        hasSession ? <AtmosphereNux active={active} /> : undefined
      }
      ListEmptyComponent={
        hasSession && query.isPending ? (
          <Loader size="lg" />
        ) : query.isError ? (
          <View style={a.gap_sm}>
            <Text>
              <Trans>Could not load Atmosphere activity.</Trans>
            </Text>
            <Button label={l`Try again`} onPress={() => void query.refetch()}>
              <ButtonText>
                <Trans>Try again</Trans>
              </ButtonText>
            </Button>
          </View>
        ) : (
          <Text>
            <Trans>Your Atmosphere is quiet</Trans>
          </Text>
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <Loader size="md" />
        ) : query.isFetchNextPageError ? (
          <Button
            label={l`Retry loading more activity`}
            onPress={() => void query.fetchNextPage()}>
            <ButtonText>
              <Trans>Try again</Trans>
            </ButtonText>
          </Button>
        ) : undefined
      }
      refreshControl={
        hasSession ? (
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => void query.refetch()}
          />
        ) : undefined
      }
      onEndReached={() => {
        if (
          query.hasNextPage &&
          !query.isFetching &&
          !query.isFetchNextPageError
        ) {
          void query.fetchNextPage()
        }
      }}
    />
  )
}

export function ActivityRow({
  item,
  tab = 'activity',
}: {
  item: Omit<Activity, 'record'> & {record?: Activity['record']}
  tab?: 'activity' | 'discover'
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const groupControl = Dialog.useDialogControl()
  const ax = useAnalytics()
  const {fonts} = useAlf()
  const iconScale = useNativeFontScale() * fonts.scaleMultiplier
  const timeAgo = useGetTimeAgo()
  const moderationOpts = useModerationOpts()
  const {view} = item
  if (!view || !moderationOpts) return null

  const external = app.bsky.embed.external
  const post = bsky.isType(app.bsky.feed.defs.postView, view) ? view : undefined
  const article = bsky.isType(external.viewArticle, view) ? view : undefined
  const gallery = bsky.isType(external.viewGallery, view) ? view : undefined
  const stream = bsky.isType(external.viewLivestream, view) ? view : undefined
  const publication = bsky.isType(external.viewArticlePublication, view)
    ? view
    : undefined
  const content = article ?? gallery ?? stream ?? publication
  const text =
    post && bsky.matches(app.bsky.feed.post, post.record)
      ? post.record.text
      : content?.title
  const destination = post
    ? {
        screen: 'PostThread' as const,
        params: {name: post.author.did, rkey: new AtUri(post.uri).rkey},
      }
    : content?.uri.startsWith('https://')
      ? content.uri
      : undefined
  if (!text || !destination) return null

  const decision = post
    ? moderatePost(post, moderationOpts)
    : content
      ? moderateExternalView(
          {
            ...content,
            associatedRefs:
              content.associatedRefs ??
              (item.record?.cid
                ? [{uri: item.record.uri, cid: item.record.cid}]
                : []),
          },
          moderationOpts,
        )
      : undefined
  const ui = decision?.ui('contentList')
  const actor =
    item.actor &&
    !moderateProfile(item.actor, moderationOpts).ui('profileView').filter
      ? item.actor
      : undefined
  if (ui?.filter) return null

  const publisher = matchStandardSitePublisherByUri(
    article?.publisher?.uri ?? content?.uri,
  )
  const appName = gallery
    ? 'Grain'
    : stream
      ? 'Streamplace'
      : post
        ? 'Bluesky'
        : publisher?.name
  const AppIcon = stream ? Streamplace : publisher?.Icon
  const timeElapsed = item.record
    ? timeAgo(item.record.indexedAt, Date.now(), {format: 'short'})
    : undefined
  return (
    <ContentHider modui={ui}>
      <View
        style={[
          a.border,
          a.rounded_md,
          a.p_md,
          a.gap_xs,
          t.atoms.border_contrast_low,
        ]}>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {appName && timeElapsed ? (
            <Trans comment="Atmosphere activity attribution. The elapsed time and app name may be reordered.">
              {timeElapsed} on{' '}
              <Text style={a.font_semi_bold}>
                {AppIcon ? (
                  <>
                    <AppIcon
                      width={12 * iconScale}
                      style={{transform: [{translateY: 1.5 * iconScale}]}}
                    />
                    {'\u00a0'}
                  </>
                ) : null}
                {appName}
              </Text>
            </Trans>
          ) : (
            (timeElapsed ?? appName)
          )}
        </Text>
        {actor ? (
          <Link
            to={{screen: 'Profile', params: {name: actor.did}}}
            label={actor.handle}>
            <Text style={a.font_semi_bold}>
              {actor.displayName || actor.handle}
            </Text>
          </Link>
        ) : null}
        <Link
          to={destination}
          label={text}
          preferNativeApp={!!gallery}
          onPress={() =>
            ax.metric('atmosphere:content:press', {
              tab,
              collection: item.collection,
            })
          }>
          <Text numberOfLines={3} style={[a.text_md, a.font_semi_bold]}>
            {text}
          </Text>
        </Link>
        {content?.description ? (
          <Text numberOfLines={2} style={t.atoms.text_contrast_medium}>
            {content.description}
          </Text>
        ) : null}
        {item.count ? (
          <Text style={t.atoms.text_contrast_medium}>
            <Plural
              value={item.count}
              one="# related activity"
              other="# related activities"
            />
          </Text>
        ) : null}
        {item.related?.length ? (
          <>
            <Button
              label={l`View more activity`}
              onPress={() => groupControl.open()}>
              <ButtonText>
                <Trans>View more activity</Trans>
              </ButtonText>
            </Button>
            <ActivityGroupDialog
              control={groupControl}
              activities={item.related}
              collection={item.collection}
              actor={item.actor}
              renderItem={related => <ActivityRow item={related} />}
            />
          </>
        ) : null}
      </View>
    </ContentHider>
  )
}
