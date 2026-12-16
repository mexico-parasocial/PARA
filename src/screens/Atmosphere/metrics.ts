import {createContext} from 'react'
import {
  type AtUriString,
  isDidIdentifier,
  parseAtUriString,
} from '@atproto/syntax'

import {type AnalyticsContextType} from '#/analytics'

export const AtmosphereMetricsContext = createContext<
  AnalyticsContextType['metric'] | undefined
>(undefined)

export function getAtmosphereContentIdentity(
  collection: string,
  refs?: readonly {uri: string}[],
) {
  const matches = new Map<AtUriString, ReturnType<typeof parseAtUriString>>()
  for (const {uri} of refs ?? []) {
    const parsed = parseAtUriString(uri)
    if (!parsed.success) continue
    const {collection: nsid, rkey, query, hash} = parsed.value
    if (nsid === collection && rkey && !query && !hash) {
      matches.set(uri as AtUriString, parsed)
    }
  }
  if (matches.size !== 1) return

  const match = matches.entries().next().value
  if (!match) return
  const [uri, parsed] = match
  if (!parsed.success || !isDidIdentifier(parsed.value.authority)) return
  return {uri, collection, authorDid: parsed.value.authority}
}
