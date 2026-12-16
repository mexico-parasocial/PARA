import {afterEach, beforeEach, describe, expect, it, jest} from '@jest/globals'
import {act, renderHook} from '@testing-library/react-native'

import {PROD_FEEDS} from '#/lib/constants'
import {type FeedSourceFeedInfo} from '#/state/queries/feed'
import {useAtmosphereFeedback} from '#/screens/Atmosphere/feedback'
import {app} from '#/lexicons'
import {useFeedFeedback} from './index'

type FeedFeedbackViewContext = NonNullable<
  Parameters<typeof useFeedFeedback>[2]
>

function unspeccedInteraction(interaction: app.bsky.feed.defs.Interaction) {
  return {
    ...interaction,
    event: 'app.bsky.feed.defs#interactionUnspecced',
  } as const
}

const mockCall = jest.fn((..._args: unknown[]) => Promise.resolve())
let mockHasSession = true
const mockAnalytics = {
  logger: {
    useChild: () => ({debug: () => {}}),
    Context: {FeedFeedback: 'feed-feedback'},
  },
  metric: () => {},
}

jest.mock('#/state/session', () => ({
  useSession: () => ({hasSession: mockHasSession}),
  useAppviewClient: () => ({
    call: (...args: unknown[]) => mockCall(...args),
  }),
}))
jest.mock('#/analytics', () => ({useAnalytics: () => mockAnalytics}))
// Only used by onItemSeen, and importing it pulls in the whole feed list.
jest.mock('#/view/com/posts/PostFeed', () => ({getItemsForFeedback: () => []}))
// The real module imports Reanimated, which needs its native half.
jest.mock('#/state/queries/feed', () => ({
  isFeedSourceFeedInfo: (feed: {type: string}) => feed.type === 'feed',
}))

const POST_URI = 'at://did:plc:author/app.bsky.feed.post/1'
const THIRD_PARTY_FEED_URI = 'at://did:plc:someone/app.bsky.feed.generator/cats'

const discover = feed(
  PROD_FEEDS[0].slice('feedgen|'.length),
  'did:web:discover.test',
)
const thirdParty = {
  ...feed(THIRD_PARTY_FEED_URI, 'did:web:cats.test'),
  acceptsInteractions: true,
}

function feed(uri: string, did: string) {
  return {
    type: 'feed',
    uri,
    feedDescriptor: `feedgen|${uri}`,
    view: {did},
  } as unknown as FeedSourceFeedInfo
}

beforeEach(() => {
  jest.useFakeTimers()
  mockCall.mockClear()
  mockHasSession = true
})

describe('Atmosphere recommendation feedback', () => {
  const requestId = '18446744073709551615'
  const articleUri = 'at://did:web:example.com/site.standard.document/one'
  const article = {associatedRefs: [{uri: POST_URI}, {uri: articleUri}]}

  it('sends the record and request ID to the articles generator', () => {
    const {result} = renderHook(() =>
      useAtmosphereFeedback('articles', requestId),
    )
    act(() => {
      result.current(
        article,
        'site.standard.document',
      )?.('app.bsky.feed.defs#requestMore')
      jest.advanceTimersByTime(10e3)
    })

    expect(mockCall).toHaveBeenCalledWith(
      app.bsky.feed.sendInteractions,
      {
        feed: PROD_FEEDS.find(uri =>
          uri.endsWith('/atmosphere-articles'),
        )?.slice('feedgen|'.length),
        interactions: [
          {
            item: articleUri,
            reqId: requestId,
            event: 'app.bsky.feed.defs#requestMore',
            viewContext: 'feed',
          },
        ],
      },
      {service: 'did:web:discover.bsky.app#bsky_fg'},
    )
  })

  it('requires a signed-in viewer, a request ID, and an unambiguous record', () => {
    const {result, rerender} = renderHook(
      ({reqId}: {reqId?: string}) => useAtmosphereFeedback('articles', reqId),
      {initialProps: {reqId: undefined}},
    )
    expect(result.current(article, 'site.standard.document')).toBeUndefined()

    mockHasSession = false
    rerender({reqId: requestId})
    expect(result.current(article, 'site.standard.document')).toBeUndefined()

    mockHasSession = true
    rerender({reqId: requestId})
    expect(
      result.current(
        {associatedRefs: [{uri: articleUri}, {uri: `${articleUri}-another`}]},
        'site.standard.document',
      ),
    ).toBeUndefined()
    expect(mockCall).not.toHaveBeenCalled()
  })
})
afterEach(() => {
  jest.useRealTimers()
})

