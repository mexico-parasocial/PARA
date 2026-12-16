import {Image as RNImage} from 'react-native'
import uuid from 'react-native-uuid'
import {Directory, EncodingType, File, Paths} from 'expo-file-system'
import {manipulateAsync, SaveFormat} from 'expo-image-manipulator'
import * as Sharing from 'expo-sharing'

import {POST_IMG_MAX} from '#/lib/constants'
import {isCancelledError} from '#/lib/strings/errors'
import {logger} from '#/logger'
import {IS_ANDROID, IS_IOS} from '#/env'
import {Album, Asset} from './media-library'
import {type PickerImage} from './picker.shared'
import {type Dimensions} from './types'
import {convertCdnPreset} from './util'

export async function compressIfNeeded(
  img: PickerImage,
  maxSize: number | {maxDimension: number; maxSize: number} = POST_IMG_MAX.size,
): Promise<PickerImage> {
  const resolvedMaxSize =
    typeof maxSize === 'number' ? maxSize : maxSize.maxSize
  if (img.size < resolvedMaxSize) {
    return img
  }
  const resizedImage = await doResize(normalizePath(img.path), {
    maxSize: resolvedMaxSize,
  })
  const finalImageMovedPath = await moveToPermanentPath(
    resizedImage.path,
    '.jpg',
  )
  const finalImg = {
    ...resizedImage,
    path: finalImageMovedPath,
  }
  return finalImg
}

export interface DownloadAndResizeOpts {
  uri: string
  /*
   * Upstream callers pass `maxDimension` while PARA callers pass explicit
   * `width`/`height`/`mode`. Both shapes are accepted; the resize
   * implementation derives the final dimensions from the source image
   * itself, so these fields only act as hints.
   */
  maxDimension?: number
  width?: number
  height?: number
  mode?: 'contain' | 'cover' | 'stretch'
  maxSize: number
  timeout: number
}

export async function downloadAndResize(opts: DownloadAndResizeOpts) {
  try {
    new URL(opts.uri)
  } catch (e: unknown) {
    console.error('Invalid URI', opts.uri, String(e))
    return
  }

  const path = await downloadImage(opts.uri, String(uuid.v4()), opts.timeout)

  try {
    return await doResize(path, {maxSize: opts.maxSize})
  } finally {
    safeDelete(path)
  }
}

export async function shareImageModal({uri}: {uri: string}) {
  if (!(await Sharing.isAvailableAsync())) {
    // TODO might need to give an error to the user in this case -prf
    return
  }

  const downloadedPath = await downloadImage(uri, String(uuid.v4()), 15e3)
  const {uri: jpegUri} = await manipulateAsync(downloadedPath, [], {
    format: SaveFormat.JPEG,
    compress: 1.0,
  })
  safeDelete(downloadedPath)
  const imagePath = await moveToPermanentPath(jpegUri, '.jpg')
  await Sharing.shareAsync(imagePath, {
    mimeType: 'image/jpeg',
    UTI: 'image/jpeg',
  })
}

const ALBUM_NAME = 'PARA'

/**
 * Saves an image to the user's device. Uses the CDN's `download` preset
 * which uses the JPEG version with the Content-Disposition header set to
 * `attachment; filename=<filename>`. On native this saves to the media library;
 * on web it triggers a browser download.
 */
export async function saveImageToMediaLibrary({uri}: {uri: string}) {
  const downloadUri = convertCdnPreset(uri, 'download')
  const downloadedPath = await downloadImage(
    downloadUri,
    String(uuid.v4()),
    20e3,
  )
  const imagePath = await moveToPermanentPath(downloadedPath, '.jpg')

  // save
  try {
    if (IS_ANDROID) {
      // android triggers an annoying permission prompt if you try and move an image
      // between albums. therefore, we need to either create the album with the image
      // as the starting image, or put it directly into the album
      try {
        const album = await Album.get(ALBUM_NAME)
        if (album) {
          await Asset.create(imagePath, album)
        } else {
          await Album.create(ALBUM_NAME, [imagePath])
        }
      } catch (error) {
        logger.info('Failed to save into the PARA album', {safeMessage: error})
        await Asset.create(imagePath)
      }
    } else {
      await Asset.create(imagePath)
    }
  } catch (err) {
    logger.error(err instanceof Error ? err : String(err), {
      message: 'Failed to save image to media library',
    })
    throw err
  } finally {
    safeDelete(imagePath)
  }
}

export function getImageDim(path: string): Promise<Dimensions> {
  return new Promise((resolve, reject) => {
    RNImage.getSize(
      path,
      (width, height) => {
        resolve({width, height})
      },
      reject,
    )
  })
}

// internal methods
// =

interface DoResizeOpts {
  maxSize: number
}

