import {type Insets, Platform} from 'react-native'
import * as Device from 'expo-device'
import {type Service} from '@atproto/lex'
import {api} from '@bsky/sdk'

import {BLUESKY_PROXY_DID, CHAT_PROXY_DID, IS_DEV, MOD_PROXY_DID} from '#/env'
import {type app} from '#/lexicons'

// Physical devices must set EXPO_PUBLIC_LOCAL_DEV_IP in .env.local to reach
// the dev machine (localhost on a phone is the phone itself). The localhost
// fallback is deliberately wrong for that case — a confusing connection
// error beats silently pointing at a machine that may not be the dev Mac.
const LOCAL_DEV_IP = process.env.EXPO_PUBLIC_LOCAL_DEV_IP || 'localhost'
const LOCAL_DEV_SERVICE_OVERRIDE = process.env.EXPO_PUBLIC_LOCAL_DEV_SERVICE
const DEFAULT_SERVICE_OVERRIDE = process.env.EXPO_PUBLIC_DEFAULT_SERVICE
const USE_LOCAL_DEFAULT_SERVICE =
  process.env.EXPO_PUBLIC_USE_LOCAL_DEV_SERVICE === '1'
const USE_LOCAL_DEMO_DEFAULTS =
  !DEFAULT_SERVICE_OVERRIDE && (USE_LOCAL_DEFAULT_SERVICE || __DEV__)
const IS_IOS_SIMULATOR = Platform.OS === 'ios' && !Device.isDevice

export const LOCAL_DEV_SERVICE =
  LOCAL_DEV_SERVICE_OVERRIDE ||
  (Platform.OS === 'android'
    ? 'http://10.0.2.2:2583'
    : Platform.OS === 'ios'
      ? IS_IOS_SIMULATOR
        ? 'http://localhost:2583'
        : `http://${LOCAL_DEV_IP}:2583`
      : 'http://localhost:2583')
export const STAGING_SERVICE = 'https://staging.bsky.dev'
export const BSKY_SERVICE = 'https://bsky.social'
export const CHAT_SERVICE = 'https://api.bsky.chat'
export const BSKY_SERVICE_DID = 'did:web:bsky.social'
export const PUBLIC_BSKY_SERVICE = 'https://public.api.bsky.app'
// Local/dev builds should default to the local PDS for seeded demo accounts.
// Production/staging can still force a service explicitly with
// EXPO_PUBLIC_DEFAULT_SERVICE.
export const DEFAULT_SERVICE =
  DEFAULT_SERVICE_OVERRIDE ||
  (USE_LOCAL_DEMO_DEFAULTS ? LOCAL_DEV_SERVICE : BSKY_SERVICE)
export const IS_LOCAL_DEV_MODE = DEFAULT_SERVICE === LOCAL_DEV_SERVICE
export const DEV_ENV_APPVIEW =
  process.env.EXPO_PUBLIC_LOCAL_APPVIEW_URL || `http://${LOCAL_DEV_IP}:2584`
// The local AppView's DID, used as the `atproto-proxy` target for local
// accounts. dev-env derives it from a PLC create-op signed with the fixed dev
// `bsky` key (DEV_BSKY_HEX) that names `http://localhost:2584` as endpoint
// (WatZappa packages/dev-env/src/bsky.ts), so every machine running a current
// dev-env build gets this same DID. Builds older than that fix minted a random
// DID per run. The source of truth is `bsky.did` on the introspection server
// (http://127.0.0.1:2581); a DID the local PLC does not know makes every
// proxied call, sign-in included, fail with "could not resolve proxy did".
// Override with EXPO_PUBLIC_LOCAL_BSKY_PROXY_DID.
export const DEV_ENV_APPVIEW_DID = `did:plc:6gcjjmsoeyaq4xgvkofdklqc`
export const HELP_DESK_URL = `https://para.social/support`
export const EMBED_SERVICE = 'https://embed.bsky.app'
export const EMBED_SCRIPT = `${EMBED_SERVICE}/static/embed.js`
export const BSKY_DOWNLOAD_URL = 'https://bsky.app/download'
export const STARTER_PACK_MAX_SIZE = 150
export const CARD_ASPECT_RATIO = 1200 / 630

