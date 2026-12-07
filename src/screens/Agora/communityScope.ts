import {findMexicanState} from '#/lib/constants/mexico'
import {type PoliticalAffiliation} from '#/lib/political-affiliations'
import {type CommunityBoardView} from '#/state/queries/community-boards'
import {classifyCommunityBoard} from '../Communities/communityGrouping'
import {selectMyCommunityBoards} from '../Communities/myCommunitySelection'

export function selectAgoraCommunities(
  boards: CommunityBoardView[],
  affiliations: PoliticalAffiliation[],
  civicHome: string | undefined,
) {
  const home = civicHome ? findMexicanState(civicHome) : undefined
  const affiliationBoards: CommunityBoardView[] = []
  const regionBoards = new Map<string, CommunityBoardView>()

  for (const board of boards) {
    if (board.status === 'draft') continue
    const classification = classifyCommunityBoard(board)
    if (classification.group === 'ninth' || classification.group === 'party') {
      affiliationBoards.push(board)
    } else if (
      classification.group === 'state' &&
      classification.state === home
    ) {
      regionBoards.set(board.uri, board)
    }
  }

  const selected = selectMyCommunityBoards(affiliationBoards, affiliations)
  return {
    ninthBoard: selected.find(
      board => classifyCommunityBoard(board).group === 'ninth',
    ),
    partyBoard: selected.find(
      board => classifyCommunityBoard(board).group === 'party',
    ),
    regionBoards: Array.from(regionBoards.values()),
  }
}
