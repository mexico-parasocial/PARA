import {Asset} from 'expo-asset'
import {Directory, File, Paths} from 'expo-file-system'
import {type ImagePickerResult} from 'expo-image-picker'
import ExpoImageCropTool, {
  type OpenCropperOptions,
} from '@bsky.app/expo-image-crop-tool'

import {IMAGE_SIZE_CONFIG_2K_1MB} from '#/lib/constants'
import {IS_ANDROID} from '#/env'
import {compressIfNeeded} from './manip'
import {getUriSize} from './uriSize'
import {type PickerImage} from './picker.shared'

async function getFile() {
  if (IS_ANDROID) {
    return await getAndroidFile()
  }

  const path = Paths.document.uri
    .split('/')
    .slice(0, -6)
    .concat(['Media', 'DCIM', '100APPLE'])
    .join('/')
  const file = new Directory(path)
    .list()
    .find(entry => entry instanceof File && /\.jpg$/i.test(entry.name))
  if (!(file instanceof File)) {
    throw new Error('No sample photos in the iOS simulator library')
  }

  return await compressIfNeeded(
    {
      path: file.uri,
      mime: 'image/jpeg',
      size: file.size,
      width: 4288,
      height: 2848,
    },
    IMAGE_SIZE_CONFIG_2K_1MB,
  )
}

/*
 * The Android emulator can't reach the iOS simulator's sample photo library,
 * so we load a jpg bundled with the app instead. It is bundled via require()
 * (resolved by Metro), so it survives `pm clear`, which Maestro's clearState
 * runs at the start of every flow. An adb-seeded file in app-scoped external
 * storage does not survive: pm clear wipes that directory each flow, so the
 * seeded file is gone before the picker mock ever reads it.
 */
async function getAndroidFile() {
  const asset = Asset.fromModule(
    require('../../../assets/images/welcome-modal-bg.jpg'),
  )
  await asset.downloadAsync()

  const path = asset.localUri!
  /*
   * Dimensions of the bundled asset (assets/images/welcome-modal-bg.jpg). Only
   * used for downstream aspect-ratio display; the actual bytes are read from
   * disk by compressIfNeeded.
   */
  return await compressIfNeeded(
    {
      path,
      mime: 'image/jpeg',
      size: await getUriSize(path),
      width: 1432,
      height: 1025,
    },
    IMAGE_SIZE_CONFIG_2K_1MB,
  )
}

export async function openPicker(): Promise<PickerImage[]> {
  return [await getFile()]
}

export async function openUnifiedPicker(): Promise<ImagePickerResult> {
  const file = await getFile()

  return {
    assets: [
      {
        type: 'image',
        uri: file.path,
        mimeType: file.mime,
        ...file,
      },
    ],
    canceled: false,
  }
}

export async function openCamera(): Promise<PickerImage> {
  return await getFile()
}

export async function openCropper(opts: OpenCropperOptions) {
  const item = await ExpoImageCropTool.openCropperAsync({
    ...opts,
    format: 'jpeg',
  })

  return {
    path: item.path,
    mime: item.mimeType,
    size: item.size,
    width: item.width,
    height: item.height,
  }
}
