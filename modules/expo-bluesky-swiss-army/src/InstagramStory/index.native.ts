import {requireOptionalNativeModule} from 'expo-modules-core'

const native = requireOptionalNativeModule<{
  isAvailable(): Promise<boolean>
  share(appId: string, imageUri: string): Promise<void>
}>('ExpoBlueskyInstagramStory')

export async function isAvailable(): Promise<boolean> {
  return native?.isAvailable() ?? false
}

export async function share(appId: string, imageUri: string): Promise<void> {
  if (!native) throw new Error('Instagram Stories sharing is unavailable')
  await native.share(appId, imageUri)
}
