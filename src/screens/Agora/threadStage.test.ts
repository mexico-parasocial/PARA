import {
  getThreadHistory,
  getThreadStage,
  selectThreadOutcomes,
} from './threadStage'

const NOW = Date.parse('2026-11-12T12:00:00Z')
const record = {
  slug: 'agua',
  communityUri: 'at://did:plc:community/com.para.community.profile/self',
  createdAt: '2026-11-01T10:00:00Z',
}
const poll = {
  phase: 'voting',
  phaseDeadline: '2026-11-13T12:00:00Z',
  minimumViewTier: 'public',
  votingOpenedAt: '2026-11-05T10:00:00Z',
}

describe('getThreadStage', () => {
  it('stays in discussion without a poll or before voting opens', () => {
    expect(getThreadStage({hasOutcome: false, now: NOW})).toBe('discussion')
    expect(
      getThreadStage({
        poll: {...poll, phase: 'deliberating'},
        hasOutcome: false,
        now: NOW,
      }),
    ).toBe('discussion')
  })

  it('infers nothing from a poll that is not public', () => {
    expect(
      getThreadStage({
        poll: {...poll, minimumViewTier: 'community'},
        hasOutcome: true,
        now: NOW,
      }),
    ).toBe('discussion')
  })

  it('is voting until the deadline, then closed', () => {
    expect(getThreadStage({poll, hasOutcome: false, now: NOW})).toBe('voting')
    expect(
      getThreadStage({
        poll: {...poll, phaseDeadline: '2026-11-12T11:00:00Z'},
        hasOutcome: false,
        now: NOW,
      }),
    ).toBe('closed')
    expect(
      getThreadStage({
        poll: {...poll, phase: 'resolved'},
        hasOutcome: false,
        now: NOW,
      }),
    ).toBe('closed')
  })

  it('reaches outcome only once the poll is closed', () => {
    expect(getThreadStage({poll, hasOutcome: true, now: NOW})).toBe('voting')
    expect(
      getThreadStage({
        poll: {...poll, phase: 'resolved'},
        hasOutcome: true,
        now: NOW,
      }),
    ).toBe('outcome')
  })
})

it('keeps only outcomes published for this thread', () => {
  const mine = {
    officialThreadSlug: 'agua',
    communityUri: record.communityUri,
    createdAt: '2026-11-14T10:00:00Z',
  }
  expect(
    selectThreadOutcomes(record, [
      mine,
      undefined,
      {...mine, officialThreadSlug: 'otro'},
      {...mine, communityUri: 'at://did:plc:other/x/self'},
      {...mine, officialThreadSlug: undefined},
    ]),
  ).toEqual([mine])
})

it('orders dated milestones and drops undated ones', () => {
  expect(
    getThreadHistory({
      record,
      poll: {
        ...poll,
        phase: 'resolved',
        votingClosedAt: undefined,
      },
      outcomes: [{createdAt: '2026-11-14T10:00:00Z'}],
    }).map(event => event.kind),
  ).toEqual(['pinned', 'votingOpened', 'outcomePublished'])
  expect(
    getThreadHistory({
      record,
      poll: {...poll, minimumViewTier: 'community'},
      outcomes: [],
    }).map(event => event.kind),
  ).toEqual(['pinned'])
})
