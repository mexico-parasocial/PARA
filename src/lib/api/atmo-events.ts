import {
  type AtUriString,
  isValidDid,
  isValidHandle,
  isValidRecordKey,
} from '@atproto/syntax'
import {RichText} from '@bsky/sdk/richtext'

export const ATMO_EVENT_COLLECTION = 'community.lexicon.calendar.event'
export const ATMO_RSVP_COLLECTION = 'community.lexicon.calendar.rsvp'
export const ATMO_RSVP_STATUSES = ['going', 'interested', 'notgoing'] as const
export type AtmoRsvpStatus = (typeof ATMO_RSVP_STATUSES)[number]

export function parseAtmoEventUrl(value: string) {
  try {
    const url = new URL(value)
    if (url.origin !== 'https://atmo.rsvp' || url.username || url.password) {
      return
    }
    const match = /^\/p\/([^/]+)\/e\/([^/]+)\/?$/.exec(url.pathname)
    if (!match) return
    const actor = decodeURIComponent(match[1])
    const rkey = decodeURIComponent(match[2])
    if (!isValidRecordKey(rkey)) return
    if (isValidDid(actor)) return {actor, rkey}
    if (isValidHandle(actor)) return {actor: actor.toLowerCase(), rkey}
  } catch {
    // Invalid URL or percent encoding. Leave it as an ordinary link.
  }
}

export function findAtmoEventUrl(text: string) {
  if (!text.toLowerCase().includes('atmo.rsvp')) return
  const richText = new RichText({text})
  richText.detectFacetsWithoutResolution()
  for (const facet of richText.facets ?? []) {
    for (const feature of facet.features) {
      if (
        feature.$type === 'app.bsky.richtext.facet#link' &&
        'uri' in feature &&
        typeof feature.uri === 'string' &&
        parseAtmoEventUrl(feature.uri)
      ) {
        return feature.uri
      }
    }
  }
}

function asObject(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
}

function asText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export async function getAtmoEvent(uri: AtUriString, signal: AbortSignal) {
  const params = new URLSearchParams({uri})
  const response = await fetch(
    `https://atmo.rsvp/xrpc/rsvp.atmo.event.getRecord?${params}`,
    {credentials: 'omit', signal},
  )
  if (!response.ok)
    throw new Error(`Atmo event lookup failed (${response.status})`)

  const body = asObject(await response.json())
  const record = asObject(body?.value ?? body?.record)
  const name = asText(record?.name)
  const cid = asText(body?.cid)
  if (!record || !name || !cid || body?.uri !== uri || body.space) {
    throw new Error('Invalid public calendar event')
  }

  const startsAt = Date.parse(asText(record.startsAt) ?? '')
  const endsAt = Date.parse(asText(record.endsAt) ?? '')
  const goingCount = body.rsvpsGoingCount
  const location = Array.isArray(record.locations)
    ? record.locations
        .map(asObject)
        .map(item => asText(item?.name) ?? asText(item?.locality))
        .find(Boolean)
    : undefined

  return {
    uri,
    cid,
    name,
    startsAt: Number.isFinite(startsAt) ? startsAt : undefined,
    endsAt: Number.isFinite(endsAt) ? endsAt : undefined,
    status: asText(record.status),
    mode: asText(record.mode),
    location,
    goingCount:
      typeof goingCount === 'number' &&
      Number.isSafeInteger(goingCount) &&
      goingCount >= 0
        ? goingCount
        : undefined,
  }
}
