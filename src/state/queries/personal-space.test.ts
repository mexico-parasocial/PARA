import {
  connectPersonalTree,
  MissingPersonalSpace,
  personalTreeScope,
  personalTreeSpace,
} from './personal-space'

const did = 'did:plc:alice'
const clientId = 'https://para.example/client.json'
const uri = 'at://did:plc:alice/space/com.para.space.personal/civic-tree'
const tree = {
  id: 'abc',
  name: 'Ideas',
  items: [],
  createdAt: '2026-12-10T00:00:00Z',
  updatedAt: '2026-12-10T00:00:00Z',
}
const policy = {$type: 'com.atproto.simplespace.defs#memberListPolicy'}
const config = {
  uri,
  readPolicy: policy,
  writePolicy: policy,
  appAccess: {
    $type: 'com.atproto.simplespace.defs#allowList',
    allowed: [clientId],
  },
}
const recordUri = `${uri}/${did}/com.para.collection.record/abc`
function setup(...responses: unknown[]) {
  const fetchHandler = jest.fn((_path: string, _init?: RequestInit) => {
    const data = responses.shift()
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(data),
    } as Response)
  })
  return {fetchHandler, api: personalTreeSpace({did, clientId, fetchHandler})}
}
const enabled = {spacesAlpha: true}
it('provisions only the requested owner space', async () => {
  const {api, fetchHandler} = setup(enabled, {uri})
  expect(await api.provision()).toBe(uri)
  expect(
    JSON.parse(fetchHandler.mock.calls[1][1]?.body as string),
  ).toMatchObject({
    appAccess: config.appAccess,
    readPolicy: policy,
    writePolicy: policy,
  })
  expect(personalTreeScope(did)).toContain(
    'authority=' + did + '&skey=civic-tree',
  )
  expect(() => personalTreeScope(did + '&action=delete')).toThrow()
})
it('reads back a create-only backup', async () => {
  const saved = {cid: 'cid', uri: recordUri}
  const {api, fetchHandler} = setup(enabled, config, {members: []}, saved, {
    ...saved,
    value: {$type: 'com.para.collection.record'},
  })
  expect(await api.backup(tree)).toEqual(saved)
  expect(fetchHandler.mock.calls[3][0]).toBe(
    '/xrpc/com.atproto.space.createRecord',
  )
  expect(
    JSON.parse(fetchHandler.mock.calls[3][1]?.body as string),
  ).toMatchObject({repo: did, space: uri, rkey: 'abc', validate: true})
})
it('stops before transmitting a collection if unsupported, shared or misconfigured', async () => {
  for (const responses of [
    [{}],
    [enabled, {...config, readPolicy: {}}],
    [enabled, config, {members: [{did: 'did:plc:bob'}]}],
  ]) {
    const {api, fetchHandler} = setup(...responses)
    await expect(api.backup(tree)).rejects.toThrow()
    expect(fetchHandler.mock.calls.every(([, init]) => !init?.body)).toBe(true)
  }
})
it('rejects a mismatched readback', async () => {
  const {api} = setup(
    enabled,
    config,
    {members: []},
    {cid: 'a', uri: recordUri},
    {cid: 'b', uri: recordUri, value: {$type: 'com.para.collection.record'}},
  )
  await expect(api.backup(tree)).rejects.toThrow('verification')
})

it('rejects matching receipts for another record', async () => {
  const wrong = {cid: 'same', uri: recordUri + '2'}
  const {api} = setup(enabled, config, {members: []}, wrong, {
    ...wrong,
    value: {$type: 'com.para.collection.record'},
  })
  await expect(api.backup(tree)).rejects.toThrow('verification')
})

