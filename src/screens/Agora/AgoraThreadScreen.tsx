import {useEffect, useState} from 'react'
import {ScrollView, View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {findAtmoEventUrl} from '#/lib/api/atmo-events'
import {type CabildeoView} from '#/lib/cabildeo-client'
import {
  type CommonNavigatorParams,
  type NativeStackScreenProps,
} from '#/lib/routes/types'
import {postUriToRelativePath} from '#/lib/strings/url-helpers'
import {useCabildeoQuery} from '#/state/queries/cabildeo'
import {
  type CommunityWikiPageView,
  useCommunityOrganizers,
  useCommunityWikiPagesQuery,
} from '#/state/queries/community-activities'
import {useConclusionQuery} from '#/state/queries/conclusion'
import {useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import {H1, H2, Text} from '#/components/Typography'
import {OfficialThreadEvent} from './components/OfficialThreadEvent'
import {OfficialThreadPollDialog} from './components/OfficialThreadPollDialog'
import {OfficialThreadPollSummary} from './components/OfficialThreadPollSummary'
import {ThreadStageStepper} from './components/ThreadStageStepper'
import {
  getThreadHistory,
  getThreadStage,
  selectThreadOutcomes,
  type ThreadHistoryKind,
} from './threadStage'
import {isOfficialThread} from './voteQueue'

type Props = NativeStackScreenProps<CommonNavigatorParams, 'AgoraThread'>

export function AgoraThreadScreen({route, navigation}: Props) {
  const {t: l} = useLingui()
  const t = useTheme()
  const {communityUri, communityName, communityId, slug} = route.params
  const {canOrganize} = useCommunityOrganizers({
    communityUri,
    communityName,
    communityId,
  })
  const pages = useCommunityWikiPagesQuery({communityUri})
  const page = pages.data?.find(item => item.record.slug === slug)

  return (
    <Layout.Screen testID="agoraThreadScreen">
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            <Trans>Official thread</Trans>
          </Layout.Header.TitleText>
          <Layout.Header.SubtitleText>
            {communityName}
          </Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot>
          {canOrganize && page ? (
            <Button
              label={l`Manage pin`}
              size="small"
              color="secondary"
              onPress={() =>
                navigation.navigate('CommunityWikiPage', {
                  communityUri,
                  communityName,
                  communityId,
                  slug,
                })
              }>
              <ButtonText>
                <Trans>Manage</Trans>
              </ButtonText>
            </Button>
          ) : null}
        </Layout.Header.Slot>
      </Layout.Header.Outer>

      <Layout.Center style={a.flex_1}>
        <ScrollView
          style={a.flex_1}
          contentContainerStyle={[a.p_lg, {paddingBottom: 100}]}>
          {pages.isLoading ? (
            <View style={[a.p_lg, a.align_center]}>
              <Loader size="lg" />
            </View>
          ) : pages.isError ? (
            <View style={[a.gap_sm, a.align_start]}>
              <Text style={a.text_md}>
                <Trans>Could not load this thread.</Trans>
              </Text>
              <Button
                label={l`Retry`}
                size="small"
                color="secondary"
                onPress={() => void pages.refetch()}>
                <ButtonText>
                  <Trans>Retry</Trans>
                </ButtonText>
              </Button>
            </View>
          ) : page && isOfficialThread(page) ? (
            <ThreadContent
              key={`${communityUri}/${slug}`}
              page={page}
              canOrganize={canOrganize}
              refreshPin={pages.refetch}
            />
          ) : (
            <Text style={[a.text_md, t.atoms.text_contrast_medium]}>
              <Trans>This discussion is no longer pinned.</Trans>
            </Text>
          )}
        </ScrollView>
      </Layout.Center>
    </Layout.Screen>
  )
}

function ThreadContent({
  page,
  canOrganize,
  refreshPin,
}: {
  page: CommunityWikiPageView
  canOrganize: boolean
  refreshPin: () => Promise<unknown>
}) {
  const t = useTheme()
  const {t: l, i18n} = useLingui()
  const {currentAccount} = useSession()
  const {record} = page
  // The AppView only serves the current pin when its author is still a steward.
  const isPinAuthor = page.authorDid === currentAccount?.did
  const canPublishOutcome = canOrganize || isPinAuthor
  const pollControl = Dialog.useDialogControl()
  const [pollForm, setPollForm] = useState<{
    page: CommunityWikiPageView
    revision?: CabildeoView
  }>()
  const [published, setPublished] = useState<{uri: string; sourceCid: string}>()
  const indexing = published?.sourceCid === page.cid
  const pollUri = indexing ? published.uri : record.pollUri
  const previousPollUris = Array.from(
    new Set([
      ...(record.previousPollUris ?? []),
      ...(indexing && record.pollUri ? [record.pollUri] : []),
    ]),
  ).filter(uri => uri !== pollUri)

  const {data: poll, refetch: refreshPoll} = useCabildeoQuery(pollUri, {
    trackVoting: true,
  })
  useEffect(() => {
    if (!indexing) return
    // Each read can lag behind the successful repo write.
    const timer = setInterval(() => {
      void refreshPin()
      void refreshPoll()
    }, 1500)
    const timeout = setTimeout(() => clearInterval(timer), 30_000)
    return () => {
      clearInterval(timer)
      clearTimeout(timeout)
    }
  }, [indexing, refreshPin, refreshPoll])
  const {data: conclusion} = useConclusionQuery(pollUri, {
    enabled: poll?.phase === 'resolved',
  })
  const outcomes = selectThreadOutcomes(record, [
    conclusion?.conclusion,
    ...(conclusion?.earlier ?? []),
  ])
  const stage = getThreadStage({
    poll,
    hasOutcome: outcomes.length > 0,
    now: Date.now(),
  })
  const history = getThreadHistory({record, poll, outcomes})
  const historyLabels: Record<ThreadHistoryKind, string> = {
    pinned: l`Discussion pinned`,
    votingOpened: l`Voting opened`,
    votingClosed: l`Voting closed`,
    outcomePublished: l`Outcome published`,
  }

  const canRevise =
    isPinAuthor &&
    poll?.phase === 'resolved' &&
    poll.minimumViewTier === 'public' &&
    !indexing

  function openPollForm() {
    setPollForm({page, revision: canRevise ? poll : undefined})
  }
  useEffect(() => {
    if (pollForm) pollControl.open()
  }, [pollForm, pollControl])

  const eventUrl = findAtmoEventUrl(record.body)
  const context = (
    eventUrl ? record.body.replace(eventUrl, '') : record.body
  ).trim()
  const discussionPath =
    record.threadUri && postUriToRelativePath(record.threadUri)
  const card = [
    a.rounded_xl,
    a.border,
    a.overflow_hidden,
    t.atoms.border_contrast_low,
  ]

  return (
    <View style={a.gap_xl}>
      <View style={a.gap_md}>
        <H1 emoji style={[a.text_2xl, a.font_bold, a.leading_snug]}>
          {record.title}
        </H1>
        {pollUri ? <ThreadStageStepper stage={stage} /> : null}
        {context ? (
          <Text emoji style={[a.text_md, a.leading_snug]}>
            {context}
          </Text>
        ) : null}
      </View>

      <OfficialThreadEvent uri={eventUrl} />

      {discussionPath ? (
        <View style={[card, a.p_md, a.gap_sm, a.align_start]}>
          <H2 style={[a.text_lg, a.font_bold]}>
            <Trans>Discussion</Trans>
          </H2>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            <Trans>
              Read the pinned discussion and add your reply. Replies are public.
            </Trans>
          </Text>
          <Link
            to={discussionPath}
            label={l`Open discussion and replies`}
            size="small"
            color={stage === 'discussion' ? 'primary' : 'secondary'}>
            <ButtonText>
              <Trans>Open discussion</Trans>
            </ButtonText>
          </Link>
        </View>
      ) : null}

      {pollUri ? (
        <View style={card}>
          <View style={[a.p_md, a.gap_sm, a.align_start]}>
            <H2 style={[a.text_lg, a.font_bold]}>
              {previousPollUris.length ? (
                <Trans>Round {previousPollUris.length + 1}</Trans>
              ) : (
                <Trans>Poll</Trans>
              )}
            </H2>
            <Link
              to={{screen: 'CabildeoDetail', params: {cabildeoUri: pollUri}}}
              label={
                stage === 'voting' ? l`Vote or see the poll` : l`Open poll`
              }
              size="small"
              color={stage === 'voting' ? 'primary' : 'primary_subtle'}>
              <ButtonText>
                {stage === 'voting' ? (
                  <Trans>Vote or see the poll</Trans>
                ) : (
                  <Trans>Open poll</Trans>
                )}
              </ButtonText>
            </Link>
            {canRevise ? (
              <Button
                label={l`Open a revised poll`}
                size="small"
                color="secondary"
                onPress={openPollForm}>
                <ButtonText>
                  <Trans>Open a revised poll</Trans>
                </ButtonText>
              </Button>
            ) : null}
          </View>
          <OfficialThreadPollSummary
            key={pollUri}
            uri={pollUri}
            communityUri={record.communityUri}
            slug={record.slug}
            canOrganize={canPublishOutcome}
            showRoundDetails
          />
        </View>
      ) : canPublishOutcome ? (
        <View style={[card, a.p_md, a.gap_sm, a.align_start]}>
          <H2 style={[a.text_lg, a.font_bold]}>
            <Trans>Poll</Trans>
          </H2>
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            <Trans>
              This thread has no poll. As an organizer you can add one.
            </Trans>
          </Text>
          <Button
            label={l`Add a poll`}
            size="small"
            color="primary_subtle"
            onPress={openPollForm}>
            <ButtonText>
              <Trans>Add a poll</Trans>
            </ButtonText>
          </Button>
        </View>
      ) : null}

      {pollForm ? (
        <OfficialThreadPollDialog
          control={pollControl}
          page={pollForm.page}
          revision={pollForm.revision}
          onClose={() => setPollForm(undefined)}
          onPublished={uri => setPublished({uri, sourceCid: pollForm.page.cid})}
        />
      ) : null}

      {previousPollUris.length ? (
        <View style={a.gap_md}>
          <H2 style={[a.text_lg, a.font_bold]}>
            <Trans>Earlier rounds</Trans>
          </H2>
          {previousPollUris.map((uri, index) => (
            <View key={uri} style={card}>
              <View style={[a.p_md, a.gap_sm, a.align_start]}>
                <Text style={a.font_semi_bold}>
                  <Trans>Round {index + 1}</Trans>
                </Text>
                <Link
                  to={{screen: 'CabildeoDetail', params: {cabildeoUri: uri}}}
                  label={l`Open round ${index + 1}`}
                  size="small"
                  color="secondary">
                  <ButtonText>
                    <Trans>Open poll</Trans>
                  </ButtonText>
                </Link>
              </View>
              <OfficialThreadPollSummary
                uri={uri}
                communityUri={record.communityUri}
                slug={record.slug}
                canOrganize={canPublishOutcome}
                showRoundDetails
              />
            </View>
          ))}
        </View>
      ) : null}

      {history.length ? (
        <View style={a.gap_sm}>
          <H2 style={[a.text_lg, a.font_bold]}>
            <Trans>History</Trans>
          </H2>
          <View style={card}>
            {history.map(({kind, date}, index) => (
              <View
                key={`${kind}-${date}`}
                style={[
                  a.flex_row,
                  a.align_center,
                  a.justify_between,
                  a.gap_md,
                  a.p_md,
                  index > 0 && a.border_t,
                  t.atoms.border_contrast_low,
                ]}>
                <Text style={[a.flex_1, a.text_md, a.font_semi_bold]}>
                  {historyLabels[kind]}
                </Text>
                <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
                  {i18n.date(new Date(date), {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}
