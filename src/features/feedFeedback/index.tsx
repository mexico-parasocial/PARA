import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import {AppState, type AppStateStatus} from 'react-native'
import {type AtUriString, type DidString} from '@atproto/syntax'
import throttle from 'lodash.throttle'

import {PROD_FEEDS, STAGING_FEEDS} from '#/lib/constants'
import {useNonReactiveCallback} from '#/lib/hooks/useNonReactiveCallback'
import {type FeedSourceInfo, isFeedSourceFeedInfo} from '#/state/queries/feed'
import {
  type FeedDescriptor,
  type FeedPostSliceItem,
} from '#/state/queries/post-feed'
import {useAppviewClient} from '#/state/session'
import {getItemsForFeedback} from '#/view/com/posts/PostFeed'
import {useAnalytics} from '#/analytics'
import {app, type com, type tools} from '#/lexicons'
import * as bsky from '#/types/bsky'

export const FEEDBACK_FEEDS = [...PROD_FEEDS, ...STAGING_FEEDS]

export const THIRD_PARTY_ALLOWED_INTERACTIONS = new Set<
  app.bsky.feed.defs.Interaction['event']
>([
  // These are explicit actions and are therefore fine to send.
  'app.bsky.feed.defs#requestLess',
  'app.bsky.feed.defs#requestMore',
  // These can be inferred from the firehose and are therefore fine to send.
  'app.bsky.feed.defs#interactionLike',
  'app.bsky.feed.defs#interactionQuote',
  'app.bsky.feed.defs#interactionReply',
  'app.bsky.feed.defs#interactionFollow',
  // This can be inferred from pagination requests for everything except the very last page
  // so it is fine to send. It is crucial for third party algorithmic feeds to receive these.
  'app.bsky.feed.defs#interactionSeen',
])

type FeedFeedbackViewContext = 'feed' | 'thread'

type FeedFeedbackPayload =
  | {
      type:
        | 'save'
        | 'unsave'
        | 'hide'
        | 'blockAuthor'
        | 'muteAuthor'
        | 'unmuteAuthor'
    }
  | {type: 'report'; reason: tools.ozone.report.defs.ReasonType}

const PRIVATE_FEEDBACK_EVENT = 'app.bsky.feed.defs#interactionUnspecced'

export type StateContext = {
  enabled: boolean
  onItemSeen: (item: Parameters<typeof getItemsForFeedback>[0]) => void
  sendInteraction: (interaction: app.bsky.feed.defs.Interaction) => void
  feedDescriptor: FeedDescriptor | undefined
  feedSourceInfo: FeedSourceInfo | undefined
}

const stateContext = createContext<StateContext>({
  enabled: false,
  onItemSeen: (_item: Parameters<typeof getItemsForFeedback>[0]) => {},
  sendInteraction: (_interaction: app.bsky.feed.defs.Interaction) => {},
  feedDescriptor: undefined,
  feedSourceInfo: undefined,
})
stateContext.displayName = 'FeedFeedbackContext'

export function useFeedFeedback(
  feedSourceInfo: FeedSourceInfo | undefined,
  hasSession: boolean,
  viewContext: FeedFeedbackViewContext = 'feed',
) {
  const feed =
    feedSourceInfo && isFeedSourceFeedInfo(feedSourceInfo)
      ? feedSourceInfo
      : undefined
  const feedDescriptor = feed?.feedDescriptor
  const proxyDid = feed?.view?.did
  const isDiscover = isDiscoverFeed(feedDescriptor)
  const enabled = Boolean(
    hasSession && proxyDid && (isDiscover || feed?.acceptsInteractions),
  )
  const sendInteraction = useFeedFeedbackCore({
    feedUri: feed?.uri as AtUriString | undefined,
    proxyDid,
    enabled,
    allowAllEvents: isDiscover,
    viewContext,
  })
  // Each slice item belongs to the request that returned it.
  const seen = useRef(new WeakSet<FeedPostSliceItem>())
  const onItemSeen = useCallback(
    (item: Parameters<typeof getItemsForFeedback>[0]) => {
      if (!enabled) return
      for (const {item: post, feedContext, reqId} of getItemsForFeedback(
        item,
      )) {
        if (seen.current.has(post)) continue
        seen.current.add(post)
        sendInteraction({
          item: post.uri as AtUriString,
          event: 'app.bsky.feed.defs#interactionSeen',
          feedContext,
          reqId,
        })
      }
    },
    [enabled, sendInteraction],
  )
  return useMemo(
    () => ({
      enabled,
      onItemSeen,
      sendInteraction,
      feedDescriptor,
      feedSourceInfo: feed,
    }),
    [enabled, onItemSeen, sendInteraction, feedDescriptor, feed],
  )
}

