import type {TreeOAuthSession} from '../../src/state/queries/personal-space'

export type NativeSession = TreeOAuthSession & {signOut(): Promise<void>}

export function nativeClient(options: {
  clientMetadata: typeof import('./native-metadata.json')
  randomBytes: (length: number) => Promise<Uint8Array>
  local: boolean
}): {
  client: {
    authorize(
      did: string,
      options: {redirect_uri: string; signal: AbortSignal},
    ): Promise<URL>
    callback(
      params: URLSearchParams,
      options: {redirect_uri: string},
    ): Promise<{session: NativeSession}>
  }
  clear(): void
}
