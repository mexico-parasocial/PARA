import {z} from 'zod'

import nativeMetadata from '../../../assets/spaces/native-metadata.json'
import {collection as treeSchema} from '../../lexicons/com/para/collection/defs'
import {type CivicTreeCollection} from './collections'

const spaceType = 'com.para.space.personal'
const skey = 'civic-tree'
const collection = 'com.para.collection.record'
const policy = 'com.atproto.simplespace.defs#memberListPolicy'
const allowList = 'com.atproto.simplespace.defs#allowList'

// Only an account-bound OAuth transport to the user's own PDS may be used.
// Never retry through the public repository or the AppView.
export interface PersonalSpaceSession {
  readonly did: string
  readonly clientId: string
  assertActive?(): void
  fetchHandler(path: string, init?: RequestInit): Promise<Response>
}

export function personalTreeScope(did: string) {
  if (!/^did:[a-z0-9]+:[a-zA-Z0-9._:-]+$/.test(did))
    throw new Error('Invalid authority')
  return `space:${spaceType}?authority=${did}&skey=${skey}&collection=${collection}&action=read_self&action=create&manage=create`
}

// Structural subset of @atproto/oauth-client's OAuthSession. Keep DPoP
// signing, nonce handling and refresh inside the SDK.
export interface TreeOAuthSession {
  readonly did: string
  readonly server: {readonly clientMetadata: {readonly client_id: string}}
  getTokenInfo(): Promise<{sub: string; scope: string; expired?: boolean}>
  fetchHandler(path: string, init?: RequestInit): Promise<Response>
}

export function connectPersonalTree(
  oauth: TreeOAuthSession,
  activeDid: () => string | undefined,
) {
  const did = oauth.did
  const clientId = oauth.server.clientMetadata.client_id
  const scope =
    clientId === nativeMetadata.client_id
      ? nativeMetadata.scope.split(' ')[1]
      : personalTreeScope(did)
  function assertAccount() {
    if (
      !clientId ||
      oauth.did !== did ||
      activeDid() !== did ||
      oauth.server.clientMetadata.client_id !== clientId
    )
      throw new Error('Account changed')
  }
  assertAccount()
  return personalTreeSpace({
    did,
    clientId,
    assertActive: assertAccount,
    async fetchHandler(path, init) {
      assertAccount()
      const info = await oauth.getTokenInfo()
      assertAccount()
      if (
        info.sub !== did ||
        info.expired ||
        !info.scope.split(' ').includes(scope)
      )
        throw new Error('Personal Space authorization required')
      const result = await oauth.fetchHandler(path, {
        ...init,
        redirect: 'error',
        cache: 'no-store',
      })
      assertAccount()
      return result
    },
  })
}

const recordKey = z
  .string()
  .regex(/^[A-Za-z0-9._~:-]{1,512}$/)
  .refine(key => key !== '.' && key !== '..' && !key.startsWith('optimistic-'))
const entry = z.object({
  collection: z.literal(collection),
  rkey: recordKey,
  cid: z.string().min(1),
})
const snapshot = z.object({
  $type: z.literal(collection),
  createdAt: z.string().datetime({offset: true}),
  updatedAt: z.string().datetime({offset: true}).optional(),
  name: z.string(),
  description: z.string().optional(),
  color: z.string().optional(),
  items: z.array(z.unknown()),
  relations: z.array(z.unknown()).optional(),
})

export class MissingPersonalSpace extends Error {}
export class ExistingTreeBackup extends Error {}

