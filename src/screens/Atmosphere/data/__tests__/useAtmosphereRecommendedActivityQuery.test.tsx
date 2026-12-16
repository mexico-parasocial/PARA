import {type PropsWithChildren} from 'react'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {act, renderHook, waitFor} from '@testing-library/react-native'

import {useAppviewClient} from '#/state/session'
import {app} from '#/lexicons'
import {useAtmosphereRecommendedActivityQuery} from '../useAtmosphereRecommendedActivityQuery'

jest.mock('#/state/preferences/languages', () => ({
  useLanguagePrefs: () => ({contentLanguages: ['es']}),
}))
jest.mock('#/state/queries/preferences', () => ({
  usePreferencesQuery: () => ({data: undefined}),
}))
jest.mock('#/state/session', () => ({useAppviewClient: jest.fn()}))

it('accepts recommendation context from the Discover endpoint', () => {
  const item = {
    view: {
      $type: 'app.bsky.embed.external#viewArticle',
      uri: 'https://example.com/article',
      title: 'Article',
      description: 'A recommendation',
    },
    feedContext: 'item-context',
  }
  const output = app.bsky.unspecced.getAtmosphereRecommendedActivity.$output
  expect(
    output.schema.parse({items: [item], recIdStr: 'request'}),
  ).toMatchObject({
    items: [{feedContext: 'item-context'}],
  })
})

function clientFor(did: string) {
  const client = {did, call: jest.fn()}
  jest.mocked(useAppviewClient).mockReturnValue(client as never)
  return client
}

function setup() {
  const client = clientFor('did:plc:first')
  const queryClient = new QueryClient({
    defaultOptions: {queries: {gcTime: Infinity}},
  })
  const wrapper = ({children}: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return {client, wrapper}
}

it('keeps the recommendation ID scoped to its account and its refresh', async () => {
  const {client, wrapper} = setup()
  client.call
    .mockResolvedValueOnce({items: [], recIdStr: 'first-request'})
    .mockResolvedValueOnce({items: [], recIdStr: 'refreshed-request'})
  const {result, rerender} = renderHook(
    () => useAtmosphereRecommendedActivityQuery(true),
    {wrapper},
  )
  await waitFor(() =>
    expect(result.current.data?.recIdStr).toBe('first-request'),
  )
  await act(async () => {
    await result.current.refetch()
  })
  await waitFor(() =>
    expect(result.current.data?.recIdStr).toBe('refreshed-request'),
  )

  const second = clientFor('did:plc:second')
  second.call.mockResolvedValue({items: [], recIdStr: 'second-request'})
  rerender({})
  expect(result.current.data).toBeUndefined()
  await waitFor(() =>
    expect(result.current.data?.recIdStr).toBe('second-request'),
  )
  expect(second.call).toHaveBeenCalledWith(
    app.bsky.unspecced.getAtmosphereRecommendedActivity,
    {limit: 25, langs: ['es']},
    {
      signal: expect.any(AbortSignal),
      headers: {'Accept-Language': 'es', 'X-Bsky-Topics': ''},
    },
  )
})

it('falls back to unique Explore items without reusing their recommendation IDs', async () => {
  const {client, wrapper} = setup()
  client.call.mockRejectedValueOnce({status: 501}).mockResolvedValueOnce({
    articles: {
      items: [{view: {uri: 'https://example.com/article'}}],
      recIdStr: 'explore-articles',
    },
    photos: {
      items: [
        {view: {uri: 'https://example.com/article'}},
        {view: {uri: 'https://example.com/gallery'}},
      ],
      recIdStr: 'explore-photos',
    },
  })
  const {result} = renderHook(
    () => useAtmosphereRecommendedActivityQuery(true),
    {wrapper},
  )

  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(client.call).toHaveBeenLastCalledWith(
    app.bsky.unspecced.getAtmosphereExploreTab,
    {langs: ['es']},
    expect.objectContaining({signal: expect.any(AbortSignal)}),
  )
  expect(result.current.data).toEqual({
    items: [
      {
        view: {
          $type: 'app.bsky.embed.external#viewArticle',
          uri: 'https://example.com/article',
        },
      },
      {
        view: {
          $type: 'app.bsky.embed.external#viewGallery',
          uri: 'https://example.com/gallery',
        },
      },
    ],
    recIdStr: undefined,
  })
})

it('keeps recommendation service failures visible', async () => {
  const {client, wrapper} = setup()
  client.call.mockRejectedValue({status: 502})
  const {result} = renderHook(
    () => useAtmosphereRecommendedActivityQuery(true),
    {wrapper},
  )

  await waitFor(() => expect(result.current.isError).toBe(true))
  expect(
    client.call.mock.calls.every(
      ([method]) =>
        method === app.bsky.unspecced.getAtmosphereRecommendedActivity,
    ),
  ).toBe(true)
})
