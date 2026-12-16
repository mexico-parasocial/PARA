import {type Client} from '@atproto/lex'
import {
  type AtUriString,
  type DidString,
  parseAtUriString,
  toDatetimeString,
} from '@atproto/syntax'
import {useLingui} from '@lingui/react/macro'
import {
  skipToken,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {usePdsClient, useSession} from '#/state/session'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Toast from '#/components/Toast'
import {com, site, social} from '#/lexicons'
import {type RecommendationFeedback} from '../feedback'
import {getAtmosphereContentIdentity} from '../metrics'

const records = {
  recommend: {
    collection: 'site.standard.document',
    record: site.standard.graph.recommend,
  },
  favorite: {
    collection: 'social.grain.gallery',
    record: social.grain.favorite,
  },
  subscribe: {
    collection: 'site.standard.publication',
    record: site.standard.graph.subscription,
  },
} as const

type Kind = keyof typeof records
type ConfirmedAction = {previous?: AtUriString; uri?: AtUriString}

async function changeRecord(
  client: Client,
  kind: Kind,
  repo: DidString,
  subject: AtUriString,
  previous?: AtUriString,
) {
  const action = records[kind]
  if (previous) {
    const parsed = parseAtUriString(previous)
    if (
      !parsed.success ||
      parsed.value.authority !== repo ||
      parsed.value.collection !== action.record.$type ||
      !parsed.value.rkey ||
      parsed.value.query ||
      parsed.value.hash
    ) {
      throw new Error('Unexpected Atmosphere action record')
    }
    await client.call(com.atproto.repo.deleteRecord, {
      repo,
      collection: action.record.$type,
      rkey: parsed.value.rkey,
    })
    return
  }
  const createdAt = toDatetimeString(new Date())
  switch (kind) {
    case 'recommend':
      return (
        await client.create(
          site.standard.graph.recommend,
          {document: subject, createdAt},
          {repo},
        )
      ).uri
    case 'favorite':
      return (
        await client.create(social.grain.favorite, {subject, createdAt}, {repo})
      ).uri
    case 'subscribe':
      return (
        await client.create(
          site.standard.graph.subscription,
          {publication: subject, createdAt},
          {repo},
        )
      ).uri
  }
}

export function AtmosphereRecordAction({
  kind,
  references,
  viewer,
  sendFeedback,
  onCreated,
}: {
  kind: Kind
  references?: readonly {uri: string}[]
  viewer?: {uri?: AtUriString}
  sendFeedback?: RecommendationFeedback
  onCreated?: () => void
}) {
  const {t: l} = useLingui()
  const {currentAccount} = useSession()
  const client = usePdsClient()
  const cache = useQueryClient()
  const subject = getAtmosphereContentIdentity(
    records[kind].collection,
    references,
  )?.uri
  const repo = currentAccount?.did
  const key = ['atmosphere-record-action', repo, kind, subject]
  const {data: confirmed} = useQuery<ConfirmedAction>({
    queryKey: key,
    queryFn: skipToken,
    staleTime: Infinity,
  })
  const actionUri =
    confirmed && confirmed.previous === viewer?.uri
      ? confirmed.uri
      : viewer?.uri
  const pending = useIsMutating({mutationKey: key, exact: true}) > 0
  const {mutate} = useMutation({
    mutationKey: key,
    mutationFn: async ({
      did,
      uri,
      previous,
    }: {
      did: DidString
      uri: AtUriString
      previous?: AtUriString
    }) => ({
      previous: viewer?.uri,
      uri: await changeRecord(client, kind, did, uri, previous),
    }),
    onSuccess: result => {
      cache.setQueryData<ConfirmedAction>(key, result)
      if (result.uri) {
        if (kind !== 'subscribe')
          sendFeedback?.('app.bsky.feed.defs#interactionLike')
        onCreated?.()
      }
    },
    onError: () => {
      Toast.show(l`Could not update Atmosphere activity.`, {type: 'error'})
    },
  })
  // Legacy AppViews omit viewer state, so they cannot confirm a previously saved record.
  if (!repo || !subject || !viewer) return null
  const labels = {
    recommend: actionUri ? l`Remove recommendation` : l`Recommend article`,
    favorite: actionUri ? l`Remove favorite` : l`Favorite gallery`,
    subscribe: actionUri ? l`Unsubscribe` : l`Subscribe`,
  }
  const label = labels[kind]
  return (
    <Button
      size="small"
      color={actionUri ? 'primary' : 'secondary'}
      variant="outline"
      style={a.self_start}
      label={label}
      disabled={pending}
      onPress={() => {
        if (cache.isMutating({mutationKey: key, exact: true})) return
        mutate({did: repo, uri: subject, previous: actionUri})
      }}>
      <ButtonText>{label}</ButtonText>
    </Button>
  )
}