// HACK
// Yes, this is exactly what it looks like. It's a hard-coded constant
// reflecting the number of new users in the last week. We don't have
// time to add a route to the servers for this so we're just going to hard
// code and update this number with each release until we can get the
// server route done.
// -prf
// MVP: only show in dev builds to avoid stale/misleading stats in production.
export const JOINED_THIS_WEEK = __DEV__ ? 560000 : undefined // estimate as of 12/18/24

// MVP: debug DIDs for Discover feed — only active in dev builds.
export const DISCOVER_DEBUG_DIDS: Record<string, true> = __DEV__
  ? {
      'did:plc:oisofpd7lj26yvgiivf3lxsi': true, // hailey.at
      'did:plc:p2cp5gopk7mgjegy6wadk3ep': true, // samuel.bsky.team
      'did:plc:ragtjsm2j2vknwkz3zp4oxrd': true, // pfrazee.com
      'did:plc:vpkhqolt662uhesyj6nxm7ys': true, // why.bsky.team
      'did:plc:3jpt2mvvsumj2r7eqk4gzzjz': true, // esb.lol
      'did:plc:vjug55kidv6sye7ykr5faxxn': true, // emilyliu.me
      'did:plc:tgqseeot47ymot4zro244fj3': true, // iwsmith.bsky.social
      'did:plc:2dzyut5lxna5ljiaasgeuffz': true, // darrin.bsky.team
    }
  : {}

const BASE_FEEDBACK_FORM_URL = `${HELP_DESK_URL}/requests/new`
export function FEEDBACK_FORM_URL({
  email,
  handle,
}: {
  email?: string
  handle?: string
}): string {
  let str = BASE_FEEDBACK_FORM_URL
  if (email) {
    str += `?tf_anonymous_requester_email=${encodeURIComponent(email)}`
    if (handle) {
      str += `&tf_17205412673421=${encodeURIComponent(handle)}`
    }
  }
  return str
}

export const MAX_DISPLAY_NAME = 64
export const MAX_DESCRIPTION = 256

export const MAX_PRONOUNS = 20

export const MAX_GRAPHEME_LENGTH = 300
export const MAX_GROUP_NAME_GRAPHEME_LENGTH = 50
export const MAX_DM_GRAPHEME_LENGTH = 1000

// Recommended is 100 per: https://www.w3.org/WAI/GL/WCAG20/tests/test3.html
// but increasing limit per user feedback
export const MAX_ALT_TEXT = 2000

export const MAX_REPORT_REASON_GRAPHEME_LENGTH = 2000

/** Moderation inbox badges display 99+ at or above this unread count. */
export const UNREAD_NOTIFICATION_CAP = 100

export function IS_TEST_USER(handle?: string) {
  return handle && handle?.endsWith('.test')
}

export function IS_PROD_SERVICE(url?: string) {
  return url && url !== STAGING_SERVICE && !url.startsWith(LOCAL_DEV_SERVICE)
}

export const PROD_DEFAULT_FEED = (rkey: string) =>
  `at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/${rkey}`

export const STAGING_DEFAULT_FEED = (rkey: string) =>
  `at://did:plc:yofh3kx63drvfljkibw5zuxo/app.bsky.feed.generator/${rkey}`

export const PROD_FEEDS = [
  `feedgen|${PROD_DEFAULT_FEED('whats-hot')}`,
  `feedgen|${PROD_DEFAULT_FEED('thevids')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-activity')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-articles')}`,
  `feedgen|${PROD_DEFAULT_FEED('atmosphere-galleries')}`,
]

