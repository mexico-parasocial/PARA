import {Directory, File, Paths} from 'expo-file-system'

import {logger} from '#/logger'
import {IS_IOS, IS_NATIVE} from '#/env'

// Older video-compressor versions leave UUID-named MP4s at the root of the
// iOS temporary directory or the Android cache directory.
const LEGACY_OUTPUT_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/i

export function purgeCompressedVideos() {
  if (!IS_NATIVE) return

  const root = IS_IOS ? new Directory(Paths.document, '..', 'tmp') : Paths.cache
  try {
    if (!root.exists) return
    for (const item of root.list()) {
      if (!(item instanceof File) || !LEGACY_OUTPUT_NAME.test(item.name)) {
        continue
      }
      try {
        item.delete()
      } catch (error) {
        logger.warn('Failed to delete cached video', {safeMessage: error})
      }
    }
  } catch (error) {
    logger.warn('Failed to list cached videos', {safeMessage: error})
  }
}
