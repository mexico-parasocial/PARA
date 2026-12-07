import {useCallback, useMemo} from 'react'
import {useQueryClient} from '@tanstack/react-query'

import {AccordionAnimation} from '#/lib/custom-animations/AccordionAnimation'
import {
  suggestedFollowsByActorQueryKey,
  useSuggestedFollowsByActorQuery,
} from '#/state/queries/suggested-follows'
import type * as bsky from '#/types/bsky'

type SuggestedFollowsByActorQueryData = ReturnType<
  typeof useSuggestedFollowsByActorQuery
>['data']
import {ProfileGrid} from '#/components/FeedInterstitials'

export function ProfileHeaderSuggestedFollows({
  isExpanded,
  actorDid,
  onRequestHide,
}: {
  isExpanded: boolean
  actorDid: string
  onRequestHide: () => void
}) {
  const {profiles, onDismiss, isLoading, error} =
    useProfileHeaderSuggestions(actorDid)

  return (
    <AccordionAnimation isExpanded={isExpanded}>
      <ProfileGrid
        isSuggestionsLoading={isLoading}
        profiles={profiles}
        totalProfileCount={profiles.length}
        error={error}
        viewContext="profileHeader"
        onDismiss={onDismiss}
        isVisible={isExpanded}
        onRequestHide={onRequestHide}
      />
    </AccordionAnimation>
  )
}

function useProfileHeaderSuggestions(actorDid: string) {
  const {isLoading, data, error} = useSuggestedFollowsByActorQuery({
    did: actorDid,
  })
  const queryClient = useQueryClient()

  const onDismiss = useCallback(
    (dismissedDid: string) => {
      queryClient.setQueryData(
        suggestedFollowsByActorQueryKey(actorDid),
        (previous: SuggestedFollowsByActorQueryData | undefined) => {
          if (!previous) return previous
          return {
            ...previous,
            suggestions: previous.suggestions.filter(
              s => s.did !== dismissedDid,
            ),
          }
        },
      )
    },
    [actorDid, queryClient],
  )

  const profiles = useMemo(() => {
    return (data?.suggestions ?? []).map(profile => ({
      actor: profile as bsky.profile.AnyProfileView,
      recId: data?.recId,
    }))
  }, [data?.suggestions, data?.recId])

  return {
    profiles,
    onDismiss,
    isLoading,
    error,
  }
}
