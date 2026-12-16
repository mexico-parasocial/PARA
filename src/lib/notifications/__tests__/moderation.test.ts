import {moderationPushDestination, parseModerationPush} from '../moderation'

const recipientDid = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb'
const serviceDid = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
const base = {
  reason: 'moderation-inbox',
  version: '1',
  recipientDid,
  serviceDid,
}

describe('moderation push routing', () => {
  it('opens the report from its moderation service', () => {
    const push = parseModerationPush({
      ...base,
      section: 'reports',
      reportId: '42',
    })
    expect(push && moderationPushDestination(push)).toEqual({
      name: 'ModerationInboxReportDetails',
      params: {moderationService: serviceDid, id: '42'},
    })
  })

  it.each([recipientDid, `at://${recipientDid}/app.bsky.feed.post/rkey`])(
    'opens an account-owned notice for %s',
    subject => {
      const push = parseModerationPush({...base, section: 'subjects', subject})
      expect(push && moderationPushDestination(push)).toEqual({
        name: 'ModerationInboxNoticeDetails',
        params: {moderationService: serviceDid, subject},
      })
    },
  )

  it.each([
    {version: '2', section: 'reports', reportId: '42'},
    {serviceDid: 'https://example.com', section: 'reports', reportId: '42'},
    {section: 'reports', reportId: '42?redirect=anything'},
    {section: 'reports', reportId: '9007199254740993'},
    {section: 'subjects', subject: serviceDid},
    {
      section: 'subjects',
      subject: `at://${serviceDid}/app.bsky.feed.post/rkey`,
    },
    {section: 'subjects', subject: `at://${recipientDid}/app.bsky.feed.post`},
  ])('ignores invalid or mismatched payload %o', input => {
    expect(parseModerationPush({...base, ...input})).toBeNull()
  })
})
