import {type AtUriString} from '@atproto/syntax'

import {PROD_DEFAULT_FEED} from '#/lib/constants'
import {useSession} from '#/state/session'
import {useFeedFeedbackCore} from '#/features/feedFeedback'
import {type app} from '#/lexicons'
import {getAtmosphereContentIdentity} from './metrics'

const FEEDS = {
  discover: 'atmosphere-activity',
  articles: 'atmosphere-articles',
  photos: 'atmosphere-galleries',
} as const

type RecommendationSection = keyof typeof FEEDS
export type RecommendationFeedback = (
  event: NonNullable<app.bsky.feed.defs.Interaction['event']>,
) => void

export function getRecommendationRecordUri(
  view: {associatedRefs?: readonly {uri: string}[]},
  collection: string,
) {
  return getAtmosphereContentIdentity(collection, view.associatedRefs)?.uri
}

export function useAtmosphereFeedback(
  section: RecommendationSection,
  reqId?: string,
) {
  const {hasSession} = useSession()
  const enabled = hasSession && Boolean(reqId)
  const sendInteraction = useFeedFeedbackCore({
    enabled,
    feedUri: PROD_DEFAULT_FEED(FEEDS[section]) as AtUriString,
    proxyDid: 'did:web:discover.bsky.app',
    allowAllEvents: true,
  })

  return (
    view: {associatedRefs?: readonly {uri: string}[]},
    collection: string,
    feedContext?: string,
  ): RecommendationFeedback | undefined => {
    if (!enabled) return
    const item = getRecommendationRecordUri(view, collection)
    if (!item) return
    return event => sendInteraction({item, event, reqId, feedContext})
  }
}
