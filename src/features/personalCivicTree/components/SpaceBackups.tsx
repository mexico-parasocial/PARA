import {useCallback} from 'react'
import uuid from 'react-native-uuid'
import {File, Paths} from 'expo-file-system'
import * as Sharing from 'expo-sharing'

import {type CivicTreeCollection} from '#/state/queries/collections'
import {useSession} from '#/state/session'
import {prepareNativeConsent} from '../spaceAuth.native'
import {BackupDialog} from './BackupDialog'

async function download(tree: CivicTreeCollection) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error('File sharing unavailable')
  const file = new File(Paths.cache, 'civic-tree-' + uuid.v4() + '.json')
  try {
    file.create()
    await file.write(JSON.stringify(tree, null, 2))
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
    })
  } finally {
    if (file.exists) file.delete()
  }
}

export function SpaceBackups() {
  const {currentAccount} = useSession()
  const service = currentAccount?.pdsUrl || currentAccount?.service || ''
  const local =
    __DEV__ && /^http:\/\/(localhost|127\.0\.0\.1):2583\/?$/.test(service)
  const prepare = useCallback(
    (did: string, active: () => string | undefined) =>
      prepareNativeConsent(did, active, local),
    [local],
  )
  if (!currentAccount || (!local && !service.startsWith('https://')))
    return null
  return (
    <BackupDialog
      did={currentAccount.did}
      prepare={prepare}
      download={download}
    />
  )
}