async function doResize(
  localUri: string,
  opts: DoResizeOpts,
): Promise<PickerImage> {
  // We need to get the dimensions of the image before we resize it. Previously, the library we used allowed us to enter
  // a "max size", and it would do the "best possible size" calculation for us.
  // Now instead, we have to supply the final dimensions to the manipulation function instead.
  // Performing an "empty" manipulation lets us get the dimensions of the original image. React Native's Image.getSize()
  // does not work for local files...
  const imageRes = await manipulateAsync(localUri, [], {})
  const newDimensions = getResizedDimensions({
    width: imageRes.width,
    height: imageRes.height,
  })

  let minQualityPercentage = 0
  let maxQualityPercentage = 101 // exclusive
  let newDataUri
  const intermediateUris = []

  while (maxQualityPercentage - minQualityPercentage > 1) {
    const qualityPercentage = Math.round(
      (maxQualityPercentage + minQualityPercentage) / 2,
    )
    const resizeRes = await manipulateAsync(
      localUri,
      [{resize: newDimensions}],
      {
        format: SaveFormat.JPEG,
        compress: qualityPercentage / 100,
      },
    )

    intermediateUris.push(resizeRes.uri)

    const fileInfo = new File(resizeRes.uri)
    if (!fileInfo.exists) {
      throw new Error(
        'The image manipulation library failed to create a new image.',
      )
    }

    if (fileInfo.size < opts.maxSize) {
      minQualityPercentage = qualityPercentage
      newDataUri = {
        path: normalizePath(resizeRes.uri),
        mime: 'image/jpeg',
        size: fileInfo.size,
        width: resizeRes.width,
        height: resizeRes.height,
      }
    } else {
      maxQualityPercentage = qualityPercentage
    }
  }

  for (const intermediateUri of intermediateUris) {
    if (newDataUri?.path !== normalizePath(intermediateUri)) {
      safeDelete(intermediateUri)
    }
  }

  if (newDataUri) {
    safeDelete(imageRes.uri)
    return newDataUri
  }

  throw new Error(
    `This image is too big! We couldn't compress it down to ${opts.maxSize} bytes`,
  )
}

async function moveToPermanentPath(path: string, ext: string): Promise<string> {
  const destination = new File(Paths.cache, `${uuid.v4()}${ext}`)
  await new File(normalizePath(path)).move(destination)
  return destination.uri
}

export function safeDelete(path: string) {
  const uri = normalizePath(path)
  try {
    const info = Paths.info(uri)
    if (info.isDirectory) {
      new Directory(uri).delete()
    } else if (info.exists) {
      new File(uri).delete()
    }
  } catch (err) {
    logger.warn('Failed to delete temporary media', {safeMessage: err})
  }
}

function normalizePath(path: string) {
  return path.startsWith('/') ? `file://${path}` : path
}

export async function saveBytesToDisk(
  filename: string,
  bytes: Uint8Array,
  type: string,
) {
  // ideally we'd use `bytes.toBase64()`, but that's only baseline newly available
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  const encoded = btoa(binary)
  return await saveToDevice(filename, encoded, type)
}

export async function saveToDevice(
  filename: string,
  encoded: string,
  type: string,
) {
  try {
    if (IS_IOS) {
      await withTempFile(filename, encoded, async tmpFileUrl => {
        await Sharing.shareAsync(tmpFileUrl, {UTI: type})
      })
      return true
    } else {
      const directory = await Directory.pickDirectoryAsync()
      const file = directory.createFile(filename, type)
      await file.write(encoded, {encoding: EncodingType.Base64})
      return true
    }
  } catch (e) {
    if (isCancelledError(e)) return false
    logger.error('Error occurred while saving file', {message: e})
    return false
  }
}

async function withTempFile<T>(
  filename: string,
  encoded: string,
  cb: (url: string) => T | Promise<T>,
): Promise<T> {
  const directory = new Directory(Paths.cache, String(uuid.v4()))
  directory.create({intermediates: true})
  try {
    const file = new File(directory, filename)
    await file.write(encoded, {encoding: EncodingType.Base64})
    return await cb(file.uri)
  } finally {
    safeDelete(directory.uri)
  }
}

export function getResizedDimensions(originalDims: {
  width: number
  height: number
}) {
  if (
    originalDims.width <= POST_IMG_MAX.width &&
    originalDims.height <= POST_IMG_MAX.height
  ) {
    return originalDims
  }

  const ratio = Math.min(
    POST_IMG_MAX.width / originalDims.width,
    POST_IMG_MAX.height / originalDims.height,
  )

  return {
    width: Math.round(originalDims.width * ratio),
    height: Math.round(originalDims.height * ratio),
  }
}

async function downloadImage(uri: string, destName: string, timeout: number) {
  const directory = new Directory(Paths.cache, `${destName}-download`)
  directory.create({intermediates: true})

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const file = await File.downloadFileAsync(uri, directory, {
      signal: controller.signal,
    })
    const extension = MIME_TO_EXT[file.type] ?? 'jpg'
    const destination = new File(Paths.cache, `${destName}.${extension}`)
    await file.move(destination)
    return destination.uri
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error('Failed to download image - timed out', {cause: err})
    }
    throw err
  } finally {
    clearTimeout(timer)
    safeDelete(directory.uri)
  }
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/png': 'png',
  'image/gif': 'gif',
}
