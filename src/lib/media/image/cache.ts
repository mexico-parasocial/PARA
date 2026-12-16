import {Directory, File, Paths} from 'expo-file-system'
import {nanoid} from 'nanoid/non-secure'

import {IS_NATIVE} from '#/env'

let imageCacheDirectory: Directory

export function getImageCacheDirectory(): Directory | null {
  if (IS_NATIVE) {
    return (imageCacheDirectory ??= new Directory(Paths.cache, 'bsky-composer'))
  }

  return null
}

export async function moveIfNecessary(from: string) {
  const cacheDir = getImageCacheDirectory()
  if (!cacheDir || from.startsWith(cacheDir.uri)) {
    return from
  }

  const source = new File(from.startsWith('/') ? `file://${from}` : from)
  const destination = new File(cacheDir, nanoid(36))
  cacheDir.create({idempotent: true, intermediates: true})
  await source.move(destination)
  return destination.uri
}
