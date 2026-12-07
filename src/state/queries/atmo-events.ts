import {AtUri, type AtUriString, isValidDid} from '@atproto/syntax'
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  ATMO_EVENT_COLLECTION,
  ATMO_RSVP_COLLECTION,
  ATMO_RSVP_STATUSES,
  type AtmoRsvpStatus,
  getAtmoEvent,
} from '#/lib/api/atmo-events'
import {STALE} from '#/state/queries'
import {useResolveDidQuery} from '#/state/queries/resolve-uri'
import {createQueryKey} from '#/state/queries/util'
import {usePdsClient, useSession} from '#/state/session'
import {com} from '#/lexicons'

const eventKey = (uri?: AtUriString) => createQueryKey('atmo-event', {uri})
const rsvpsKey = (did?: string) => createQueryKey('atmo-viewer-rsvps', {did})

type Rsvp = com.atproto.repo.listRecords.Record
type Rsvps = Record<string, Rsvp>

function getRsvpSubject(record: Rsvp) {
  const subject = record.value.subject
  if (subject && typeof subject === 'object' && 'uri' in subject) {
    return typeof subject.uri === 'string' ? subject.uri : undefined
  }
}

export function useAtmoEventQuery(actor: string, rkey: string) {
  const {data: did} = useResolveDidQuery(actor)
  const uri: AtUriString | undefined = isValidDid(did)
    ? `at://${did}/${ATMO_EVENT_COLLECTION}/${rkey}`
    : undefined

  return useQuery({
    queryKey: eventKey(uri),
    enabled: !!uri,
    staleTime: STALE.MINUTES.ONE,
    retry: false,
    queryFn: ({signal}) => getAtmoEvent(uri!, signal),
  })
}

function useViewerRsvpsQuery() {
  const {currentAccount} = useSession()
  const did = currentAccount?.did
  const pds = usePdsClient()

  // One shared query per account. The PDS reflects writes immediately, even
  // when the public event index is still catching up.
  return useQuery({
    queryKey: rsvpsKey(did),
    enabled: !!did,
    staleTime: STALE.MINUTES.ONE,
    retry: false,
    queryFn: async ({signal}) => {
      const records: Rsvps = {}
      let cursor: string | undefined
      do {
        const page: com.atproto.repo.listRecords.$OutputBody = await pds.call(
          com.atproto.repo.listRecords,
          {repo: did!, collection: ATMO_RSVP_COLLECTION, cursor, limit: 100},
          {signal},
        )
        for (const record of page.records) {
          const subject = getRsvpSubject(record)
          if (subject?.startsWith('at://') && !records[subject]) {
            records[subject] = record
          }
        }
        cursor = page.cursor
      } while (cursor)
      return records
    },
  })
}

export function useAtmoRsvp(event: Awaited<ReturnType<typeof getAtmoEvent>>) {
  const {currentAccount} = useSession()
  const did = currentAccount?.did
  const pds = usePdsClient()
  const queryClient = useQueryClient()
  const viewer = useViewerRsvpsQuery()
  const key = rsvpsKey(did)
  const mutationKey = createQueryKey('atmo-rsvp-write', {did, uri: event.uri})
  const pending = useIsMutating({mutationKey, exact: true}) > 0
  const current = viewer.data?.[event.uri]
  const status = ATMO_RSVP_STATUSES.find(
    option => current?.value.status === `${ATMO_RSVP_COLLECTION}#${option}`,
  )

  const mutation = useMutation({
    mutationKey,
    scope: {id: `atmo-rsvp:${did}`},
    mutationFn: async (next: AtmoRsvpStatus | null): Promise<Rsvp | null> => {
      if (!did) throw new Error('Sign in to RSVP')
      await queryClient.cancelQueries({queryKey: key})
      const records = queryClient.getQueryData<Rsvps>(key)
      if (!records) throw new Error('RSVP records have not loaded')
      const existing = records[event.uri]
      const repo = {repo: did, collection: ATMO_RSVP_COLLECTION} as const

      if (next === null) {
        if (existing) {
          await pds.call(com.atproto.repo.deleteRecord, {
            ...repo,
            rkey: new AtUri(existing.uri).rkey,
            swapRecord: existing.cid,
          })
        }
        return null
      }

      const status = `${ATMO_RSVP_COLLECTION}#${next}`
      if (existing?.value.status === status) return existing
      const record = {
        ...existing?.value,
        $type: ATMO_RSVP_COLLECTION,
        subject: {uri: event.uri, cid: event.cid},
        status,
        createdAt:
          typeof existing?.value.createdAt === 'string'
            ? existing.value.createdAt
            : new Date().toISOString(),
      }
      const result = existing
        ? await pds.call(com.atproto.repo.putRecord, {
            ...repo,
            rkey: new AtUri(existing.uri).rkey,
            swapRecord: existing.cid,
            record,
          })
        : await pds.call(com.atproto.repo.createRecord, {...repo, record})
      return {uri: result.uri, cid: result.cid, value: record}
    },
    onSuccess: async result => {
      await queryClient.cancelQueries({queryKey: key})
      queryClient.setQueryData<Rsvps>(key, previous => {
        const records = {...previous}
        if (result) records[event.uri] = result
        else delete records[event.uri]
        return records
      })
      // Attendance totals come from the public index and may lag the PDS.
      void queryClient.invalidateQueries({
        queryKey: eventKey(event.uri),
        refetchType: 'none',
      })
    },
    onError: () => {
      // A conflict or lost response can leave the PDS ahead of this cache.
      void queryClient.invalidateQueries({queryKey: key})
    },
  })

  return {did, viewer, current, status, pending, mutation}
}
