import {type CabildeoReadView} from '#/lib/api/cabildeo'
import {type CommunityWikiPageView} from '#/state/queries/community-activities'
import {type CommunityBoardView} from '#/state/queries/community-boards'

export type OfficialThreadCandidate = {
  community: CommunityBoardView
  thread: CommunityWikiPageView
  /** Undefined while the poll is loading or when it could not be read. */
  poll?: CabildeoReadView | null
}

export type AwaitingVote = {
  community: CommunityBoardView
  thread: CommunityWikiPageView
  pollUri: string
  pollTitle: string
  deadline: number
}

/** A pinned discussion that Agora lists as an official thread. */
export function isOfficialThread({record}: CommunityWikiPageView) {
  return Boolean(
    record.kind === 'megathread' && record.pinned && record.threadUri,
  )
}

/**
 * The official-thread polls the viewer can still vote in, soonest deadline
 * first. A poll is listed only when the AppView confirms the viewer may cast
 * a vote and has not cast one; anything uncertain is left out so the list
 * never asks for a vote that would be refused.
 */
export function selectAwaitingVotes(
  candidates: OfficialThreadCandidate[],
  now: number,
): AwaitingVote[] {
  const seen = new Set<string>()
  return candidates
    .flatMap(({community, thread, poll}) => {
      const pollUri = thread.record.pollUri
      const deadline = Date.parse(poll?.phaseDeadline ?? '')
      if (
        !pollUri ||
        seen.has(pollUri) ||
        !poll ||
        poll.phase !== 'voting' ||
        poll.minimumViewTier !== 'public' ||
        poll.minimumParticipationTier !== 'signed_in' ||
        poll.geoRestricted ||
        poll.viewerContext?.canCastCabildeoVote !== true ||
        typeof poll.viewerContext.currentVoteOption === 'number' ||
        !(deadline > now)
      ) {
        return []
      }
      seen.add(pollUri)
      return [{community, thread, pollUri, pollTitle: poll.title, deadline}]
    })
    .sort((left, right) => left.deadline - right.deadline)
}
