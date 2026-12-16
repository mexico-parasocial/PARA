import {useEffect, useRef, useState} from 'react'
import {FlatList, RefreshControl, View} from 'react-native'
import {Image} from 'expo-image'
import {AtUri} from '@atproto/syntax'
import {
  moderatePost,
  moderateProfile,
  type ModerationOpts,
} from '@bsky/sdk/moderation'
import {Plural, Trans, useLingui} from '@lingui/react/macro'

import {useNonReactiveCallback} from '#/lib/hooks/useNonReactiveCallback'
import {useGetTimeAgo} from '#/lib/hooks/useTimeAgo'
import {moderateExternalView} from '#/lib/moderation/moderateExternalView'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {Nux, useNux, useSaveNux} from '#/state/queries/nuxs'
import {useSession} from '#/state/session'
import {atoms as a, useAlf, useTheme} from '#/alf'
import {useNativeFontScale} from '#/alf/util/dimensions'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Streamplace} from '#/components/icons/community/Streamplace'
import {isModifiedClickEvent, Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import {ContentHider} from '#/components/moderation/ContentHider'
import {
  matchStandardSitePublisherByProvider,
  matchStandardSitePublisherByUri,
} from '#/components/Post/Embed/StandardSiteEmbed/publishers'
import {Text} from '#/components/Typography'
import {useAnalytics} from '#/analytics'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {AboutAtmosphereDialog} from './components/AboutAtmosphereDialog'
import {ActivityGroupDialog} from './components/ActivityGroupDialog'
import {AtmosphereCardMenu} from './components/AtmosphereCardMenu'
import {AtmosphereRecordAction} from './components/AtmosphereRecordAction'
import {FeaturedApps} from './components/FeaturedApps'
import {FeaturedLivestreams} from './components/FeaturedLivestreams'
import {FeaturedPublications} from './components/FeaturedPublications'
import {PhotoDialog} from './components/PhotoDialog'
import {type Activity, getActivityRows} from './data/activityTimeline'
import {
  getAtmosphereApps,
  getAtmosphereLivestreams,
  getAtmospherePublications,
} from './data/exploreData'
import {type ActivityFeedRow, mixActivityFeed} from './data/mixActivityFeed'
import {useAtmosphereActivityQuery} from './data/useAtmosphereActivityQuery'
import {useAtmosphereExploreQuery} from './data/useAtmosphereExploreQuery'
import {useAtmosphereRecommendedActivityQuery} from './data/useAtmosphereRecommendedActivityQuery'
import {type RecommendationFeedback, useAtmosphereFeedback} from './feedback'
import {getAtmosphereContentIdentity} from './metrics'

type TimelineItem = {key: string; uri: string; content: Activity}
type Recommendation = {
  key: string
  uri: string
  content: {
    view: Extract<
      app.bsky.unspecced.getAtmosphereRecommendedActivity.Item['view'],
      {
        $type:
          | 'app.bsky.embed.external#viewArticle'
          | 'app.bsky.embed.external#viewGallery'
      }
    >
    collection: 'site.standard.document' | 'social.grain.gallery'
  }
  reqId?: string
  feedContext?: string
}
type FeedRow = ActivityFeedRow<TimelineItem, Recommendation>

const ACTIVITY_VIEWABILITY = {
  itemVisiblePercentThreshold: 40,
  minimumViewTime: 500,
}

export function AtmosphereActivityTab({
  active = true,
  onPressSeeMoreApps,
}: {
  active?: boolean
  onPressSeeMoreApps?: () => void
}) {
  const {currentAccount, hasSession} = useSession()
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const moderationOpts = useModerationOpts()
  const query = useAtmosphereActivityQuery(active)
  const recommendations = useAtmosphereRecommendedActivityQuery(active, 50)
  const explore = useAtmosphereExploreQuery(active)
  const reqId = recommendations.data?.recIdStr
  const getFeedback = useAtmosphereFeedback('discover', reqId)
  const welcomeControl = Dialog.useDialogControl()
  const [firstActionTitle, setFirstActionTitle] = useState<string>()
  const shownWelcome = useRef(new Set<string>())
  const {nux, status} = useNux(Nux.AtmosphereFirstActionWelcomeDialog)
  const {mutate: saveNux} = useSaveNux()
  const onFirstAction = (title: string) => {
    const did = currentAccount?.did
    if (
      !active ||
      !did ||
      status !== 'ready' ||
      nux?.completed ||
      shownWelcome.current.has(did)
    ) {
      return
    }
    shownWelcome.current.add(did)
    setFirstActionTitle(title)
    welcomeControl.open()
    saveNux({
      id: Nux.AtmosphereFirstActionWelcomeDialog,
      completed: true,
      data: undefined,
    })
  }

  const firstPage = query.data?.pages[0]
  const timelineStreams = getAtmosphereLivestreams({
    livestreams: {
      items: (firstPage ? getActivityRows([firstPage]) : []).flatMap(item => {
        const view = item.view
        if (
          !moderationOpts ||
          !view ||
          !bsky.isType(app.bsky.embed.external.viewLivestream, view) ||
          !isLiveStream(view) ||
          getActivityModeration(item, moderationOpts)?.ui('contentList').filter
        ) {
          return []
        }
        return [
          {
            view: {
              ...view,
              active: true,
              associatedProfiles: view.associatedProfiles?.length
                ? view.associatedProfiles
                : item.actor && [item.actor],
            },
            featured: false,
          },
        ]
      }),
    },
  })
  const liveStreams =
    timelineStreams.length > 0
      ? timelineStreams
      : getAtmosphereLivestreams({
          livestreams: {
            items: (explore.data?.livestreams.items ?? []).filter(
              ({view}) =>
                moderationOpts &&
                isLiveStream(view) &&
                !moderateExternalView(
                  {...view, associatedRefs: view.associatedRefs ?? []},
                  moderationOpts,
                ).ui('contentList').filter,
            ),
          },
        })
  const liveUris = new Set(liveStreams.map(stream => stream.href))
  const pages = (query.data?.pages ?? []).map(page =>
    getActivityRows([page]).flatMap((content): TimelineItem[] => {
      if (
        !moderationOpts ||
        getActivityModeration(content, moderationOpts)?.ui('contentList')
          .filter ||
        (content.view &&
          'uri' in content.view &&
          liveUris.has(content.view.uri))
      ) {
        return []
      }
      const uri =
        content.view && 'uri' in content.view
          ? content.view.uri
          : content.record.uri
      return [{key: content.record.uri, uri, content}]
    }),
  )
  const recommended = (recommendations.data?.items ?? []).flatMap(
    ({view, feedContext}): Recommendation[] => {
      const gallery = bsky.isType(app.bsky.embed.external.viewGallery, view)
      if (
        !moderationOpts ||
        (!gallery && !bsky.isType(app.bsky.embed.external.viewArticle, view)) ||
        moderateExternalView(
          {...view, associatedRefs: view.associatedRefs ?? []},
          moderationOpts,
        ).ui('contentList').filter
      ) {
        return []
      }
      return [
        {
          key: view.uri,
          uri: view.uri,
          content: {
            view,
            collection: gallery
              ? 'social.grain.gallery'
              : 'site.standard.document',
          },
          reqId,
          feedContext,
        },
      ]
    },
  )

  const data = explore.data
  const apps = data ? getAtmosphereApps(data).slice(0, 3) : []
  const publications = data ? getAtmospherePublications(data) : []
  const rows = mixActivityFeed({
    pages,
    recommendations: recommended,
    interstitials: [
      ...(apps.length ? ['featuredApps' as const] : []),
      ...(publications.length ? ['featuredPublications' as const] : []),
    ],
    atEnd: !hasSession || (query.data ? !query.hasNextPage : query.isError),
    recommendationId: reqId,
  })

  const seen = useRef(new Set<string>())
  const feedbackSeen = useRef<{reqId?: string; uris: Set<string>}>({
    uris: new Set(),
  })
  const visible = useRef<{item: FeedRow; index?: number | null}[]>([])
  const loggedLiveNow = useRef(false)
  useEffect(() => {
    if (active && timelineStreams.length && !loggedLiveNow.current) {
      loggedLiveNow.current = true
      ax.metric('atmosphere:liveNow:seen', {
        tab: 'activity',
        streamCount: timelineStreams.length,
      })
    }
  }, [active, ax, timelineStreams.length])
  const logVisible = useNonReactiveCallback(() => {
    if (!active) return
    if (feedbackSeen.current.reqId !== reqId) {
      feedbackSeen.current = {reqId, uris: new Set()}
    }
    for (const {item: row, index} of visible.current) {
      if (row.kind === 'recommendationsHeader') continue
      if (row.kind === 'interstitial') {
        if (typeof index === 'number' && !seen.current.has(row.key)) {
          seen.current.add(row.key)
          ax.metric('atmosphere:interstitial:seen', {
            tab: 'activity',
            position: index,
            interstitial:
              row.section === 'featuredApps'
                ? 'featuredApps'
                : 'recommendedPublications',
          })
        }
        continue
      }
      if (row.kind === 'recommendation' && row.item.reqId !== reqId) continue
      const identity = getActivityContentIdentity(row.item.content)
      if (!identity) continue
      if (!seen.current.has(identity.uri)) {
        seen.current.add(identity.uri)
        ax.metric('atmosphere:content:impression', {
          tab: 'activity',
          ...identity,
        })
      }
      if (
        row.kind !== 'recommendation' ||
        feedbackSeen.current.uris.has(identity.uri)
      )
        continue
      const {content, feedContext} = row.item
      const send = getFeedback(content.view, content.collection, feedContext)
      if (send) {
        feedbackSeen.current.uris.add(identity.uri)
        send('app.bsky.feed.defs#interactionSeen')
      }
    }
  })
  const onViewableItemsChanged = useNonReactiveCallback(
    ({viewableItems}: {viewableItems: typeof visible.current}) => {
      visible.current = viewableItems
      logVisible()
    },
  )
  useEffect(() => {
    logVisible()
  }, [active, reqId, logVisible])

  const refresh = () => {
    if (hasSession) void query.refetch()
    void recommendations.refetch()
    void explore.refetch()
  }

  return (
    <>
      <FlatList
        testID="atmosphereActivityTab"
        data={rows}
        contentContainerStyle={[a.px_lg, a.py_md, a.gap_md]}
        keyExtractor={row => row.key}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={ACTIVITY_VIEWABILITY}
        renderItem={({item: row}) => {
          switch (row.kind) {
            case 'activity':
              return (
                <ActivityRow
                  item={row.item.content}
                  onFirstAction={onFirstAction}
                />
              )
            case 'recommendation': {
              const {content, feedContext} = row.item
              return (
                <View style={a.gap_xs}>
                  {row.mixed ? (
                    <Text>
                      <Trans>Recommended</Trans>
                    </Text>
                  ) : null}
                  <ActivityRow
                    item={content}
                    onFirstAction={onFirstAction}
                    sendFeedback={
                      row.item.reqId === reqId
                        ? getFeedback(
                            content.view,
                            content.collection,
                            feedContext,
                          )
                        : undefined
                    }
                  />
                </View>
              )
            }
            case 'recommendationsHeader':
              return (
                <View style={a.gap_xs}>
                  {row.caughtUp ? (
                    <Text>
                      <Trans>You’re all caught up</Trans>
                    </Text>
                  ) : null}
                  <Text
                    accessibilityRole="header"
                    style={[a.text_lg, a.font_semi_bold]}>
                    <Trans>Recommended for you</Trans>
                  </Text>
                </View>
              )
            case 'interstitial':
              return row.section === 'featuredApps' ? (
                <FeaturedApps apps={apps} onPressSeeMore={onPressSeeMoreApps} />
              ) : (
                <FeaturedPublications
                  publications={publications}
                  tab="activity"
                />
              )
          }
        }}
        ListHeaderComponent={
          liveStreams.length ? (
            <FeaturedLivestreams
              livestreams={liveStreams}
              liveNow={timelineStreams.length > 0}
            />
          ) : undefined
        }
        ListEmptyComponent={
          (hasSession && query.isPending) ||
          recommendations.isPending ||
          (!moderationOpts && !query.isError && !recommendations.isError) ? (
            <Loader size="lg" />
          ) : query.isError || recommendations.isError ? (
            <View style={a.gap_sm}>
              <Text>
                <Trans>Could not load Atmosphere activity.</Trans>
              </Text>
              <Button label={l`Try again`} onPress={refresh}>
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
          <RefreshControl
            refreshing={
              (query.isRefetching && !query.isFetchingNextPage) ||
              recommendations.isRefetching
            }
            onRefresh={refresh}
          />
        }
        onEndReached={() => {
          if (
            active &&
            query.hasNextPage &&
            !query.isFetching &&
            !query.isFetchNextPageError
          ) {
            void query.fetchNextPage()
          }
        }}
      />
      <AboutAtmosphereDialog
        control={welcomeControl}
        firstActionTitle={firstActionTitle}
      />
    </>
  )
}

function isLiveStream(view: app.bsky.embed.external.ViewLivestream) {
  if (view.endedAt) return false
  return view.lastSeenAt
    ? Date.now() - Date.parse(view.lastSeenAt) < 120_000
    : view.active
}

type ActivityRowItem = Omit<Activity, 'record'> & {record?: Activity['record']}

function getActivityContentIdentity({
  record,
  view,
  collection,
}: ActivityRowItem) {
  return getAtmosphereContentIdentity(
    collection,
    record
      ? [record]
      : view && 'associatedRefs' in view
        ? view.associatedRefs
        : undefined,
  )
}

function getActivityModeration(
  {view, record}: ActivityRowItem,
  opts: ModerationOpts,
) {
  if (!view) return
  if (bsky.isType(app.bsky.feed.defs.postView, view))
    return moderatePost(view, opts)
  const external = app.bsky.embed.external
  if (
    bsky.isType(external.viewArticle, view) ||
    bsky.isType(external.viewGallery, view) ||
    bsky.isType(external.viewLivestream, view) ||
    bsky.isType(external.viewArticlePublication, view)
  ) {
    return moderateExternalView(
      {
        ...view,
        associatedRefs:
          view.associatedRefs ??
          (record?.cid ? [{uri: record.uri, cid: record.cid}] : []),
      },
      opts,
    )
  }
}

export function ActivityRow({
  item,
  tab = 'activity',
  sendFeedback,
  onFirstAction,
}: {
  item: ActivityRowItem
  tab?: 'activity' | 'discover'
  sendFeedback?: RecommendationFeedback
  onFirstAction?: (title: string) => void
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const groupControl = Dialog.useDialogControl()
  const photoControl = Dialog.useDialogControl()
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

  const ui = getActivityModeration(item, moderationOpts)?.ui('contentList')
  const actor =
    item.actor &&
    !moderateProfile(item.actor, moderationOpts).ui('profileView').filter
      ? item.actor
      : undefined
  if (ui?.filter) return null

  const galleryAuthor = gallery?.associatedProfiles?.[0] ?? actor
  const galleryImage = gallery?.items.find(item =>
    bsky.isType(external.viewGalleryImage, item),
  )
  const image = galleryImage?.thumbnail ?? article?.image ?? stream?.image

  const publisher =
    matchStandardSitePublisherByProvider(
      article?.publisher?.providerId ?? content?.providerId,
    ) ??
    matchStandardSitePublisherByUri(article?.publisher?.uri ?? content?.uri)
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
        {sendFeedback && article ? (
          <AtmosphereCardMenu
            type="article"
            item={article}
            author={actor}
            reportableTypes={['site.standard.document']}
            sendFeedback={sendFeedback}
          />
        ) : sendFeedback && gallery ? (
          <AtmosphereCardMenu
            type="photo"
            item={gallery}
            author={actor}
            reportableTypes={['social.grain.gallery', 'social.grain.photo']}
            sendFeedback={sendFeedback}
          />
        ) : null}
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
          onPress={event => {
            const openPhotos =
              !!gallery && !!galleryAuthor && !isModifiedClickEvent(event)
            sendFeedback?.('app.bsky.feed.defs#clickthroughItem')
            const identity = getActivityContentIdentity(item)
            if (identity) {
              ax.metric('atmosphere:content:press', {
                ...identity,
                tab,
                destination: openPhotos
                  ? 'photoDialog'
                  : post
                    ? 'post'
                    : 'external',
              })
            }
            if (openPhotos) {
              event.preventDefault()
              photoControl.open()
              return false
            }
          }}>
          {image?.startsWith('https://') ? (
            <Image
              source={image}
              style={[a.w_full, a.rounded_md, a.mb_sm, {aspectRatio: 16 / 9}]}
              contentFit="cover"
              accessibilityLabel={galleryImage?.alt}
              accessibilityHint=""
              accessible={!!galleryImage?.alt}
            />
          ) : null}
          <Text numberOfLines={3} style={[a.text_md, a.font_semi_bold]}>
            {text}
          </Text>
        </Link>
        {gallery && galleryAuthor ? (
          <PhotoDialog
            control={photoControl}
            gallery={gallery}
            author={galleryAuthor}
            sendFeedback={sendFeedback}
            tab={tab}
          />
        ) : null}
        {content?.description ? (
          <Text numberOfLines={2} style={t.atoms.text_contrast_medium}>
            {content.description}
          </Text>
        ) : null}
        {article?.viewer ? (
          <AtmosphereRecordAction
            kind="recommend"
            references={article.associatedRefs}
            viewer={{uri: article.viewer.like}}
            sendFeedback={sendFeedback}
            onCreated={() => onFirstAction?.(text)}
          />
        ) : null}
        {gallery?.viewer ? (
          <AtmosphereRecordAction
            kind="favorite"
            references={gallery.associatedRefs}
            viewer={{uri: gallery.viewer.like}}
            sendFeedback={sendFeedback}
            onCreated={() => onFirstAction?.(text)}
          />
        ) : null}
        {publication?.viewer ? (
          <AtmosphereRecordAction
            kind="subscribe"
            references={publication.associatedRefs}
            viewer={{uri: publication.viewer.subscription}}
            sendFeedback={sendFeedback}
            onCreated={() => onFirstAction?.(text)}
          />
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
