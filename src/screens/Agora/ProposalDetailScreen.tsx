import {useEffect} from 'react'
import {View} from 'react-native'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'
import {useQuery} from '@tanstack/react-query'

import {
  fromCabildeoRouteParam,
  toCabildeoRouteParams,
} from '#/lib/cabildeo-client'
import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
  type PlatformNavigationProp as NavigationProp,
} from '#/lib/routes/types'
import {useAgent} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Layout from '#/components/Layout'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {fetchLegacyProposal, getProposalKind} from './proposal-detail-data'

type Props = NativeStackScreenProps<CommonNavigatorParams, 'ProposalDetail'>

function StateCard({
  title,
  message,
  onRetry,
  retrying = false,
}: {
  title: string
  message?: string
  onRetry?: () => void
  retrying?: boolean
}) {
  const t = useTheme()
  const {_} = useLingui()
  return (
    <View
      style={[
        a.p_lg,
        a.rounded_md,
        a.border,
        a.gap_sm,
        t.atoms.bg,
        t.atoms.border_contrast_low,
      ]}>
      <Text style={[a.font_semi_bold, a.text_md, t.atoms.text]}>{title}</Text>
      {message ? (
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{message}</Text>
      ) : null}
      {onRetry ? (
        <Button
          label={_(msg`Retry`)}
          onPress={onRetry}
          disabled={retrying}
          size="small"
          color="secondary"
          variant="outline">
          <ButtonText>
            <Trans>Retry</Trans>
          </ButtonText>
        </Button>
      ) : null}
    </View>
  )
}

export function ProposalDetailScreen({route}: Props) {
  const t = useTheme()
  const {_} = useLingui()
  const navigation = useNavigation<NavigationProp>()
  const agent = useAgent()
  let uri = ''
  try {
    uri = fromCabildeoRouteParam(route.params.proposalUri)
  } catch {
    // Malformed percent encoding uses the not-found state.
  }

  const kind = getProposalKind(uri)
  useEffect(() => {
    if (kind === 'cabildeo') {
      navigation.replace('CabildeoDetail', toCabildeoRouteParams({uri}))
    }
  }, [kind, navigation, uri])

  const proposal = useQuery({
    queryKey: ['legacy-proposal', agent.session?.did, uri],
    enabled: kind === 'legacy',
    staleTime: 30_000,
    queryFn: () => fetchLegacyProposal(agent, uri),
  })
  const record = proposal.data
  const loading =
    kind === 'cabildeo' || (kind === 'legacy' && proposal.isPending)

  return (
    <Layout.Screen>
      <Layout.Header.Outer noBottomBorder>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            <Trans>Proposal</Trans>
          </Layout.Header.TitleText>
        </Layout.Header.Content>
      </Layout.Header.Outer>
      <Layout.Content>
        <View style={[a.p_md, a.gap_lg]}>
          {loading ? (
            <View style={[a.py_2xl, a.align_center]}>
              <Loader size="lg" />
            </View>
          ) : proposal.isError ? (
            <StateCard
              title={_(msg`Could not load this proposal`)}
              message={_(msg`Check your connection and try again.`)}
              onRetry={() => void proposal.refetch()}
              retrying={proposal.isFetching}
            />
          ) : !record ? (
            <StateCard
              title={_(msg`Proposal not found`)}
              message={_(
                msg`This proposal may have been removed or its address is invalid.`,
              )}
            />
          ) : (
            <>
              <View
                style={[
                  a.p_lg,
                  a.rounded_md,
                  a.gap_md,
                  t.atoms.bg_contrast_25,
                ]}>
                <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
                  <Trans>Earlier community proposal</Trans>
                </Text>
                <Text style={[a.font_bold, a.text_xl, t.atoms.text]} emoji>
                  {record.title}
                </Text>
                <Text style={t.atoms.text} emoji>
                  {record.body}
                </Text>
              </View>
              <StateCard
                title={_(msg`This proposal is read-only`)}
                message={_(
                  msg`Proposals, arguments and decisions now happen in cabildeos. This older record has no voting or discussion.`,
                )}
              />
            </>
          )}
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