export const STAGING_FEEDS = [
  `feedgen|${STAGING_DEFAULT_FEED('whats-hot')}`,
  `feedgen|${STAGING_DEFAULT_FEED('thevids')}`,
]

export const POST_IMG_MAX = {
  width: 2000,
  height: 2000,
  size: 1000000,
}

export const IMAGE_SIZE_CONFIG_POSTS = {
  maxDimension: 4000,
  maxSize: 2000000,
}

export const IMAGE_SIZE_CONFIG_2K_1MB = {
  maxDimension: 2000,
  maxSize: 1000000,
}

export const STAGING_LINK_META_PROXY =
  'https://cardyb.staging.bsky.dev/v1/extract?url='

export const PROD_LINK_META_PROXY = 'https://cardyb.bsky.app/v1/extract?url='

export function LINK_META_PROXY(_serviceUrl: string) {
  if (IS_DEV) {
    return STAGING_LINK_META_PROXY
  }

  return PROD_LINK_META_PROXY
}

/** Favicon extraction follows the existing link metadata service. */
export function LINK_FAVICON_PROXY() {
  return LINK_META_PROXY('').replace('/v1/extract?url=', '/v1/favicon?url=')
}

export const STATUS_PAGE_URL = 'https://status.bsky.app/'

// Hitslop constants
export const createHitslop = (size: number): Insets => ({
  top: size,
  left: size,
  bottom: size,
  right: size,
})
export const HITSLOP_10 = createHitslop(10)
export const HITSLOP_20 = createHitslop(20)
export const HITSLOP_30 = createHitslop(30)
export const LANG_DROPDOWN_HITSLOP = {top: 10, bottom: 10, left: 4, right: 4}
export const BACK_HITSLOP = HITSLOP_30
export const MAX_POST_LINES = 25

export const BSKY_APP_ACCOUNT_DID = 'did:plc:z72i7hdynmk6r22z27h6tvur'

export const BSKY_FEED_OWNER_DIDS = [
  BSKY_APP_ACCOUNT_DID,
  'did:plc:vpkhqolt662uhesyj6nxm7ys',
  'did:plc:q6gjnaw2blty4crticxkmujt',
]

export const TRENDING_DID = 'did:plc:qrz3lhbyuxbeilrc6nekdqme'
export const TRENDING_HANDLE = 'trending.bsky.app'

export const DISCOVER_FEED_URI =
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot'
export const VIDEO_FEED_URI =
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/thevids'
export const STAGING_VIDEO_FEED_URI =
  'at://did:plc:yofh3kx63drvfljkibw5zuxo/app.bsky.feed.generator/thevids'
export const VIDEO_FEED_URIS = [VIDEO_FEED_URI, STAGING_VIDEO_FEED_URI]
export const TIMELINE_SAVED_FEED = {
  type: 'timeline',
  value: 'following',
  pinned: true,
}
export const DEFAULT_DISCOVER_FEED_URI = IS_LOCAL_DEV_MODE
  ? null
  : DISCOVER_FEED_URI
export const DEFAULT_DISCOVER_FEED_DESCRIPTOR = DEFAULT_DISCOVER_FEED_URI
  ? `feedgen|${DEFAULT_DISCOVER_FEED_URI}`
  : 'following'
export const DEFAULT_VIDEO_FEED_URI = IS_LOCAL_DEV_MODE ? null : VIDEO_FEED_URI
export const DEFAULT_VIDEO_FEED_DESCRIPTOR = DEFAULT_VIDEO_FEED_URI
  ? `feedgen|${DEFAULT_VIDEO_FEED_URI}`
  : null
export const DEFAULT_VIDEO_FEED_URIS = DEFAULT_VIDEO_FEED_URI
  ? [DEFAULT_VIDEO_FEED_URI, STAGING_VIDEO_FEED_URI]
  : []
