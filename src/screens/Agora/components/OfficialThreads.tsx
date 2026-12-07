import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {findAtmoEventUrl} from '#/lib/api/atmo-events'
import {MEXICAN_STATES} from '#/lib/constants/mexico'
import {type PlatformNavigationProp} from '#/lib/routes/types'
import {postUriToRelativePath} from '#/lib/strings/url-helpers'
import {useCivicHomeState, useSetCivicHomeState} from '#/state/preferences'
import {
  type CommunityWikiPageView,
  useCommunityOrganizers,
  useCommunityWikiPagesQuery,
} from '#/state/queries/community-activities'
import {
  type CommunityBoardView,
  useCommunityTreeDirectoryQuery,
} from '#/state/queries/community-boards'
import {useSession} from '#/state/session'
import {usePoliticalAffiliation} from '#/state/shell/political-affiliation'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {ChevronBottom_Stroke2_Corner0_Rounded as ChevronDown} from '#/components/icons/Chevron'
import {DotGrid3x1_Stroke2_Corner0_Rounded as DotsIcon} from '#/components/icons/DotGrid'
import {Pin_Stroke2_Corner0_Rounded as PinIcon} from '#/components/icons/Pin'
import {Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import * as Menu from '#/components/Menu'
import {H2, H3, Text} from '#/components/Typography'
import {selectAgoraCommunities} from '../communityScope'
import {isOfficialThread} from '../voteQueue'
import {AwaitingVotes} from './AwaitingVotes'
import {OfficialThreadEvent} from './OfficialThreadEvent'
import {OfficialThreadPollDialog} from './OfficialThreadPollDialog'
import {OfficialThreadPollSummary} from './OfficialThreadPollSummary'
import {PinnedEvents} from './PinnedEvents'
import {useAwaitingVotes} from './useAwaitingVotes'

function useAgoraCommunities() {
  const {currentAccount} = useSession()
  const {affiliations, isLoading: affiliationsLoading} =
    usePoliticalAffiliation()
  const civicHome = useCivicHomeState()
  const ninth = affiliations.find(item => item.type === 'ninth')
  const party = affiliations.find(item => item.type === 'party')
  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    isFetching,
    fetchNextPage,
    refetch,
  } = useCommunityTreeDirectoryQuery()

  useEffect(() => {
    if (currentAccount && hasNextPage && !isFetching && !isError) {
      void fetchNextPage()
    }
  }, [currentAccount, hasNextPage, isFetching, isError, fetchNextPage])

  const {ninthBoard, partyBoard, regionBoards} = selectAgoraCommunities(
    data?.pages.flatMap(page => page.boards) ?? [],
    affiliations,
    civicHome,
  )
  const loadingBoards = isLoading || hasNextPage
  return {
    currentAccount,
    affiliationsLoading,
    civicHome,
    ninth,
    ninthBoard,
    party,
    partyBoard,
    regionBoards,
    loadingBoards,
    isError,
    retry: () => void (hasNextPage ? fetchNextPage() : refetch()),
  }
}

export function AgoraPinnedEvents() {
  const {currentAccount, ninthBoard, partyBoard, regionBoards} =
    useAgoraCommunities()
  if (!currentAccount) return null
  return (
    <PinnedEvents
      communities={[ninthBoard, partyBoard, ...regionBoards].filter(
        (board): board is CommunityBoardView => Boolean(board),
      )}
    />
  )
}

