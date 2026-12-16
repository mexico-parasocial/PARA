import {PermissionStatus} from 'expo'
import {act, renderHook} from '@testing-library/react-native'

import {requestPermissionsAsync} from '#/lib/media/media-library'
import * as Toast from '#/components/Toast'
import {saveImageToMediaLibrary} from './manip'
import {useSaveImageToMediaLibrary} from './save-image.ios'

jest.mock('@lingui/react', () => ({
  useLingui: () => ({_: (value: {message?: string}) => value.message}),
}))
jest.mock('#/lib/media/media-library', () => ({
  requestPermissionsAsync: jest.fn(),
}))
jest.mock('#/components/Toast', () => ({show: jest.fn()}))
jest.mock('./manip', () => ({saveImageToMediaLibrary: jest.fn()}))

it('requests add-only access on demand and retries it on a later save', async () => {
  const uri = 'https://example.com/image.jpg'
  jest
    .mocked(requestPermissionsAsync)
    .mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
      status: PermissionStatus.DENIED,
      expires: 'never',
    })
    .mockResolvedValueOnce({
      granted: true,
      canAskAgain: true,
      status: PermissionStatus.GRANTED,
      expires: 'never',
    })
  const {result} = renderHook(useSaveImageToMediaLibrary)

  expect(requestPermissionsAsync).not.toHaveBeenCalled()
  await act(() => result.current(uri))
  expect(requestPermissionsAsync).toHaveBeenCalledWith(true)
  expect(saveImageToMediaLibrary).not.toHaveBeenCalled()
  expect(Toast.show).toHaveBeenCalledWith(expect.any(String), {type: 'error'})

  await act(() => result.current(uri))
  expect(requestPermissionsAsync).toHaveBeenCalledTimes(2)
  expect(saveImageToMediaLibrary).toHaveBeenCalledWith({uri})
})
