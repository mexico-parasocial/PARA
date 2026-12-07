import {type PropsWithChildren} from 'react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {act, renderHook, waitFor} from '@testing-library/react-native'

import {ATMO_RSVP_COLLECTION, parseAtmoEventUrl} from '#/lib/api/atmo-events'
import {useAtmoRsvp} from '#/state/queries/atmo-events'
import {usePdsClient, useSession} from '#/state/session'
import {com} from '#/lexicons'

jest.mock('#/state/queries/resolve-uri', () => ({
  useResolveDidQuery: jest.fn(),
}))
jest.mock('#/state/session', () => ({
  usePdsClient: jest.fn(),
  useSession: jest.fn(),
}))

const did = 'did:plc:viewer'
const event = {
  uri: 'at://did:plc:host/community.lexicon.calendar.event/3mpotbveeocly',
  cid: 'event-cid',
  name: 'Meetup',
  startsAt: undefined,
  endsAt: undefined,
  status: undefined,
  mode: undefined,
  location: undefined,
  goingCount: undefined,
} as const

it('recognizes public handle and encoded DID event links only', () => {
  expect(
    parseAtmoEventUrl('https://atmo.rsvp/p/EXAMPLE.com/e/3mpotbveeocly'),
  ).toEqual({
    actor: 'example.com',
    rkey: '3mpotbveeocly',
  })
  expect(
    parseAtmoEventUrl('https://atmo.rsvp/p/did%3Aplc%3Ahost/e/key?ref=share'),
  ).toEqual({
    actor: 'did:plc:host',
    rkey: 'key',
  })
  for (const url of [
    'https://atmo.rsvp.example.com/p/example.com/e/key',
    'https://atmo.rsvp/p/%ZZ/e/key',
    'https://atmo.rsvp/p/example.com/e/key%2Fedit',
    'https://atmo.rsvp/p/example.com/e/key/edit',
  ]) {
    expect(parseAtmoEventUrl(url)).toBeUndefined()
  }
})

it('creates, updates and removes the same RSVP through the signed-in PDS', async () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {gcTime: Infinity},
      mutations: {gcTime: Infinity},
    },
  })
  const rkey = '3mpotbveeocmz'
  const uri = `at://${did}/${ATMO_RSVP_COLLECTION}/${rkey}`
  const call = jest
    .fn()
    .mockResolvedValueOnce({records: []})
    .mockResolvedValueOnce({uri, cid: 'created'})
    .mockResolvedValueOnce({uri, cid: 'updated'})
    .mockResolvedValueOnce(undefined)
  jest.mocked(usePdsClient).mockReturnValue({call} as never)
  jest.mocked(useSession).mockReturnValue({currentAccount: {did}} as never)

  const {result} = renderHook(() => useAtmoRsvp(event), {
    wrapper: ({children}: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.viewer.isSuccess).toBe(true))

  await act(() => result.current.mutation.mutateAsync('going'))
  expect(call).toHaveBeenNthCalledWith(2, com.atproto.repo.createRecord, {
    repo: did,
    collection: ATMO_RSVP_COLLECTION,
    record: {
      $type: ATMO_RSVP_COLLECTION,
      status: `${ATMO_RSVP_COLLECTION}#going`,
      subject: {uri: event.uri, cid: event.cid},
      createdAt: expect.any(String),
    },
  })
  await waitFor(() => expect(result.current.status).toBe('going'))

  await act(() => result.current.mutation.mutateAsync('interested'))
  expect(call).toHaveBeenNthCalledWith(
    3,
    com.atproto.repo.putRecord,
    expect.objectContaining({
      repo: did,
      rkey,
      swapRecord: 'created',
      record: expect.objectContaining({
        status: `${ATMO_RSVP_COLLECTION}#interested`,
      }),
    }),
  )
  await waitFor(() => expect(result.current.status).toBe('interested'))

  await act(() => result.current.mutation.mutateAsync(null))
  expect(call).toHaveBeenNthCalledWith(4, com.atproto.repo.deleteRecord, {
    repo: did,
    collection: ATMO_RSVP_COLLECTION,
    rkey,
    swapRecord: 'updated',
  })
  await waitFor(() => expect(result.current.status).toBeUndefined())
})