export const DISCOVER_SAVED_FEED = {
  type: 'feed',
  value: DISCOVER_FEED_URI,
  pinned: true,
}
export const DEFAULT_DISCOVER_SAVED_FEED = DEFAULT_DISCOVER_FEED_URI
  ? {
      type: 'feed',
      value: DEFAULT_DISCOVER_FEED_URI,
      pinned: true,
    }
  : null
export const VIDEO_SAVED_FEED = {
  type: 'feed',
  value: VIDEO_FEED_URI,
  pinned: true,
}
export const DEFAULT_VIDEO_SAVED_FEED = DEFAULT_VIDEO_FEED_URI
  ? {
      type: 'feed',
      value: DEFAULT_VIDEO_FEED_URI,
      pinned: true,
    }
  : null

export const RECOMMENDED_SAVED_FEEDS: Pick<
  app.bsky.actor.defs.SavedFeed,
  'type' | 'value' | 'pinned'
>[] = [TIMELINE_SAVED_FEED]

export const DEFAULT_ONBOARDING_SAVED_FEEDS: Pick<
  app.bsky.actor.defs.SavedFeed,
  'type' | 'value' | 'pinned'
>[] = [TIMELINE_SAVED_FEED]

export function isDefaultDiscoverFeedUri(uri?: string | null) {
  return Boolean(DEFAULT_DISCOVER_FEED_URI && uri === DEFAULT_DISCOVER_FEED_URI)
}

export function isDiscoverFeedUri(uri?: string | null) {
  return Boolean(
    uri &&
    (uri === DISCOVER_FEED_URI ||
      (DEFAULT_DISCOVER_FEED_URI !== null &&
        uri === DEFAULT_DISCOVER_FEED_URI)),
  )
}

export function isDefaultVideoFeedUri(uri?: string | null) {
  return Boolean(uri && DEFAULT_VIDEO_FEED_URIS.includes(uri))
}

export const KNOWN_SHUTDOWN_FEEDS = [
  'at://did:plc:wqowuobffl66jv3kpsvo7ak4/app.bsky.feed.generator/the-algorithm', // for you by skygaze
]

export const GIF_SERVICE = 'https://gifs.bsky.app'

export const GIF_KLIPY_SEARCH = (params: string) =>
  `${GIF_SERVICE}/klipy/v2/search?${params}`
export const GIF_KLIPY_FEATURED = (params: string) =>
  `${GIF_SERVICE}/klipy/v2/featured?${params}`

export const MAX_LABELERS = 20

export const VIDEO_SERVICE = 'https://video.bsky.app'
export const VIDEO_SERVICE_DID = 'did:web:video.bsky.app'

export const VIDEO_MAX_DURATION_MS = 10 * 60 * 1000 // 10 minutes in milliseconds
/**
 * Maximum size of a video in megabytes, _not_ mebibytes. Backend uses
 * ISO megabytes.
 */
export const VIDEO_MAX_SIZE_REDUCED = 1000 * 1000 * 100 // 100mb
export const VIDEO_MAX_SIZE = 3000 * 1000 * 100 // 300mb

export const SUPPORTED_MIME_TYPES = [
  'video/mp4',
  'video/mpeg',
  'video/webm',
  'video/quicktime',
  'image/gif',
] as const

export type SupportedMimeTypes = (typeof SUPPORTED_MIME_TYPES)[number]

export const EMOJI_REACTION_LIMIT = 5

export const urls = {
  website: {
    blog: {
      findFriendsAnnouncement:
        'https://bsky.social/about/blog/12-16-2025-find-friends',
      initialVerificationAnnouncement: `https://bsky.social/about/blog/04-21-2025-verification`,
      searchTipsAndTricks: 'https://bsky.social/about/blog/05-31-2024-search',
    },
    support: {
      findFriendsPrivacyPolicy:
        'https://bsky.social/about/support/find-friends-privacy-policy',
    },
  },
}

export const PUBLIC_APPVIEW = 'https://api.bsky.app'
export const PUBLIC_APPVIEW_DID = 'did:web:api.bsky.app'
export const PUBLIC_STAGING_APPVIEW_DID = 'did:web:api.staging.bsky.dev'

