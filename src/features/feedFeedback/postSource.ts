import {useLayoutEffect, useState} from 'react'
import {AtUri, isAtUriString} from '@atproto/syntax'

import {type FeedSourceInfo} from '#/state/queries/feed'
import {type app} from '#/lexicons'

export type PostSource = {
  post: app.bsky.feed.defs.FeedViewPost
  feedSourceInfo?: FeedSourceInfo
}

const POST_SOURCE_TTL_MS = 10_000

type Entry = {
  source: PostSource
  keys: string[]
  expiresAt: number
}
const pending = new Map<string, Entry>()

function normalizeSourceKey(uri: string) {
  const parsed = new AtUri(uri)
  const host = parsed.host.startsWith('did:')
    ? parsed.host
    : parsed.host.toLowerCase()
  return `at://${host}${parsed.pathname}`
}

function removeEntry(entry: Entry) {
  for (const key of entry.keys) {
    if (pending.get(key) === entry) pending.delete(key)
  }
}

/** Save both AT URI forms until a thread screen claims the source. */
export function stashPostSource(source: PostSource) {
  const now = Date.now()
  for (const entry of pending.values()) {
    if (entry.expiresAt <= now) removeEntry(entry)
  }
  const {uri, author} = source.post.post
  const parsed = new AtUri(uri)
  const keys = [
    normalizeSourceKey(uri),
    `at://${author.handle.toLowerCase()}${parsed.pathname}`,
  ]
  for (const key of keys) {
    const previous = pending.get(key)
    if (previous) removeEntry(previous)
  }
  const entry = {source, keys, expiresAt: now + POST_SOURCE_TTL_MS}
  for (const key of keys) pending.set(key, entry)
}

export function usePostSource(uri: string) {
  const [claimed, setClaimed] = useState<{uri: string; source: PostSource}>()

  useLayoutEffect(() => {
    if (!isAtUriString(uri, {strict: false})) return
    const entry = pending.get(normalizeSourceKey(uri))
    if (!entry) return
    removeEntry(entry)
    if (entry.expiresAt > Date.now()) {
      setClaimed({uri, source: entry.source})
    }
  }, [uri])

  return claimed?.uri === uri ? claimed.source : undefined
}
