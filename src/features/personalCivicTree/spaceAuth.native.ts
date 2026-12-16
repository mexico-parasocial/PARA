import {getRandomBytesAsync} from 'expo-crypto'
import * as WebBrowser from 'expo-web-browser'

import {connectPersonalTree} from '#/state/queries/personal-space'
import metadata from '../../../assets/spaces/native-metadata.json'
import type {NativeSession} from '../../../assets/spaces/oauth-native'

const redirect = metadata.redirect_uris[0]

export function nativeCallback(url: string) {
  // Expo can match a scheme or prefix. Require the entire callback path.
  if (!url.startsWith(redirect + '?') || url.includes('#'))
    throw new Error('Unexpected OAuth redirect')
  const params = new URLSearchParams(url.slice(redirect.length + 1))
  if (
    !params.get('state') ||
    !params.get('code') ||
    params.has('error') ||
    ['state', 'code', 'iss'].some(key => params.getAll(key).length > 1)
  )
    throw new Error('Invalid OAuth response')
  return params
}

export async function prepareNativeConsent(
  did: string,
  active: () => string | undefined,
  local: boolean,
) {
  const {nativeClient} = await import('../../../assets/spaces/oauth-native')
  const {client, clear} = nativeClient({
    clientMetadata: metadata,
    randomBytes: getRandomBytesAsync,
    local: __DEV__ && local,
  })
  const abort = new AbortController()
  const current = () => (abort.signal.aborted ? undefined : active())
  let session: NativeSession | undefined
  let browsing = false
  return {
    async authorize() {
      if (current() !== did || session || browsing)
        throw new Error('Account changed')
      const url = await client.authorize(did, {
        redirect_uri: redirect,
        signal: abort.signal,
      })
      if (current() !== did) throw new Error('Account changed')
      browsing = true
      let result
      try {
        result = await WebBrowser.openAuthSessionAsync(
          url.toString(),
          redirect,
          {preferEphemeralSession: true},
        )
      } finally {
        browsing = false
      }
      if (result.type !== 'success' || current() !== did)
        throw new Error('Authorization cancelled')
      const {session: granted} = await client.callback(
        nativeCallback(result.url),
        {redirect_uri: redirect},
      )
      try {
        if (current() !== did || granted.did !== did)
          throw new Error('Account changed')
        const api = connectPersonalTree(granted, current)
        session = granted
        return api
      } catch (error) {
        try {
          await granted.signOut()
        } finally {
          clear()
        }
        throw error
      }
    },
    async close() {
      abort.abort()
      if (browsing) {
        try {
          WebBrowser.dismissAuthSession()
        } catch {
          /* Android may have already closed the browser. */
        }
      }
      try {
        await session?.signOut()
      } finally {
        session = undefined
        clear()
      }
    },
  }
}
