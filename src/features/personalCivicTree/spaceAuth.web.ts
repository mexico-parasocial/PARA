import {
  connectPersonalTree,
  personalTreeScope,
  type TreeOAuthSession,
} from '#/state/queries/personal-space'

const callbackPath = '/space-auth'
const pending = 'para:tree-consent'
export function localSpaceOrigin() {
  return (
    __DEV__ &&
    typeof window !== 'undefined' &&
    location.protocol === 'http:' &&
    location.hostname === '127.0.0.1'
  )
}

async function createClient(did: string) {
  if (!localSpaceOrigin()) throw new Error('Loopback origin required')
  const {BrowserOAuthClient, buildAtprotoLoopbackClientMetadata} =
    await import('../../../assets/spaces/oauth')
  const clientMetadata = buildAtprotoLoopbackClientMetadata({
    scope: 'atproto ' + personalTreeScope(did),
    redirect_uris: [location.origin + callbackPath],
  })
  return new BrowserOAuthClient({
    clientMetadata,
    allowHttp: true,
    handleResolver: 'http://localhost:2584',
    plcDirectoryUrl: 'http://localhost:2582',
  })
}

// sessionStorage is copied into the newly opened popup. Only the account
// identifier is kept here. The SDK manages state, PKCE, tokens and DPoP.
export async function prepareSpaceConsent(
  did: string,
  active: () => string | undefined,
) {
  const client = await createClient(did)
  const abort = new AbortController()
  let session: (TreeOAuthSession & {signOut(): Promise<void>}) | undefined
  const current = () => (abort.signal.aborted ? undefined : active())
  return {
    async authorize() {
      if (current() !== did) throw new Error('Account changed')
      sessionStorage.setItem(pending, did)
      try {
        const granted = await client.signInPopup(did, {signal: abort.signal})
        if (current() !== did || granted.did !== did) {
          await granted.signOut()
          throw new Error('Account changed')
        }
        session = granted
        return connectPersonalTree(granted, current)
      } finally {
        sessionStorage.removeItem(pending)
      }
    },
    async close() {
      abort.abort()
      try {
        await session?.signOut()
      } finally {
        await client.dispose()
      }
    },
  }
}

let callback: Promise<void> | undefined
export function handleSpacePopup() {
  if (!localSpaceOrigin() || location.pathname !== callbackPath) return false
  callback ??= finishCallback()
  return true
}

async function finishCallback() {
  try {
    const did = sessionStorage.getItem(pending)
    sessionStorage.removeItem(pending)
    if (!did) throw new Error('No pending consent')
    const client = await createClient(did)
    try {
      await client.initCallback()
    } finally {
      await client.dispose()
    }
  } catch {
    // The SDK signals successful popup handoff with an exception and closes it.
    // Never log a callback URL or error containing authorization parameters.
  } finally {
    history.replaceState(null, '', '/')
    window.close()
    if (!window.closed) location.replace('/')
  }
}
