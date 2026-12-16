import {setupI18n} from '@lingui/core'
import {I18nProvider} from '@lingui/react'
import {
  fireEventAsync,
  renderAsync,
  screen,
  waitFor,
} from '@testing-library/react-native'

import {MissingPersonalSpace} from '#/state/queries/personal-space'
import {SpaceBackups as NativeBackups} from '../components/SpaceBackups'
import {SpaceBackups as WebBackups} from '../components/SpaceBackups.web'

const mockApi = {
  listBackups: jest.fn(),
  provision: jest.fn(),
  backup: jest.fn(),
  restore: jest.fn(),
}
const mockClose = jest.fn()
const mockTree = {
  id: 'ideas',
  name: 'Ideas',
  items: [],
  updatedAt: '2026-12-12T00:00:00Z',
}
const mockDelete = jest.fn()
const mockShare = jest.fn()
jest.mock('expo-sharing', () => ({
  isAvailableAsync: () => Promise.resolve(true),
  shareAsync: () => mockShare(),
}))
jest.mock('expo-file-system', () => ({
  Paths: {cache: 'file://tmp'},
  File: class {
    exists = true
    uri = 'file://tmp/tree'
    create() {}
    write() {}
    delete() {
      mockDelete()
    }
  },
}))
jest.mock('react-native-uuid', () => ({v4: () => 'file'}))
jest.mock('../spaceAuth.native', () => ({
  prepareNativeConsent: () =>
    Promise.resolve({
      authorize: () => Promise.resolve(mockApi),
      close: mockClose,
    }),
}))
jest.mock('../spaceAuth.web', () => ({
  localSpaceOrigin: () => true,
  prepareSpaceConsent: () =>
    Promise.resolve({
      authorize: () => Promise.resolve(mockApi),
      close: mockClose,
    }),
}))
jest.mock('#/state/session', () => ({
  useAgent: () => ({}),
  useSession: () => ({
    currentAccount: {did: 'did:plc:alice', service: 'http://localhost:2583'},
  }),
}))
jest.mock('#/state/session/util', () => ({
  readLastActiveAccount: () => ({did: 'did:plc:alice'}),
}))
jest.mock('#/state/queries/collections', () => ({
  fetchAllCollections: () => Promise.resolve([mockTree]),
  isOptimisticCollectionId: () => false,
}))
jest.mock('#/alf', () => ({atoms: {}, useTheme: () => ({atoms: {}})}))
jest.mock('#/components/Dialog', () => {
  const {View} = require('react-native')
  return {
    Outer: View,
    Inner: View,
    Handle: () => null,
    useDialogControl: () => ({open: jest.fn()}),
  }
})
jest.mock('#/components/Button', () => {
  const {Pressable, Text} = require('react-native')
  return {Button: Pressable, ButtonText: Text}
})
jest.mock('#/view/com/util/text/Text', () => ({
  Text: jest.requireActual<typeof import('react-native')>('react-native').Text,
}))

it.each([
  ['native', NativeBackups],
  ['web', WebBackups],
] as const)(
  '%s requires explicit creation, saves once, previews and disconnects',
  async (platform, SpaceBackups) => {
    jest.clearAllMocks()
    mockApi.listBackups
      .mockRejectedValueOnce(new MissingPersonalSpace())
      .mockResolvedValue({records: []})
    mockApi.backup.mockResolvedValue({cid: 'cid'})
    mockApi.restore.mockResolvedValue(mockTree)
    const i18n = setupI18n({locale: 'en', messages: {en: {}}})
    const view = await renderAsync(
      <I18nProvider i18n={i18n}>
        <SpaceBackups />
      </I18nProvider>,
    )
    await fireEventAsync.press(await screen.findByText('Private backups'))
    await fireEventAsync.press(
      await screen.findByText('Authorize with my server'),
    )
    const create = await screen.findByText('Create my private Space')
    expect(mockApi.provision).not.toHaveBeenCalled()
    await fireEventAsync.press(create)
    await fireEventAsync.press(await screen.findByText('Back up Ideas'))
    expect(mockApi.backup).toHaveBeenCalledWith(mockTree)
    await fireEventAsync.press(await screen.findByText('Preview Ideas'))
    expect(await screen.findByText('Download private copy')).toBeTruthy()
    expect(screen.queryByText('Back up Ideas')).toBeNull()
    if (platform === 'native') {
      await fireEventAsync.press(screen.getByText('Download private copy'))
      expect(mockShare).toHaveBeenCalledTimes(1)
      expect(mockDelete).toHaveBeenCalledTimes(1)
    }
    await fireEventAsync(screen.getByTestId('privateTreeBackups'), 'onClose')
    expect(screen.queryByText('Download private copy')).toBeNull()
    await view.unmountAsync()
    await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
  },
)