export function useFeedFeedbackCore({
  feedUri,
  proxyDid,
  enabled,
  allowAllEvents,
  viewContext = 'feed',
}: {
  feedUri?: AtUriString
  proxyDid?: DidString
  enabled: boolean
  allowAllEvents: boolean
  viewContext?: FeedFeedbackViewContext
}) {
  const ax = useAnalytics()
  const client = useAppviewClient()
  const feedDescriptor = feedUri ? `feedgen|${feedUri}` : undefined
  const emitStats = useNonReactiveCallback(
    (stats: AggregatedStats, feed: string) => {
      if (stats.clickthroughCount) {
        ax.metric('feed:clickthrough', {count: stats.clickthroughCount, feed})
        stats.clickthroughCount = 0
      }
      if (stats.engagedCount) {
        ax.metric('feed:engaged', {count: stats.engagedCount, feed})
        stats.engagedCount = 0
      }
      if (stats.seenCount) {
        ax.metric('feed:seen', {count: stats.seenCount, feed})
        stats.seenCount = 0
      }
    },
  )

  const sender = useMemo(() => {
    const queue = new Set<string>()
    const history = new WeakSet<app.bsky.feed.defs.Interaction>()
    const stats = createAggregatedStats()
    const sendStats = throttle(() => {
      if (feedDescriptor) emitStats(stats, feedDescriptor)
    }, 45e3)
    const sendBatch = throttle(
      () => {
        if (!enabled || !feedUri || !proxyDid || queue.size === 0) return

        const interactions = Array.from(queue, value => ({
          ...toInteraction(value),
          viewContext,
        }))
        queue.clear()

        // Override the AppView service while preserving the account's own PDS.
        client
          .call(
            app.bsky.feed.sendInteractions,
            {interactions, feed: feedUri},
            {service: `${proxyDid}#bsky_fg`},
          )
          .catch(() => {}) // Feedback is best effort.

        sendOrAggregateInteractionsForStats(stats, interactions)
        sendStats()
      },
      10e3,
      {leading: false, trailing: true},
    )

    function sendInteraction(interaction: app.bsky.feed.defs.Interaction) {
      const {event} = interaction
      if (
        !enabled ||
        !feedUri ||
        !proxyDid ||
        !event ||
        (!allowAllEvents && !THIRD_PARTY_ALLOWED_INTERACTIONS.has(event)) ||
        history.has(interaction)
      ) {
        return
      }
      history.add(interaction)
      const entry = toString(interaction)
      if (event === PRIVATE_FEEDBACK_EVENT) queue.delete(entry)
      queue.add(entry)
      sendBatch()
    }

    return {sendInteraction, sendBatch, sendStats}
  }, [
    client,
    enabled,
    feedUri,
    proxyDid,
    feedDescriptor,
    allowAllEvents,
    viewContext,
    emitStats,
  ])

  useEffect(() => {
    if (!enabled) return
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background') sender.sendBatch.flush()
    })
    return () => {
      sub.remove()
      sender.sendBatch.flush()
      sender.sendBatch.cancel()
      sender.sendStats.flush()
      sender.sendStats.cancel()
    }
  }, [enabled, sender])

  return sender.sendInteraction
}

export const FeedFeedbackProvider = stateContext.Provider

export function useFeedFeedbackContext() {
  return useContext(stateContext)
}

// TODO
// We will introduce a permissions framework for 3p feeds to
// take advantage of the feed feedback API. Until that's in
// place, we're hardcoding it to the discover feed.
// -prf
export function isDiscoverFeed(feed?: FeedDescriptor) {
  return !!feed && FEEDBACK_FEEDS.includes(feed)
}

function toString(interaction: app.bsky.feed.defs.Interaction): string {
  const {item, event, feedContext, reqId, via, payload} = interaction
  return JSON.stringify({item, event, feedContext, reqId, via, payload})
}

function toInteraction(value: string): app.bsky.feed.defs.Interaction {
  return JSON.parse(value) as app.bsky.feed.defs.Interaction
}

type AggregatedStats = {
  clickthroughCount: number
  engagedCount: number
  seenCount: number
}

function createAggregatedStats(): AggregatedStats {
  return {
    clickthroughCount: 0,
    engagedCount: 0,
    seenCount: 0,
  }
}

function sendOrAggregateInteractionsForStats(
  stats: AggregatedStats,
  interactions: app.bsky.feed.defs.Interaction[],
) {
  for (let interaction of interactions) {
    switch (interaction.event) {
      // The events are aggregated and sent later in batches.
      case 'app.bsky.feed.defs#clickthroughAuthor':
      case 'app.bsky.feed.defs#clickthroughEmbed':
      case 'app.bsky.feed.defs#clickthroughItem': {
        stats.clickthroughCount++
        break
      }
      case 'app.bsky.feed.defs#interactionLike':
      case 'app.bsky.feed.defs#interactionQuote':
      case 'app.bsky.feed.defs#interactionReply':
      case 'app.bsky.feed.defs#interactionShare': {
        stats.engagedCount++
        break
      }
      case 'app.bsky.feed.defs#interactionSeen': {
        stats.seenCount++
        break
      }
    }
  }
}

export type FeedItem = {
  uri: AtUriString
  authorDid: DidString
  feedContext?: string
  reqId?: string
  via?: com.atproto.repo.strongRef.Main
}

export function repostVia(reason: unknown): FeedItem['via'] {
  return bsky.isType(app.bsky.feed.defs.reasonRepost, reason) &&
    reason.uri &&
    reason.cid
    ? {uri: reason.uri, cid: reason.cid}
    : undefined
}

const FeedItemContext = createContext<FeedItem | undefined>(undefined)
export const FeedItemProvider = FeedItemContext.Provider

export function useFeedItemFeedback() {
  const item = useContext(FeedItemContext)
  const feedback = useFeedFeedbackContext()
  const send = (
    event: app.bsky.feed.defs.Interaction['event'],
    postUri?: AtUriString,
    payload?: FeedFeedbackPayload,
  ) => {
    if (!item || (postUri && postUri !== item.uri)) return
    feedback.sendInteraction({
      item: item.uri,
      event,
      feedContext: item.feedContext,
      reqId: item.reqId,
      via: item.via,
      payload,
    })
  }
  const sendPrivate = (payload: FeedFeedbackPayload, postUri: AtUriString) =>
    send(PRIVATE_FEEDBACK_EVENT, postUri, payload)
  return {item, send, sendPrivate, feedback}
}
