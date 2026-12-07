import {Platform} from 'react-native'
import {getCalendars} from 'expo-localization'
import {AtUri} from '@atproto/syntax'

import {BSKY_FEED_OWNER_DIDS} from '#/lib/constants'
import {type UsePreferencesQueryResponse} from '#/state/queries/preferences'
import {device} from '#/storage'
import {IS_WEB} from '#/env'

let debugTopics = ''
if (IS_WEB && typeof window !== 'undefined') {
  const params = new URLSearchParams(window.location.search)
  debugTopics = params.get('debug_topics') ?? ''
}

export function createBskyTopicsHeader(userInterests?: string) {
  return {
    'X-Bsky-Topics': debugTopics || userInterests || '',
  }
}

export function aggregateUserInterests(
  preferences?: UsePreferencesQueryResponse,
) {
  return preferences?.interests?.tags?.join(',') || ''
}

export function isPARAOwnedFeed(feedUri: string) {
  const uri = new AtUri(feedUri)
  return BSKY_FEED_OWNER_DIDS.includes(uri.host)
}

export function createBskyOwnedFeedHeaders(userInterests?: string) {
  const timeZone = getCalendars()[0]?.timeZone
  return {
    ...createBskyTopicsHeader(userInterests),
    ...(timeZone && {'x-atproto-bsky-timezone': timeZone}),
  }
}

/** Feed requests carry service geolocation only for allowlisted feed owners. */
export function createBskyFeedHeaders(feedUri: string): Record<string, string> {
  if (!isPARAOwnedFeed(feedUri)) return {}

  const location = device.get(['geolocationServiceResponse'])
  const headers: Record<string, string> = {
    'x-atproto-bsky-platform': Platform.OS,
  }
  if (location?.countryCode) {
    headers['x-atproto-bsky-geo-country'] = location.countryCode
  }
  if (location?.regionCode) {
    headers['x-atproto-bsky-geo-region'] = location.regionCode
  }
  if (location?.city) {
    headers['x-atproto-bsky-geo-city'] = encodeURIComponent(location.city)
  }
  if (location?.ip) {
    headers['x-atproto-bsky-geo-ip'] = location.ip
  }
  return headers
}