export function personalTreeSpace(session: PersonalSpaceSession) {
  const {did: repo, clientId} = session
  personalTreeScope(repo)
  const space = `at://${repo}/space/${spaceType}/${skey}`
  const receipt = z.object({cid: z.string().min(1), uri: z.string().min(1)})
  async function call<T>(schema: z.ZodType<T>, method: string, body?: object) {
    if (session.did !== repo || session.clientId !== clientId)
      throw new Error('Account changed')
    const response = await session.fetchHandler(
      '/xrpc/com.atproto.' + method,
      body
        ? {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
          }
        : undefined,
    )
    if (!response.ok) {
      if (response.status === 400) {
        const failure = z
          .object({error: z.string()})
          .safeParse(await response.json())
        session.assertActive?.()
        if (
          failure.success &&
          method.startsWith('simplespace.getSpace?') &&
          failure.data.error === 'SpaceNotFound'
        )
          throw new MissingPersonalSpace()
        if (
          failure.success &&
          method === 'space.createRecord' &&
          failure.data.error === 'RecordAlreadyExists'
        )
          throw new ExistingTreeBackup()
      }
      throw new Error(`Space request failed (${response.status})`)
    }
    const data: unknown = await response.json()
    session.assertActive?.()
    const result = schema.safeParse(data)
    if (!result.success) throw new Error('Invalid Space response')
    return result.data
  }
  async function supported() {
    if (
      (
        await call(
          z.object({spacesAlpha: z.boolean().optional()}),
          'server.describeServer',
        )
      ).spacesAlpha !== true
    )
      throw new Error('Spaces unavailable')
  }
  async function checkPrivate() {
    await supported()
    const query = '?space=' + encodeURIComponent(space)
    const privatePolicy = z.object({$type: z.literal(policy)})
    await call(
      z.object({
        uri: z.literal(space),
        readPolicy: privatePolicy,
        writePolicy: privatePolicy,
        appAccess: z.object({
          $type: z.literal(allowList),
          allowed: z.tuple([z.literal(clientId)]),
        }),
      }),
      'simplespace.getSpace' + query,
    )
    await call(
      z.object({
        members: z.array(z.object({did: z.literal(repo)})),
        cursor: z.undefined(),
      }),
      'simplespace.listMembers' + query,
    )
  }
  return {
    async provision() {
      await supported()
      const memberList = {$type: policy}
      const result = await call(
        z.object({uri: z.string()}),
        'simplespace.createSpace',
        {
          spaceType,
          skey,
          readPolicy: memberList,
          writePolicy: memberList,
          appAccess: {$type: allowList, allowed: [clientId]},
        },
      )
      if (result.uri !== space) throw new Error('Unexpected space')
      return space
    },
    async listBackups(cursor?: string) {
      await checkPrivate()
      const params = new URLSearchParams({
        space,
        repo,
        collection,
        excludeValues: 'true',
        limit: '50',
      })
      if (cursor) params.set('cursor', cursor)
      return call(
        z.object({cursor: z.string().optional(), records: z.array(entry)}),
        'space.listRecords?' + params.toString(),
      )
    },
    // Return an isolated snapshot. Never write private data into the
    // regular AppView, even if the original collection no longer exists.
    async restore(
      selected: z.infer<typeof entry>,
    ): Promise<CivicTreeCollection> {
      const {rkey, cid} = entry.parse(selected)
      await checkPrivate()
      const params = new URLSearchParams({space, repo, collection, rkey})
      const read = await call(
        receipt.extend({value: snapshot}),
        'space.getRecord?' + params.toString(),
      )
      if (
        read.uri !== `${space}/${repo}/${collection}/${rkey}` ||
        read.cid !== cid
      )
        throw new Error('Backup changed')
      const {$type, createdAt, updatedAt, ...fields} = read.value
      const parsed = treeSchema.$parse({...fields, id: rkey})
      const tree = {...parsed, createdAt, updatedAt: updatedAt ?? createdAt}
      return tree as CivicTreeCollection
    },
    async backup(tree: CivicTreeCollection) {
      const {
        id: rkey,
        name,
        description,
        color,
        items,
        relations,
        createdAt,
        updatedAt,
      } = tree
      recordKey.parse(rkey)
      await checkPrivate()
      const key = {space, repo, collection, rkey}
      const saved = await call(receipt, 'space.createRecord', {
        ...key,
        validate: true,
        record: {
          $type: collection,
          name,
          description,
          color,
          items,
          relations,
          createdAt,
          updatedAt,
        },
      })
      const read = await call(
        receipt.extend({value: z.object({$type: z.string()})}),
        'space.getRecord?' + new URLSearchParams(key).toString(),
      )
      if (
        !saved.cid ||
        saved.cid !== read.cid ||
        saved.uri !== `${space}/${repo}/${collection}/${rkey}` ||
        saved.uri !== read.uri ||
        read.value?.$type !== collection
      )
        throw new Error('Backup verification failed')
      return saved
    },
  }
}