// Stable local dev chat DID published by watx/packages/dev-env/src/service-profile-chat.ts
// for the default handle `chat.test` on the default chat port `2590`.
export const DEV_ENV_CHAT_DID = 'did:plc:ztgydimgwegx72nfqbfgurrb'

// temp hack for e2e - esb
export const BLUESKY_PROXY_HEADER = {
  value: `${BLUESKY_PROXY_DID || ''}#bsky_appview`,
  get() {
    if (DEFAULT_SERVICE === LOCAL_DEV_SERVICE) {
      return null
    }
    return (BLUESKY_PROXY_DID ? this.value : undefined) as unknown as Service
  },
  set(value: string) {
    this.value = value
  },
}

/**
 * The chat service's proxy target, in the `did#service_id` form a lex client's
 * `service` option takes. A client constructed with it emits `atproto-proxy:
 * <this value>` on every request, which is what routes `chat.bsky.*` calls to
 * the chat service.
 *
 * The DID comes from the env-configurable `CHAT_PROXY_DID` (via
 * `EXPO_PUBLIC_CHAT_PROXY_DID`) rather than a hard-coded constant, so the
 * target can be retargeted per environment.
 */
export const CHAT_PROXY_SERVICE: Service = `${CHAT_PROXY_DID}#bsky_chat`

const LOCAL_DEV_APPVIEW_PROXY_DID =
  process.env.EXPO_PUBLIC_LOCAL_BSKY_PROXY_DID || DEV_ENV_APPVIEW_DID
export const LOCAL_DEV_CHAT_PROXY_DID =
  process.env.EXPO_PUBLIC_LOCAL_CHAT_PROXY_DID || DEV_ENV_CHAT_DID
const LOCAL_DEV_SERVICE_HOSTNAME = parseServiceHostname(
  LOCAL_DEV_SERVICE_OVERRIDE || LOCAL_DEV_SERVICE,
)

function parseServiceHostname(serviceUrl?: string): string | null {
  if (!serviceUrl) return null
  try {
    const normalizedUrl = serviceUrl.includes('://')
      ? serviceUrl
      : `http://${serviceUrl}`
    return new URL(normalizedUrl).hostname
  } catch {
    return null
  }
}

function isDirectLocalHostname(hostname: string): boolean {
  const octets = hostname.split('.')
  const isIpv4 =
    octets.length === 4 &&
    octets.every(
      part => /^\d+$/.test(part) && Number(part) >= 0 && Number(part) <= 255,
    )
  const firstOctet = isIpv4 ? Number(octets[0]) : -1
  const secondOctet = isIpv4 ? Number(octets[1]) : -1
  const isPrivateIpv4 =
    isIpv4 &&
    (firstOctet === 10 ||
      (firstOctet === 192 && secondOctet === 168) ||
      (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31))

  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === LOCAL_DEV_IP ||
    isPrivateIpv4
  )
}

export function isLikelyLocalServiceUrl(serviceUrl?: string): boolean {
  const hostname = parseServiceHostname(serviceUrl)
  if (!hostname) return false

  return (
    isDirectLocalHostname(hostname) || hostname === LOCAL_DEV_SERVICE_HOSTNAME
  )
}

export function normalizeLocalServiceUrl(serviceUrl: string): string {
  if (!isLikelyLocalServiceUrl(serviceUrl)) return serviceUrl
  try {
    const normalizedUrl = serviceUrl.includes('://')
      ? serviceUrl
      : `http://${serviceUrl}`
    const url = new URL(normalizedUrl)
    if (isDirectLocalHostname(url.hostname)) {
      return LOCAL_DEV_SERVICE.replace(/\/+$/, '')
    }
    return url.toString().replace(/\/+$/, '')
  } catch {
    return serviceUrl
  }
}

