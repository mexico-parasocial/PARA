import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'
import {useQueries} from '@tanstack/react-query'

import {
  ATMO_EVENT_COLLECTION,
  findAtmoEventUrl,
  parseAtmoEventUrl,
} from '#/lib/api/atmo-events'
import {type PlatformNavigationProp} from '#/lib/routes/types'
import {useAtmoEventQuery} from '#/state/queries/atmo-events'
import {
  communityWikiPagesQueryOptions,
  type CommunityWikiPageView,
} from '#/state/queries/community-activities'
import {type CommunityBoardView} from '#/state/queries/community-boards'
import {useAgent} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Button} from '#/components/Button'
import {Calendar_Stroke2_Corner0_Rounded as CalendarIcon} from '#/components/icons/Calendar'
import {ChevronRight_Stroke2_Corner0_Rounded as ChevronRight} from '#/components/icons/Chevron'
import {H2, Text} from '#/components/Typography'
import {isOfficialThread} from '../voteQueue'

type EventRef = NonNullable<ReturnType<typeof parseAtmoEventUrl>>

/**
 * Events linked from the pinned discussions of the given communities, in pin
 * order. Each row opens its official thread, where the RSVP controls are.
 * Renders nothing when no pinned discussion links an event.
 */
export function PinnedEvents({
  communities,
}: {
  communities: CommunityBoardView[]
}) {
  const t = useTheme()
  const agent = useAgent()
  const pages = useQueries({
    queries: communities.map(community =>
      communityWikiPagesQueryOptions(agent, community.uri),
    ),
  })
  const seen = new Set<string>()
  const events = communities.flatMap((community, index) =>
    (pages[index]?.data ?? []).filter(isOfficialThread).flatMap(thread => {
      const url = findAtmoEventUrl(thread.record.body)
      const ref = url ? parseAtmoEventUrl(url) : undefined
      if (!url || !ref || seen.has(url)) return []
      seen.add(url)
      return [{community, thread, url, ref}]
    }),
  )

  if (events.length === 0) return null

  return (
    <View
      testID="agoraPinnedEvents"
      style={[
        a.rounded_xl,
        a.border,
        a.overflow_hidden,
        t.atoms.border_contrast_low,
      ]}>
      <View style={[a.flex_row, a.align_center, a.gap_sm, a.p_md]}>
        <CalendarIcon size="md" style={t.atoms.text_contrast_medium} />
        <H2 style={[a.text_lg, a.font_bold]}>
          <Trans>Pinned events</Trans>
        </H2>
      </View>
      {events.map(({community, thread, url, ref}) => (
        <PinnedEventRow
          key={url}
          community={community}
          thread={thread}
          eventRef={ref}
        />
      ))}
    </View>
  )
}

function PinnedEventRow({
  community,
  thread,
  eventRef,
}: {
  community: CommunityBoardView
  thread: CommunityWikiPageView
  eventRef: EventRef
}) {
  const t = useTheme()
  const {t: l, i18n} = useLingui()
  const navigation = useNavigation<PlatformNavigationProp>()
  const {data: event} = useAtmoEventQuery(eventRef.actor, eventRef.rkey)

  // Until the event resolves (or if atmo.rsvp cannot be reached) the row
  // still names the pinned discussion, so the event is never hidden.
  const title = event?.name ?? thread.record.title
  const cancelled = event?.status === `${ATMO_EVENT_COLLECTION}#cancelled`
  const ended =
    !!event && (event.endsAt ?? event.startsAt ?? Infinity) <= Date.now()
  const when = !event
    ? undefined
    : cancelled
      ? l`Cancelled`
      : ended
        ? l`Ended`
        : event.startsAt === undefined
          ? l`Date to be announced`
          : i18n.date(event.startsAt, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })

  return (
    <Button
      label={l`Open event: ${title}`}
      shape="rectangular"
      variant="ghost"
      onPress={() =>
        navigation.navigate('AgoraThread', {
          communityUri: community.uri,
          communityName: community.name,
          communityId: community.communityId,
          slug: thread.record.slug,
        })
      }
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
          {title}
        </Text>
        {when ? (
          <Text
            style={[
              a.text_sm,
              cancelled || ended ? t.atoms.text_contrast_medium : t.atoms.text,
            ]}>
            {when}
          </Text>
        ) : null}
        <Text
          emoji
          numberOfLines={1}
          style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {[event?.location, community.name].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <ChevronRight size="sm" style={t.atoms.text_contrast_medium} />
    </Button>
  )
}
