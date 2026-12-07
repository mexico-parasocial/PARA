import {useCallback} from 'react'
import {useFocusEffect} from '@react-navigation/native'
import {useQueries, useQuery, useQueryClient} from '@tanstack/react-query'

import {fetchCabildeo} from '#/lib/api/cabildeo'
import {getCivicVoteEligibility} from '#/lib/im8'
import {communityWikiPagesQueryOptions} from '#/state/queries/community-activities'
import {type CommunityBoardView} from '#/state/queries/community-boards'
import {useAgent} from '#/state/session'
import {
  isOfficialThread,
  type OfficialThreadCandidate,
  selectAwaitingVotes,
} from '../voteQueue'

const POLL_REFETCH_INTERVAL = 30_000

/**
 * Official-thread polls awaiting the viewer's vote across the given
 * communities. Only communities where the viewer is an active member are
 * read, and the m8 eligibility check runs only once one of them has a poll.
 */
export function useAwaitingVotes(communities: CommunityBoardView[]) {
  const agent = useAgent()
  const client = useQueryClient()
  const did = agent.session?.did
  const joined = did
    ? communities.filter(
        community => community.viewerMembershipState === 'active',
      )
    : []

  const pages = useQueries({
    queries: joined.map(community =>
      communityWikiPagesQueryOptions(agent, community.uri),
    ),
  })
  const threads = joined.flatMap((community, index) =>
    (pages[index]?.data ?? [])
      .filter(thread => isOfficialThread(thread) && thread.record.pollUri)
      .map(thread => ({community, thread})),
  )

  const identity = useQuery({
    queryKey: ['agora-vote-identity', did],
    enabled: threads.length > 0,
    queryFn: () => getCivicVoteEligibility(did ?? ''),
  })
  const eligible = identity.data === true

  const polls = useQueries({
    queries: threads.map(({thread}) => ({
      queryKey: ['agora-vote-queue', did, thread.record.pollUri],
      enabled: eligible,
      queryFn: () => fetchCabildeo(agent, thread.record.pollUri ?? ''),
      refetchInterval: POLL_REFETCH_INTERVAL,
    })),
  })

  // A vote cast on the poll screen must leave the queue on return.
  useFocusEffect(
    useCallback(() => {
      if (!did) return
      void client.invalidateQueries({queryKey: ['agora-vote-queue', did]})
      void client.invalidateQueries({queryKey: ['agora-vote-identity', did]})
    }, [client, did]),
  )

  const candidates: OfficialThreadCandidate[] = eligible
    ? threads.map((item, index) => ({...item, poll: polls[index]?.data}))
    : []
  return selectAwaitingVotes(candidates, Date.now())
}
