import type {TreeOAuthSession} from '../../src/state/queries/personal-space'

export function buildAtprotoLoopbackClientMetadata(options: {
  scope: string
  redirect_uris: string[]
}): {client_id: string}

export class BrowserOAuthClient {
  constructor(options: {
    clientMetadata: ReturnType<typeof buildAtprotoLoopbackClientMetadata>
    allowHttp: boolean
    handleResolver: string
    plcDirectoryUrl: string
  })
  signInPopup(
    did: string,
    options: {signal: AbortSignal},
  ): Promise<TreeOAuthSession & {signOut(): Promise<void>}>
  initCallback(): Promise<unknown>
  dispose(): Promise<void>
}