function render(
  viewContext: FeedFeedbackViewContext = 'feed',
  feedInfo: FeedSourceFeedInfo = discover,
) {
  return renderHook(() => useFeedFeedback(feedInfo, true, viewContext)).result
}

/**
 * Waits out the send throttle and returns the interactions that were sent to
 * the feed, or `[]` if nothing was.
 */
function flush(feedInfo: FeedSourceFeedInfo = discover) {
  act(() => {
    jest.advanceTimersByTime(10e3)
  })
  if (mockCall.mock.calls.length === 0) return []
  expect(mockCall).toHaveBeenCalledTimes(1)
  const [method, input, options] = mockCall.mock.calls[0]
  expect(method).toBe(app.bsky.feed.sendInteractions)
  expect(input).toMatchObject({feed: feedInfo.uri})
  expect(options).toEqual({service: `${feedInfo.view?.did}#bsky_fg`})
  return (input as app.bsky.feed.sendInteractions.$InputBody).interactions
}

function save(type: 'save' | 'unsave') {
  return unspeccedInteraction({
    item: POST_URI,
    feedContext: 'context',
    reqId: 'req',
    payload: {type},
  })
}

describe('useFeedFeedback', () => {
  it.each(['feed', 'thread'] as const)(
    'sends where the interaction happened: %s',
    viewContext => {
      const result = render(viewContext)
      act(() => {
        result.current.sendInteraction({
          item: POST_URI,
          event: 'app.bsky.feed.defs#interactionLike',
          feedContext: 'context',
          reqId: 'req',
        })
      })

      expect(flush()).toEqual([
        {
          item: POST_URI,
          event: 'app.bsky.feed.defs#interactionLike',
          feedContext: 'context',
          reqId: 'req',
          viewContext,
        },
      ])
    },
  )

  it('sends unspecced events with their payload', () => {
    const result = render()
    act(() => {
      result.current.sendInteraction(
        unspeccedInteraction({
          item: POST_URI,
          feedContext: undefined,
          reqId: undefined,
          payload: {
            type: 'report',
            reason: 'tools.ozone.report.defs#reasonMisleadingSpam',
          },
        }),
      )
    })

    expect(flush()).toEqual([
      {
        item: POST_URI,
        event: 'app.bsky.feed.defs#interactionUnspecced',
        payload: {
          type: 'report',
          reason: 'tools.ozone.report.defs#reasonMisleadingSpam',
        },
        viewContext: 'feed',
      },
    ])
  })

  it('sends the latest of a toggle last, and each event once', () => {
    const result = render()
    act(() => {
      result.current.sendInteraction(save('save'))
      result.current.sendInteraction(save('unsave'))
      result.current.sendInteraction(save('save'))
    })

    expect(flush().map(interaction => interaction.payload)).toEqual([
      {type: 'unsave'},
      {type: 'save'},
    ])
  })

  it('never sends unspecced events to third-party feeds', () => {
    const result = render('feed', thirdParty)
    act(() => {
      result.current.sendInteraction(save('save'))
      result.current.sendInteraction({
        item: POST_URI,
        event: 'app.bsky.feed.defs#interactionLike',
      })
    })

    expect(flush(thirdParty).map(interaction => interaction.event)).toEqual([
      'app.bsky.feed.defs#interactionLike',
    ])
  })
})
