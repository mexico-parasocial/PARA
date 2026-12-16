// Build input for scripts/build-spaces-oauth.cjs. Keep secrets in this
// consent instance only. The SDK owns PKCE, state, issuer checks and DPoP.
import {OAuthClient, Key} from '@atproto/oauth-client'
import {p256} from '@noble/curves/nist.js'
import {sha256} from '@noble/hashes/sha2.js'
import {base64url} from 'multiformats/bases/base64'

const encode = bytes => base64url.baseEncode(bytes)
const json = value => encode(new TextEncoder().encode(JSON.stringify(value)))

class ProofKey extends Key {
  async createJwt(header, payload) {
    if (header.alg !== 'ES256' || header.typ !== 'dpop+jwt')
      throw new Error('Unexpected proof type')
    const input = json(header) + '.' + json(payload)
    const signature = p256.sign(
      sha256(new TextEncoder().encode(input)),
      base64url.baseDecode(this.jwk.d),
    )
    return input + '.' + encode(signature.toCompactRawBytes())
  }
}

function memoryStore() {
  const map = new Map()
  return {
    get: key => map.get(key),
    set: (key, value) => {
      map.set(key, value)
    },
    del: key => {
      map.delete(key)
    },
    clear: () => map.clear(),
  }
}

export function nativeClient({clientMetadata, randomBytes, fetch, local}) {
  const stateStore = memoryStore()
  const sessionStore = memoryStore()
  const client = new OAuthClient({
    clientMetadata,
    responseMode: 'query',
    stateStore,
    sessionStore,
    fetch,
    handleResolver: local ? 'http://localhost:2584' : 'https://bsky.social',
    ...(local
      ? {allowHttp: true, plcDirectoryUrl: 'http://localhost:2582'}
      : {}),
    runtimeImplementation: {
      getRandomValues: randomBytes,
      digest(bytes, {name}) {
        if (name !== 'sha256') throw new Error('Unsupported digest')
        return sha256(bytes)
      },
      async createKey(algs) {
        if (!algs.includes('ES256')) throw new Error('ES256 required')
        const secret = await randomBytes(32)
        const point = p256.getPublicKey(secret, false)
        return new ProofKey({
          kty: 'EC',
          crv: 'P-256',
          alg: 'ES256',
          key_ops: ['sign'],
          x: encode(point.slice(1, 33)),
          y: encode(point.slice(33)),
          d: encode(secret),
        })
      },
    },
  })
  return {
    client,
    clear() {
      stateStore.clear()
      sessionStore.clear()
    },
  }
}
