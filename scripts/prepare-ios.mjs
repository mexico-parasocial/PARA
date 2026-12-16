import {constants} from 'node:fs'
import {copyFile, mkdir} from 'node:fs/promises'

const expoUpdates = new URL('.', import.meta.resolve('expo-updates/package.json'))
const source = new URL('vendor/bspatch/bspatch.c', expoUpdates)
const directory = new URL('ios/EXUpdates/BSPatch/', expoUpdates)

// Pod installation generates this source, but Expo can reuse an existing Pods
// project after pnpm has replaced the package directory.
await mkdir(directory, {recursive: true})
try {
  await copyFile(
    source,
    new URL('bspatch.c', directory),
    constants.COPYFILE_EXCL,
  )
} catch (error) {
  if (error.code !== 'EEXIST') throw error
}