export function OfficialThreads({
  scope,
}: {
  scope: 'ninth' | 'region' | 'party'
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const {
    currentAccount,
    affiliationsLoading,
    civicHome,
    ninth,
    ninthBoard,
    party,
    partyBoard,
    regionBoards,
    loadingBoards,
    isError,
    retry,
  } = useAgoraCommunities()
  const affiliationBoard = scope === 'party' ? partyBoard : ninthBoard
  const communities =
    scope === 'region'
      ? regionBoards
      : affiliationBoard
        ? [affiliationBoard]
        : []
  const selectedName =
    scope === 'region'
      ? civicHome
      : scope === 'party'
        ? party?.name
        : ninth?.name
  const chooseAffiliationLabel =
    scope === 'party' ? l`Choose your party` : l`Choose your 9th`
  const awaitingVotes = useAwaitingVotes(communities)
  const awaitingPollUris = new Set(awaitingVotes.map(vote => vote.pollUri))

  if (!currentAccount) {
    return (
      <Text style={[a.p_lg, t.atoms.text_contrast_medium]}>
        <Trans>Sign in to see your official threads.</Trans>
      </Text>
    )
  }
  if (isError) {
    return (
      <View style={a.p_lg}>
        <Retry message={l`Could not load your communities.`} onPress={retry} />
      </View>
    )
  }

  return (
    <View>
      {scope === 'region' ? (
        <View style={[a.px_lg, a.py_md, a.align_start]}>
          <CivicHomePicker civicHome={civicHome} />
        </View>
      ) : null}
      {awaitingVotes.length ? (
        <View style={a.p_md}>
          <AwaitingVotes votes={awaitingVotes} />
        </View>
      ) : null}
      {(scope !== 'region' && affiliationsLoading) ||
      (!communities.length && loadingBoards && selectedName) ? (
        <View style={a.p_lg}>
          <Loader />
        </View>
      ) : communities.length ? (
        communities.map(community => (
          <ThreadList
            key={community.uri}
            community={community}
            awaitingPollUris={awaitingPollUris}
          />
        ))
      ) : (
        <View style={[a.p_lg, a.gap_md, a.align_start]}>
          <Text style={t.atoms.text_contrast_medium}>
            {selectedName ? (
              <Trans>
                No official threads are available for {selectedName} yet.
              </Trans>
            ) : scope === 'region' ? (
              <Trans>Choose your civic home to see its official threads.</Trans>
            ) : scope === 'party' ? (
              <Trans>Choose your party to see its official threads.</Trans>
            ) : (
              <Trans>Choose your 9th to see its official threads.</Trans>
            )}
          </Text>
          {!selectedName && scope !== 'region' ? (
            <Link
              to="/my-affiliations"
              label={chooseAffiliationLabel}
              size="small"
              color="secondary">
              <ButtonText>{chooseAffiliationLabel}</ButtonText>
            </Link>
          ) : null}
        </View>
      )}
    </View>
  )
}

function CivicHomePicker({civicHome}: {civicHome?: string}) {
  const {t: l} = useLingui()
  const t = useTheme()
  const control = Dialog.useDialogControl()
  const setCivicHome = useSetCivicHomeState()
  const label = civicHome
    ? l`Change region from ${civicHome}`
    : l`Choose region`
  return (
    <>
      <Button
        label={label}
        size="small"
        color="secondary"
        onPress={control.open}>
        <ButtonText>{civicHome ?? l`Choose region`}</ButtonText>
        <ChevronDown size="xs" style={t.atoms.text_contrast_medium} />
      </Button>
      <Dialog.Outer control={control}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={l`Choose region`}>
          <H2 style={a.mb_md}>
            <Trans>Choose region</Trans>
          </H2>
          <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
            {MEXICAN_STATES.filter(state => state !== 'All').map(state => (
              <Button
                key={state}
                label={state}
                size="small"
                color={state === civicHome ? 'primary' : 'secondary'}
                accessibilityState={{selected: state === civicHome}}
                onPress={() => control.close(() => setCivicHome(state))}>
                <ButtonText>{state}</ButtonText>
              </Button>
            ))}
          </View>
        </Dialog.ScrollableInner>
      </Dialog.Outer>
    </>
  )
}

function ThreadList({
  community,
  awaitingPollUris,
}: {
  community: CommunityBoardView
  /** Polls the viewer can still vote in; their cards lead with Vote. */
  awaitingPollUris: Set<string>
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const navigation = useNavigation<PlatformNavigationProp>()
  const params = {
    communityUri: community.uri,
    communityName: community.name,
    communityId: community.communityId,
  }
  const {canOrganize} = useCommunityOrganizers(params)
  const pages = useCommunityWikiPagesQuery(params)
  const pollControl = Dialog.useDialogControl()
  const [pollPage, setPollPage] = useState<CommunityWikiPageView>()
  useEffect(() => {
    if (pollPage) pollControl.open()
  }, [pollPage, pollControl])
  const [publishedPolls, setPublishedPolls] = useState<Record<string, string>>(
    {},
  )
  const threads = (pages.data ?? []).filter(isOfficialThread)

  return (
    <View>
      <View
        style={[
          a.flex_row,
          a.align_center,
          a.justify_between,
          a.gap_sm,
          a.px_lg,
          a.py_md,
        ]}>
        <H3 style={[a.flex_1, a.text_md, a.font_semi_bold]} emoji>
          {community.name}
        </H3>
        {canOrganize ? (
          <Button
            label={l`Pin a discussion`}
            size="small"
            color="primary_subtle"
            onPress={() =>
              navigation.navigate('CommunityWikiPage', {
                ...params,
                kind: 'megathread',
                officialThread: true,
              })
            }>
            <ButtonText>
              <Trans>Pin a discussion</Trans>
            </ButtonText>
          </Button>
        ) : null}
      </View>
      {pages.isLoading ? (
        <View style={[a.p_lg, a.align_center]}>
          <Loader />
        </View>
      ) : pages.isError ? (
        <View style={a.p_lg}>
          <Retry
            message={l`Could not load official threads.`}
            onPress={() => void pages.refetch()}
          />
        </View>
      ) : threads.length === 0 ? (
        <Text style={[a.p_lg, t.atoms.text_contrast_medium]}>
          <Trans>No discussions have been pinned here yet.</Trans>
        </Text>
      ) : (
        threads.map(page => {
          const {uri, record} = page
          const pollUri = record.pollUri ?? publishedPolls[record.slug]
          const awaitingVote = Boolean(pollUri && awaitingPollUris.has(pollUri))
          const discussionPath =
            record.threadUri && postUriToRelativePath(record.threadUri)
          const eventUrl = findAtmoEventUrl(record.body)
          const context = (
            eventUrl ? record.body.replace(eventUrl, '') : record.body
          ).trim()
          return (
            <View
              key={uri}
              style={[
                a.border_t,
                a.overflow_hidden,
                t.atoms.border_contrast_low,
              ]}>
              <View style={[a.p_lg, a.gap_md]}>
                <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                  <Button
                    onPress={() =>
                      navigation.navigate('AgoraThread', {
                        ...params,
                        slug: record.slug,
                      })
                    }
                    label={record.title}
                    shape="rectangular"
                    variant="ghost"
                    style={[
                      a.flex_1,
                      a.flex_row,
                      a.align_center,
                      a.gap_sm,
                      a.p_0,
                    ]}>
                    <PinIcon size="sm" style={t.atoms.text_contrast_medium} />
                    <H3 style={[a.flex_1, a.text_lg, a.font_semi_bold]} emoji>
                      {record.title}
                    </H3>
                  </Button>
                  {canOrganize ? (
                    <Menu.Root>
                      <Menu.Trigger
                        label={l`Organizer actions for ${record.title}`}>
                        {({props}) => (
                          <Button
                            {...props}
                            label={props.accessibilityLabel}
                            size="small"
                            color="secondary"
                            shape="round"
                            variant="ghost">
                            <ButtonIcon icon={DotsIcon} size="md" />
                          </Button>
                        )}
                      </Menu.Trigger>
                      <Menu.Outer>
                        <Menu.Group>
                          {pollUri ? null : (
                            <Menu.Item
                              label={l`Add a poll`}
                              onPress={() => setPollPage(page)}>
                              <Menu.ItemText>
                                <Trans>Add a poll</Trans>
                              </Menu.ItemText>
                            </Menu.Item>
                          )}
                          <Menu.Item
                            label={l`Manage pin`}
                            onPress={() =>
                              navigation.navigate('CommunityWikiPage', {
                                ...params,
                                slug: record.slug,
                              })
                            }>
                            <Menu.ItemText>
                              <Trans>Manage pin</Trans>
                            </Menu.ItemText>
                          </Menu.Item>
                        </Menu.Group>
                      </Menu.Outer>
                    </Menu.Root>
                  ) : null}
                </View>
                {context ? (
                  <Text
                    emoji
                    numberOfLines={4}
                    style={[a.text_md, a.leading_snug]}>
                    {context}
                  </Text>
                ) : null}
                <OfficialThreadEvent uri={eventUrl} />
                {discussionPath || pollUri ? (
                  <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
                    {discussionPath ? (
                      <Link
                        to={discussionPath}
                        label={l`Open discussion and replies`}
                        size="small"
                        color="secondary">
                        <ButtonText>
                          <Trans>Open discussion</Trans>
                        </ButtonText>
                      </Link>
                    ) : null}
                    {pollUri ? (
                      <Button
                        label={
                          awaitingVote
                            ? l`Vote on ${record.title}`
                            : l`Open poll`
                        }
                        size="small"
                        color={awaitingVote ? 'primary' : 'primary_subtle'}
                        onPress={() =>
                          navigation.navigate('CabildeoDetail', {
                            cabildeoUri: pollUri,
                          })
                        }>
                        <ButtonText>
                          {awaitingVote ? (
                            <Trans>Vote</Trans>
                          ) : (
                            <Trans>Open poll</Trans>
                          )}
                        </ButtonText>
                      </Button>
                    ) : null}
                  </View>
                ) : null}
              </View>
              {pollUri ? (
                <OfficialThreadPollSummary
                  key={pollUri}
                  uri={pollUri}
                  communityUri={community.uri}
                  slug={record.slug}
                  canOrganize={canOrganize}
                />
              ) : null}
            </View>
          )
        })
      )}
      {canOrganize && pollPage ? (
        <OfficialThreadPollDialog
          key={pollPage.uri}
          control={pollControl}
          page={pollPage}
          onClose={() => setPollPage(undefined)}
          onPublished={pollUri =>
            setPublishedPolls(previous => ({
              ...previous,
              [pollPage.record.slug]: pollUri,
            }))
          }
        />
      ) : null}
    </View>
  )
}

function Retry({message, onPress}: {message: string; onPress: () => void}) {
  const {t: l} = useLingui()
  return (
    <View style={[a.gap_sm, a.align_start]}>
      <Text>{message}</Text>
      <Button label={l`Retry`} size="small" color="secondary" onPress={onPress}>
        <ButtonText>
          <Trans>Retry</Trans>
        </ButtonText>
      </Button>
    </View>
  )
}
