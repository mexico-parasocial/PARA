import {type CivicTreeCollection} from '#/state/queries/collections'
import {useSession} from '#/state/session'
import {localSpaceOrigin, prepareSpaceConsent} from '../spaceAuth.web'
import {BackupDialog} from './BackupDialog'

function download(preview: CivicTreeCollection) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(preview, null, 2)], {
      type: 'application/json',
    }),
  )
  link.download = 'civic-tree-' + preview.id + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function SpaceBackups() {
  const {currentAccount} = useSession()
  if (
    !currentAccount ||
    !localSpaceOrigin() ||
    !/^http:\/\/(localhost|127\.0\.0\.1):2583\/?$/.test(
      currentAccount.pdsUrl || currentAccount.service,
    )
  )
    return null
  return (
    <BackupDialog
      did={currentAccount.did}
      prepare={prepareSpaceConsent}
      download={download}
    />
  )
}