const selected = {
  collection: 'com.para.collection.record',
  rkey: tree.id,
  cid: 'version1',
} as const
const snapshot = {
  uri: recordUri,
  cid: selected.cid,
  value: {
    $type: selected.collection,
    name: tree.name,
    items: [],
    createdAt: tree.createdAt,
  },
}
it('lists metadata only and preserves the pagination cursor', async () => {
  const page = {records: [selected], cursor: 'next'}
  const {api, fetchHandler} = setup(enabled, config, {members: []}, page)
  expect(await api.listBackups('a&b')).toEqual(page)
  expect(fetchHandler.mock.calls[3][0]).toContain('excludeValues=true')
  expect(fetchHandler.mock.calls[3][0]).toContain('cursor=a%26b')
})
it('recovers a private snapshot without writing it to the AppView', async () => {
  const {api, fetchHandler} = setup(enabled, config, {members: []}, snapshot)
  expect(await api.restore(selected)).toEqual(tree)
  expect(
    fetchHandler.mock.calls.every(
      ([path, init]) => path.startsWith('/xrpc/com.atproto.') && !init?.body,
    ),
  ).toBe(true)
})
it('rejects stale, misdirected, or malformed records', async () => {
  for (const invalid of [
    {...snapshot, cid: 'version2'},
    {...snapshot, uri: recordUri + '2'},
    {...snapshot, value: {...snapshot.value, items: [{note: 'missing date'}]}},
  ]) {
    const {api} = setup(enabled, config, {members: []}, invalid)
    await expect(api.restore(selected)).rejects.toThrow()
  }
})
function oauthSession() {
  const {fetchHandler} = setup(enabled, config, {members: []}, {records: []})
  return {
    did,
    server: {clientMetadata: {client_id: clientId}},
    getTokenInfo: jest.fn(() =>
      Promise.resolve({
        sub: did,
        scope: 'atproto ' + personalTreeScope(did),
        expired: false,
      }),
    ),
    fetchHandler,
  }
}
it('keeps signed requests on the OAuth session and disables redirects', async () => {
  const session = oauthSession()
  await connectPersonalTree(session, () => did).listBackups()
  expect(session.fetchHandler).toHaveBeenCalledTimes(4)
  expect(
    session.fetchHandler.mock.calls.every(
      ([, init]) => init?.redirect === 'error' && init.cache === 'no-store',
    ),
  ).toBe(true)
})
it('rejects missing consent, expired grants and a different OAuth subject before sending', async () => {
  for (const change of [
    {scope: 'atproto'},
    {expired: true},
    {sub: 'did:plc:bob'},
  ]) {
    const session = oauthSession()
    session.getTokenInfo.mockResolvedValueOnce({
      sub: did,
      scope: personalTreeScope(did),
      expired: false,
      ...change,
    })
    await expect(
      connectPersonalTree(session, () => did).backup(tree),
    ).rejects.toThrow('authorization')
    expect(session.fetchHandler).not.toHaveBeenCalled()
  }
})
it('stops when the account changes during token refresh', async () => {
  let active = did
  const session = oauthSession()
  session.getTokenInfo.mockImplementationOnce(() => {
    active = 'did:plc:bob'
    return Promise.resolve({
      sub: did,
      scope: personalTreeScope(did),
      expired: false,
    })
  })
  await expect(
    connectPersonalTree(session, () => active).backup(tree),
  ).rejects.toThrow('Account changed')
  expect(session.fetchHandler).not.toHaveBeenCalled()
})
it('discards a response if the account switched while decoding it', async () => {
  let active = did
  const session = oauthSession()
  session.fetchHandler.mockResolvedValueOnce({
    ok: true,
    json: () => {
      active = 'did:plc:bob'
      return Promise.resolve(enabled)
    },
  } as Response)
  await expect(
    connectPersonalTree(session, () => active).listBackups(),
  ).rejects.toThrow('Account changed')
  expect(session.fetchHandler).toHaveBeenCalledTimes(1)
})

it('offers creation only for an explicit SpaceNotFound response', async () => {
  for (const [status, error, missing] of [
    [400, 'SpaceNotFound', true],
    [403, 'SpaceNotFound', false],
    [400, 'InvalidRequest', false],
  ] as const) {
    const {api, fetchHandler} = setup()
    fetchHandler.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(enabled),
    } as Response)
    fetchHandler.mockResolvedValueOnce({
      ok: false,
      status,
      json: () => Promise.resolve({error}),
    } as Response)
    const result = api.listBackups()
    if (missing)
      await expect(result).rejects.toBeInstanceOf(MissingPersonalSpace)
    else await expect(result).rejects.toThrow('Space request failed')
    expect(fetchHandler).toHaveBeenCalledTimes(2)
  }
})
