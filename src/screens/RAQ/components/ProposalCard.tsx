import {View} from 'react-native'
import {Trans} from '@lingui/react/macro'

import {allCommunities} from '#/lib/constants/communities'
import {useVoteOnProposedQuestionMutation} from '#/state/mutations/raq'
import {type ProposedQuestionView} from '#/state/queries/useProposedQuestions'
import {useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {RedditVoteButton} from '#/components/PostControls/VoteButton'
import {Text} from '#/components/Typography'
import {axisTitle} from '../raq-utils'

export function ProposalCard({proposal}: {proposal: ProposedQuestionView}) {
  const t = useTheme()
  const {hasSession} = useSession()
  const vote = useVoteOnProposedQuestionMutation()
  const currentVote = proposal.viewerHasUpvoted
    ? 'upvote'
    : proposal.viewerHasDownvoted
      ? 'downvote'
      : 'none'
  const submit = (direction: 'up' | 'down') => {
    if (!hasSession || vote.isPending) return
    vote.mutate({
      uri: proposal.id,
      direction:
        (direction === 'up' && currentVote === 'upvote') ||
        (direction === 'down' && currentVote === 'downvote')
          ? 'none'
          : direction,
    })
  }
  return (
    <View style={[a.p_md, a.rounded_md, a.gap_sm, t.atoms.bg_contrast_25]}>
      <Text style={[a.text_md, a.font_bold]}>{proposal.text}</Text>
      {proposal.targetAxis && (
        <Text style={t.atoms.text_contrast_medium}>
          {axisTitle(proposal.targetAxis)}
        </Text>
      )}
      <CommunityBadge community={proposal.targetCommunity} />
      <RedditVoteButton
        score={proposal.upvotes - proposal.downvotes}
        currentVote={currentVote}
        hasBeenToggled={false}
        disabled={!hasSession || vote.isPending}
        onUpvote={() => submit('up')}
        onDownvote={() => submit('down')}
      />
      {!hasSession && (
        <Text style={t.atoms.text_contrast_medium}>
          <Trans>Sign in to vote</Trans>
        </Text>
      )}
      {vote.isError && (
        <Text style={{color: t.palette.negative_400}}>
          <Trans>Something went wrong! Please try again.</Trans>
        </Text>
      )}
    </View>
  )
}

function CommunityBadge({community}: {community?: string}) {
  const t = useTheme()
  const color = community
    ? allCommunities.find(c => c.name === community)?.color
    : undefined
  return (
    <View
      style={[
        a.flex_row,
        a.align_center,
        a.self_start,
        a.gap_xs,
        a.rounded_full,
        {paddingHorizontal: 10, paddingVertical: 4},
        color
          ? {backgroundColor: color + '26', borderWidth: 1, borderColor: color}
          : t.atoms.bg_contrast_50,
      ]}>
      {color ? (
        <View
          style={{width: 8, height: 8, borderRadius: 4, backgroundColor: color}}
        />
      ) : null}
      <Text style={[a.text_xs, a.font_bold]}>
        {community ?? <Trans>All communities</Trans>}
      </Text>
    </View>
  )
}
