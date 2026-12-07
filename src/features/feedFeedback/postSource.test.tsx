import {renderHook} from '@testing-library/react-native'

import {type PostSource, stashPostSource, usePostSource} from './postSource'

const source = {
  post: {
    post: {
      uri: 'at://did:plc:test/app.bsky.feed.post/post',
      author: {did: 'did:plc:test', handle: 'test.example'},
    },
  },
} as unknown as PostSource

describe('post source hand-off', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each([
    'at://did:plc:test/app.bsky.feed.post/post',
    'at://TEST.EXAMPLE/app.bsky.feed.post/post',
  ])('claims once across both URI forms from %s', uri => {
    stashPostSource(source)
    const first = renderHook(() => usePostSource(uri))
    const second = renderHook(() =>
      usePostSource('at://test.example/app.bsky.feed.post/post'),
    )
    expect(first.result.current).toBe(source)
    expect(second.result.current).toBeUndefined()
  })

  it('ignores a source once ten seconds have elapsed', () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000)
    stashPostSource(source)
    now.mockReturnValue(20_000)
    const {result} = renderHook(() =>
      usePostSource('at://test.example/app.bsky.feed.post/post'),
    )
    expect(result.current).toBeUndefined()
  })
})