export function getBskyProxyHeaderForServiceUrl(
  serviceUrl?: string,
): Service | null {
  if (isLikelyLocalServiceUrl(serviceUrl)) {
    return `${LOCAL_DEV_APPVIEW_PROXY_DID}#bsky_appview` as Service
  }
  return BLUESKY_PROXY_HEADER.get()
}

export function getDmServiceHeadersForServiceUrl(serviceUrl?: string) {
  const proxyDid = isLikelyLocalServiceUrl(serviceUrl)
    ? LOCAL_DEV_CHAT_PROXY_DID
    : CHAT_PROXY_DID

  return {
    'atproto-proxy': `${proxyDid}#bsky_chat`,
  }
}

export const DM_SERVICE_HEADERS = getDmServiceHeadersForServiceUrl()

/**
 * The appview's proxy target for an account on `serviceUrl`, in the
 * `did#service_id` form a lex client's `service` option takes.
 *
 * A local dev PDS can only mint service auth for its own AppView, so proxying
 * `app.bsky.*` to the production DID there fails every call with a 401 and the
 * app reads that as an expired session. Point local accounts at the dev-env
 * AppView instead (override with `EXPO_PUBLIC_LOCAL_BSKY_PROXY_DID`, whose DID
 * is minted per dev-env data directory).
 */
export function getAppviewServiceForServiceUrl(serviceUrl?: string): Service {
  const proxyDid = isLikelyLocalServiceUrl(serviceUrl)
    ? LOCAL_DEV_APPVIEW_PROXY_DID
    : BLUESKY_PROXY_DID
  return `${proxyDid}#bsky_appview` as Service
}

/**
 * The chat service's proxy target for an account on `serviceUrl`, in the
 * `did#service_id` form a lex client's `service` option takes.
 *
 * The production chat service cannot resolve a DID minted on a local PLC, and
 * answers `could not resolve iss did`, which the chat event bus reads as a lost
 * session and logs the account out. Local accounts proxy to the dev-env chat
 * service instead.
 */
export function getChatServiceForServiceUrl(serviceUrl?: string): Service {
  const proxyDid = isLikelyLocalServiceUrl(serviceUrl)
    ? LOCAL_DEV_CHAT_PROXY_DID
    : CHAT_PROXY_DID
  return `${proxyDid}#bsky_chat` as Service
}

export const BLUESKY_MOD_SERVICE_HEADERS = {
  'atproto-proxy': api.moderation.service,
}

/**
 * Moderation service, in the `did#service_id` form a lex client's per-call
 * `service` option takes. Passing it emits `atproto-proxy: <this value>` on that
 * one request. The DID defaults to Bluesky's labeler but can be overridden for
 * local Ozone development.
 *
 * Reports and appeals aimed at a DIFFERENT labeler build their own value from
 * that labeler's creator did instead, so this is a per-call option rather than a
 * client-level one like {@link CHAT_PROXY_SERVICE}.
 */
export const MOD_PROXY_SERVICE: Service = `${MOD_PROXY_DID || api.moderation.did}#atproto_labeler`

/**
 * The notification service's proxy target, in the `did#service_id` form a lex
 * client's per-call `service` option takes. Passing it emits `atproto-proxy:
 * <this value>` on that one request, which is what routes push registration to
 * the notification service (replaces the old
 * `BLUESKY_NOTIF_SERVICE_HEADERS`).
 */
export const NOTIF_SERVICE: Service = `${BLUESKY_PROXY_DID}#bsky_notif`

export const webLinks = {
  tos: `https://para.social/tos`,
  privacy: `https://para.social/privacy`,
  community: `https://para.social/community-guidelines`,
  communityDeprecated: `https://para.social/community-guidelines-deprecated`,
}

export const MOCK_COMMUNITY_LIST_URI =
  'at://did:plc:mock/app.bsky.graph.list/community'
export const MOCK_PARTY_LIST_URI = 'at://did:plc:mock/app.bsky.graph.list/party'
