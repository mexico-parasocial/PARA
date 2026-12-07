import {type CabildeoReadView} from '#/lib/api/cabildeo'
import {type CommunityWikiPageView} from '#/state/queries/community-activities'
import {type CommunityBoardView} from '#/state/queries/community-boards'
import {isOfficialThread, selectAwaitingVotes} from './voteQueue'

const NOW = Date.parse('2026-11-12T12:00:00Z')

const community = {
  uri: 'at://did:plc:community/com.para.community.profile/self',
  name: 'Lib Left',
} as CommunityBoardView

function thread(
  slug: string,
  record: Partial<CommunityWikiPageView['record']> = {},
) {
  return {
    uri: `at://did:plc:organizer/com.para.community.wikiPage/${slug}`,
    record: {
      slug,
      title: slug,
      body: '',
      kind: 'megathread',
      pinned: true,
      threadUri: `at://did:plc:organizer/com.para.post/${slug}`,
      pollUri: `at://did:plc:organizer/com.para.civic.cabildeo/${slug}`,
      ...record,
    },
  } as CommunityWikiPageView
}

function poll(overrides: Partial<CabildeoReadView> = {}) {
  return {
    title: 'Poll',
    phase: 'voting',
    phaseDeadline: '2026-11-13T12:00:00Z',
    minimumViewTier: 'public',
    minimumParticipationTier: 'signed_in',
    viewerContext: {canCastCabildeoVote: true},
    ...overrides,
  } as CabildeoReadView
}

it('lists only pinned megathreads with a discussion as official threads', () => {
  expect(isOfficialThread(thread('a'))).toBe(true)
  expect(isOfficialThread(thread('b', {pinned: false}))).toBe(false)
  expect(isOfficialThread(thread('c', {kind: 'page'} as never))).toBe(false)
  expect(isOfficialThread(thread('d', {threadUri: undefined}))).toBe(false)
})

it('orders open polls by the soonest deadline', () => {
  const votes = selectAwaitingVotes(
    [
      {
        community,
        thread: thread('later'),
        poll: poll({phaseDeadline: '2026-11-20T12:00:00Z'}),
      },
      {community, thread: thread('sooner'), poll: poll({title: 'Sooner'})},
    ],
    NOW,
  )
  expect(votes.map(vote => vote.thread.record.slug)).toEqual([
    'sooner',
    'later',
  ])
  expect(votes[0].pollTitle).toBe('Sooner')
})

it.each([
  [
    'already voted',
    {viewerContext: {canCastCabildeoVote: true, currentVoteOption: 0}},
  ],
  ['cannot vote', {viewerContext: {canCastCabildeoVote: false}}],
  ['eligibility unknown', {viewerContext: undefined}],
  ['not in voting', {phase: 'deliberating'}],
  ['deadline passed', {phaseDeadline: '2026-11-12T11:59:59Z'}],
  ['no deadline', {phaseDeadline: undefined}],
  ['restricted view', {minimumViewTier: 'community'}],
  ['restricted participation', {minimumParticipationTier: 'verified'}],
  ['geo restricted', {geoRestricted: true}],
] as [string, Partial<CabildeoReadView>][])(
  'leaves out a poll when %s',
  (_name, overrides) => {
    expect(
      selectAwaitingVotes(
        [{community, thread: thread('a'), poll: poll(overrides)}],
        NOW,
      ),
    ).toEqual([])
  },
)

it('leaves out threads whose poll is missing or not loaded', () => {
  expect(
    selectAwaitingVotes(
      [
        {community, thread: thread('a'), poll: undefined},
        {community, thread: thread('b'), poll: null},
        {community, thread: thread('c', {pollUri: undefined}), poll: poll()},
      ],
      NOW,
    ),
  ).toEqual([])
})

it('lists a poll once when two threads share it', () => {
  const shared = 'at://did:plc:organizer/com.para.civic.cabildeo/shared'
  expect(
    selectAwaitingVotes(
      [
        {community, thread: thread('a', {pollUri: shared}), poll: poll()},
        {community, thread: thread('b', {pollUri: shared}), poll: poll()},
      ],
      NOW,
    ),
  ).toHaveLength(1)
})
