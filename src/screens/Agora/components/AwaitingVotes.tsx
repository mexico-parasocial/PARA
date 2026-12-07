import {View} from 'react-native'
import {plural} from '@lingui/core/macro'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {type PlatformNavigationProp} from '#/lib/routes/types'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {H2, Text} from '#/components/Typography'
import {type AwaitingVote} from '../voteQueue'

/**
 * Open polls the viewer has not voted in, across every community Agora
 * shows. Renders nothing when there are none, so the screen only raises
 * this section when there is something to do.
 */
export function AwaitingVotes({votes}: {votes: AwaitingVote[]}) {
  const t = useTheme()
  const {t: l, i18n} = useLingui()
  const navigation = useNavigation<PlatformNavigationProp>()

  if (votes.length === 0) return null

  return (
    <View
      testID="agoraAwaitingVotes"
      style={[
        a.rounded_xl,
        a.border,
        a.overflow_hidden,
        t.atoms.border_contrast_low,
        {backgroundColor: t.palette.primary_25},
      ]}>
      <View style={[a.p_md, a.gap_2xs]}>
        <H2 style={[a.text_lg, a.font_bold]}>
          <Trans>Awaiting your vote</Trans>
        </H2>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {plural(votes.length, {
            one: '# open poll in your communities, soonest deadline first.',
            other: '# open polls in your communities, soonest deadline first.',
          })}
        </Text>
      </View>
      {votes.map(({pollUri, pollTitle, community, deadline}) => {
        const closes = i18n.date(new Date(deadline), {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
        return (
          <View
            key={pollUri}
            style={[
              a.flex_row,
              a.align_center,
              a.gap_md,
              a.p_md,
              a.border_t,
              t.atoms.border_contrast_low,
            ]}>
            <View style={[a.flex_1, a.gap_2xs]}>
              <Text
                emoji
                numberOfLines={2}
                style={[a.text_md, a.font_semi_bold, a.leading_snug]}>
                {pollTitle}
              </Text>
              <Text
                emoji
                numberOfLines={1}
                style={[a.text_sm, t.atoms.text_contrast_medium]}>
                {community.name}
              </Text>
              <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                <Trans>Closes {closes}</Trans>
              </Text>
            </View>
            <Button
              label={l`Vote on ${pollTitle}`}
              size="small"
              color="primary"
              onPress={() =>
                navigation.navigate('CabildeoDetail', {cabildeoUri: pollUri})
              }>
              <ButtonText>
                <Trans>Vote</Trans>
              </ButtonText>
            </Button>
          </View>
        )
      })}
    </View>
  )
}
