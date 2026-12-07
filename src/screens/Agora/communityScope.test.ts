import {POLITICAL_AFFILIATION_OPTIONS} from '#/lib/political-affiliations'
import {type CommunityBoardView} from '#/state/queries/community-boards'
import {selectAgoraCommunities} from './communityScope'

function board(
  slug: string,
  quadrant: string,
  overrides: Partial<CommunityBoardView> = {},
): CommunityBoardView {
  return {
    uri: `at://did:plc:owner/com.para.community.board/${slug}`,
    cid: '',
    creatorDid: 'did:plc:owner',
    communityId: slug,
    slug,
    name: slug,
    quadrant,
    delegatesChatId: '',
    subdelegatesChatId: '',
    memberCount: 1,
    viewerMembershipState: 'active',
    createdAt: '2026-10-01T00:00:00Z',
    ...overrides,
  }
}

it('scopes Agora to the saved ninth, party, and civic home', () => {
  const affiliations = [
    ...POLITICAL_AFFILIATION_OPTIONS.ninth.filter(
      option => option.name === 'Lib Left',
    ),
    ...POLITICAL_AFFILIATION_OPTIONS.party.filter(
      option => option.name === 'Morena',
    ),
  ]
  const myParty = board('morena', 'national')
  const myNinth = board('lib-left', 'lib-left')
  const myRegion = board('capital', 'regional', {
    region: 'Ciudad de México',
    viewerMembershipState: 'none',
  })
  const boards = [
    board('pan', 'national'),
    myParty,
    board('center', 'center'),
    board('otra', 'other'),
    board('jalisco', 'Jalisco'),
    board('draft', 'CDMX', {status: 'draft'}),
    board('duplicate', 'lib-left', {
      viewerMembershipState: 'none',
      memberCount: 100,
    }),
    myNinth,
    myRegion,
    myRegion,
  ]

  expect(selectAgoraCommunities(boards, affiliations, 'cdmx')).toEqual({
    ninthBoard: myNinth,
    partyBoard: myParty,
    regionBoards: [myRegion],
  })
  expect(selectAgoraCommunities(boards, [], undefined)).toEqual({
    ninthBoard: undefined,
    partyBoard: undefined,
    regionBoards: [],
  })
})
