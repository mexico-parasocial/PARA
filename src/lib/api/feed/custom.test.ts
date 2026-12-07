import {Platform} from 'react-native'
import {type Client} from '@atproto/lex'

import {device} from '#/storage'
import {CustomFeedAPI} from './custom'

jest.mock('#/state/preferences/languages', () => ({
  getAppLanguageAsContentLanguage: () => '',
  getContentLanguages: () => [],
}))

jest.mock('expo-localization', () => ({
  getCalendars: () => [{timeZone: 'America/Chihuahua'}],
}))

describe('CustomFeedAPI', () => {
  it('sends the timezone only to trusted feed owners', async () => {
    const call = jest.fn().mockResolvedValue({feed: []})
    const client = {did: 'did:plc:viewer', call} as unknown as Client

    for (const owner of [
      'did:plc:vpkhqolt662uhesyj6nxm7ys',
      'did:plc:thirdparty',
    ]) {
      const api = new CustomFeedAPI({
        client,
        feedParams: {feed: `at://${owner}/app.bsky.feed.generator/test`},
      })
      await api.fetch({cursor: undefined, limit: 10})
    }

    expect(call.mock.calls[0][2].headers['x-atproto-bsky-timezone']).toBe(
      'America/Chihuahua',
    )
    expect(call.mock.calls[1][2].headers).not.toHaveProperty(
      'x-atproto-bsky-timezone',
    )
  })

  it('only attaches platform and location to allowlisted feed requests', async () => {
    const get = jest.spyOn(device, 'get').mockReturnValue({
      countryCode: 'MX',
      regionCode: 'CHH',
      city: 'Ciudad Juárez',
      ip: '192.0.2.1',
    })
    try {
      const call = jest.fn().mockResolvedValue({feed: []})
      const client = {did: 'did:plc:viewer', call} as unknown as Client
      const trusted = new CustomFeedAPI({
        client,
        feedParams: {
          feed: 'at://did:plc:vpkhqolt662uhesyj6nxm7ys/app.bsky.feed.generator/test',
        },
      })
      const thirdParty = new CustomFeedAPI({
        client,
        feedParams: {
          feed: 'at://did:plc:thirdparty/app.bsky.feed.generator/test',
        },
      })
      await trusted.peekLatest()
      await thirdParty.peekLatest()

      expect(get).toHaveBeenCalledTimes(1)
      expect(call.mock.calls[0][2].headers).toMatchObject({
        'x-atproto-bsky-platform': Platform.OS,
        'x-atproto-bsky-geo-country': 'MX',
        'x-atproto-bsky-geo-region': 'CHH',
        'x-atproto-bsky-geo-city': 'Ciudad%20Ju%C3%A1rez',
        'x-atproto-bsky-geo-ip': '192.0.2.1',
      })
      expect(call.mock.calls[1][2].headers).toEqual({'Accept-Language': ''})
    } finally {
      get.mockRestore()
    }
  })

  it('preserves the cursor from an empty logged-out fallback page', async () => {
    const originalFetch = global.fetch
    const fetchMock: jest.MockedFunction<typeof fetch> = jest
      .fn()
      .mockResolvedValueOnce(Response.json({feed: []}))
      .mockResolvedValueOnce(Response.json({feed: [], cursor: 'next'}))
    global.fetch = fetchMock
    const api = new CustomFeedAPI({
      client: {did: undefined} as unknown as Client,
      feedParams: {
        feed: 'at://did:example:feed/app.bsky.feed.generator/test',
      },
    })

    try {
      await expect(api.fetch({cursor: undefined, limit: 10})).resolves.toEqual({
        cursor: 'next',
        feed: [],
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      global.fetch = originalFetch
    }
  })
})
