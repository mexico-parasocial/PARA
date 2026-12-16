const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const clientMetadata = require(
  process.cwd() + '/assets/spaces/native-metadata.json',
)
const {build} = require('esbuild')
const {readFileSync} = require('node:fs')

const {join} = require('node:path')
const {pathToFileURL} = require('node:url')
const root = join(__dirname, '../../WatZappa')
let revoked = false,
  challenged = false
const did = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
const origin = 'https://pds.example'
const redirect_uri = clientMetadata.redirect_uris[0]
let state,
  challenge,
  proofKey,
  exchanges = 0
async function request(input, init) {
  const req = new Request(input, init)
  const url = new URL(req.url)

  const json = (o, status = 200) => Response.json(o, {status})
  if (decodeURIComponent(url.pathname) === '/' + did)
    return json({
      id: did,
      service: [
        {
          id: '#atproto_pds',
          type: 'AtprotoPersonalDataServer',
          serviceEndpoint: origin,
        },
      ],
    })
  if (
    decodeURIComponent(url.pathname) === '/.well-known/oauth-protected-resource'
  )
    return json({resource: origin, authorization_servers: [origin]})
  if (
    decodeURIComponent(url.pathname) ===
    '/.well-known/oauth-authorization-server'
  )
    return json({
      issuer: origin,
      client_id_metadata_document_supported: true,
      authorization_endpoint: origin + '/authorize',
      token_endpoint: origin + '/token',
      pushed_authorization_request_endpoint: origin + '/par',
      revocation_endpoint: origin + '/revoke',
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      code_challenge_methods_supported: ['S256'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['atproto'],
      dpop_signing_alg_values_supported: ['ES256'],
      authorization_response_iss_parameter_supported: true,
      require_pushed_authorization_requests: true,
    })
  const proof = req.headers.get('dpop')
  if (proof) {
    const [h, p, s] = proof.split('.')
    const {jwk} = JSON.parse(Buffer.from(h, 'base64url'))
    assert(!jwk.d)
    if (proofKey) assert.deepEqual(proofKey, jwk)
    proofKey = jwk
    assert(
      crypto.verify(
        'sha256',
        Buffer.from(h + '.' + p),
        {
          key: crypto.createPublicKey({format: 'jwk', key: jwk}),
          dsaEncoding: 'ieee-p1363',
        },
        Buffer.from(s, 'base64url'),
      ),
    )
    const claims = JSON.parse(Buffer.from(p, 'base64url'))
    assert.equal(claims.htu, origin + url.pathname)
    assert.equal(claims.htm, req.method)
    if (url.pathname === '/par') {
      if (!challenged) {
        challenged = true
        return Response.json(
          {error: 'use_dpop_nonce'},
          {status: 400, headers: {'DPoP-Nonce': 'test-nonce'}},
        )
      }
      assert.equal(claims.nonce, 'test-nonce')
    }
    if (url.pathname.startsWith('/xrpc/')) {
      assert.equal(
        claims.ath,
        crypto
          .createHash('sha256')
          .update('test-access-token')
          .digest('base64url'),
      )
    }
  }
  const raw = await req.text()
  const body = new URLSearchParams(raw)
  switch (url.pathname) {
    case '/par':
      assert(proof)
      state = body.get('state')
      challenge = body.get('code_challenge')
      assert.equal(body.get('scope'), clientMetadata.scope)
      assert.equal(body.get('redirect_uri'), redirect_uri)
      return json(
        {request_uri: 'urn:ietf:params:oauth:request_uri:test', expires_in: 90},
        201,
      )
    case '/token':
      exchanges++
      assert(proof)
      assert.equal(
        crypto
          .createHash('sha256')
          .update(body.get('code_verifier'))
          .digest('base64url'),
        challenge,
      )
      return json({
        access_token: 'test-access-token',
        token_type: 'DPoP',
        expires_in: 3600,
        sub: did,
        scope: clientMetadata.scope,
      })
    case '/xrpc/com.atproto.simplespace.createSpace': {
      assert(proof)
      const config = JSON.parse(raw)
      assert.deepEqual(config.appAccess.allowed, [clientMetadata.client_id])
      return json({
        uri: 'at://' + did + '/space/com.para.space.personal/civic-tree',
      })
    }
    case '/xrpc/com.atproto.server.describeServer':
      assert(proof)
      assert.equal(req.headers.get('authorization'), 'DPoP test-access-token')
      return json({spacesAlpha: true})
    case '/revoke':
      revoked = true
      return json({})
    default:
      throw Error('Unexpected endpoint ' + url.pathname)
  }
}

async function run() {
  const {ClientManager} = await import(
    pathToFileURL(
      join(root, 'packages/oauth/oauth-provider/dist/client/client-manager.js'),
    )
  )
  ClientManager.prototype.validateDiscoverableClientMetadata(
    clientMetadata.client_id,
    clientMetadata,
  )
  const caddy = readFileSync(
    join(root, 'services/caddy/Caddyfile.prod'),
    'utf8',
  )
  const declared = caddy
    .split('handle /oauth/private-spaces.json {')[1]
    .split('`')[1]
  assert.deepEqual(JSON.parse(declared), clientMetadata)
  assert(
    require('../app.config.js')().expo.scheme.includes(
      redirect_uri.split(':')[0],
    ),
  )
  const {permissionsForSubject} = await import(
    pathToFileURL(join(root, 'packages/pds/dist/oauth-space-permissions.js'))
  )
  const space = 'at://' + did + '/space/com.para.space.personal/civic-tree'
  permissionsForSubject(clientMetadata.scope, did).assertSpaceRef(space, {
    manage: 'create',
  })
  const output = await build({
    entryPoints: ['src/features/personalCivicTree/spaceAuth.native.ts'],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    define: {__DEV__: 'false'},
    alias: {
      '#/state/queries/personal-space':
        process.cwd() + '/src/state/queries/personal-space.ts',
    },
    plugins: [
      {
        name: 'device-boundary',
        setup(b) {
          b.onResolve({filter: /^expo-(crypto|web-browser)$/}, args => ({
            path: args.path,
            namespace: 'mock',
          }))
          b.onLoad({filter: /.*/, namespace: 'mock'}, () => ({
            contents: `
 export const getRandomBytesAsync=async n=>new Uint8Array(require("node:crypto").randomBytes(n))
 export const openAuthSessionAsync=(url,redirect)=>globalThis.openConsent(url,redirect)
 export const dismissAuthSession=()=>{}
 `,
            resolveDir: process.cwd(),
          }))
        },
      },
    ],
  })
  const module = {exports: {}}
  new Function('module', 'exports', 'require', output.outputFiles[0].text)(
    module,
    module.exports,
    require,
  )
  const {prepareNativeConsent, nativeCallback} = module.exports
  for (const callback of [
    'other:/space-auth?code=x&state=y',
    redirect_uri + '-extra?code=x&state=y',
    redirect_uri + '?code=x&state=y&state=z',
    redirect_uri + '?error=access_denied&state=y',
  ])
    assert.throws(() => nativeCallback(callback))
  globalThis.fetch = request
  globalThis.openConsent = (url, redirect) => {
    assert.equal(redirect, redirect_uri)
    assert.equal(new URL(url).origin, origin)
    assert(state && challenge)
    return {
      type: 'success',
      url:
        redirect +
        '?' +
        new URLSearchParams({iss: origin, state, code: 'test'}),
    }
  }
  const consent = await prepareNativeConsent(did, () => did, false)
  const api = await consent.authorize()
  assert.equal(await api.provision(), space)
  await consent.close()
  assert(revoked)
  await assert.rejects(api.listBackups(), /Account changed/)
  const approve = globalThis.openConsent
  for (const scenario of ['cancel', 'state', 'account', 'issuer']) {
    let active = did
    proofKey = undefined
    challenged = false
    const other = await prepareNativeConsent(did, () => active, false)
    globalThis.openConsent = (url, redirect) => {
      const ok = approve(url, redirect)
      if (scenario === 'cancel') return {type: 'cancel'}
      if (scenario === 'account') active = 'did:plc:bob'
      if (scenario === 'state')
        ok.url = ok.url.replace('state=' + state, 'state=wrong')
      if (scenario === 'issuer')
        ok.url = ok.url.replace('pds.example', 'different.example')
      return ok
    }
    await assert.rejects(
      other.authorize(),
      scenario === 'state'
        ? /Unknown authorization session/
        : scenario === 'issuer'
          ? /Issuer mismatch/
          : /Authorization cancelled/,
    )
    await other.close()
    assert.equal(exchanges, 1)
  }
  console.log(
    'Native callback, PKCE, proof signatures, subject scope, provisioning and revocation passed',
  )
}
run().catch(e => {
  console.error(e)
  process.exitCode = 1
})
