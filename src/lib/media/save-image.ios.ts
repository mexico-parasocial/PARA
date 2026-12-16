import {useLingui} from '@lingui/react/macro'

import {requestPermissionsAsync} from '#/lib/media/media-library'
import * as Toast from '#/components/Toast'
import {saveImageToMediaLibrary} from './manip'

/** Request add-only access on iOS when the user saves an image. */
export function useSaveImageToMediaLibrary() {
  const {t: l} = useLingui()

  return async (uri: string) => {
    try {
      const permission = await requestPermissionsAsync(true)
      if (!permission.granted) {
        const message = permission.canAskAgain
          ? l`Images cannot be saved unless permission is granted to access your photo library.`
          : l`Permission to access your photo library was denied. Please enable it in your system settings.`
        Toast.show(message, {type: 'error'})
        return
      }
      await saveImageToMediaLibrary({uri})
      Toast.show(l`Image saved`)
    } catch (error) {
      Toast.show(l`Failed to save image: ${String(error)}`, {type: 'error'})
    }
  }
}
