import * as env from '#/env'
import {getNavigationActionFromPath, LINKING} from './linking'

describe('native linking actions', () => {
  it('preserves PARA scheme support', () => {
    expect(LINKING.prefixes).toContain('para://')
  })

  it('passes the requested Storybook page through a native deep link', () => {
    expect(
      getNavigationActionFromPath('/sys/debug?story=shared-preferences'),
    ).toMatchObject({
      type: 'NAVIGATE',
      payload: {
        name: 'HomeTab',
        params: {screen: 'Debug', params: {story: 'shared-preferences'}},
      },
    })
  })

  it.each([
    ['/data', 'DataTab', 'Data'],
    ['/notifications', 'NotificationsTab', 'Notifications'],
    ['/messages/abc', 'MessagesTab', 'MessagesConversation'],
    ['/moderation/inbox/settings', 'HomeTab', 'ModerationInboxSettings'],
  ])('routes %s to %s', (path, tab, screen) => {
    expect(getNavigationActionFromPath(path)).toMatchObject({
      type: 'NAVIGATE',
      payload: {name: tab, params: {screen}},
    })
  })
})

describe('web linking actions', () => {
  it('opens Data and community chat directly in the flat navigator', () => {
    jest.replaceProperty(env, 'IS_NATIVE', false)
    try {
      expect(getNavigationActionFromPath('/data')).toMatchObject({
        type: 'NAVIGATE',
        payload: {name: 'Data'},
      })
      expect(
        getNavigationActionFromPath('/messages/community/example/chat'),
      ).toMatchObject({
        type: 'NAVIGATE',
        payload: {name: 'CommunityChat'},
      })
    } finally {
      jest.restoreAllMocks()
    }
  })
})
