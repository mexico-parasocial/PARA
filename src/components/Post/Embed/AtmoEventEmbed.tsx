import {type StyleProp, View, type ViewStyle} from 'react-native'
import {plural} from '@lingui/core/macro'
import {Trans, useLingui} from '@lingui/react/macro'

import {ATMO_EVENT_COLLECTION, parseAtmoEventUrl} from '#/lib/api/atmo-events'
import {useAtmoEventQuery, useAtmoRsvp} from '#/state/queries/atmo-events'
import {useRequireAuth, useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {type app} from '#/lexicons'
import {ExternalEmbed} from './ExternalEmbed'

type Props = {
  view: app.bsky.embed.external.ViewExternal
  onEmbedInteractionCallback?: () => void
  style?: StyleProp<ViewStyle>
}

export function AtmoEventEmbed({
  view,
  onEmbedInteractionCallback,
  style,
}: Props) {
  const ref = parseAtmoEventUrl(view.uri)
  if (!ref)
    return (
      <ExternalEmbed
        link={view}
        onOpen={onEmbedInteractionCallback}
        style={style}
      />
    )
  return (
    <ResolvedAtmoEventEmbed
      view={view}
      onEmbedInteractionCallback={onEmbedInteractionCallback}
      style={style}
      {...ref}
    />
  )
}

function ResolvedAtmoEventEmbed({
  actor,
  rkey,
  view,
  onEmbedInteractionCallback,
  style,
}: Props & NonNullable<ReturnType<typeof parseAtmoEventUrl>>) {
  const {data: event, isError} = useAtmoEventQuery(actor, rkey)
  const {currentAccount} = useSession()
  const t = useTheme()
  const {t: l, i18n} = useLingui()

  if (!event || isError) {
    return (
      <ExternalEmbed
        link={view}
        onOpen={onEmbedInteractionCallback}
        style={style}
      />
    )
  }

  const cancelled = event.status === `${ATMO_EVENT_COLLECTION}#cancelled`
  const ended = (event.endsAt ?? event.startsAt ?? Infinity) <= Date.now()
  const date =
    event.startsAt === undefined
      ? l`Date to be announced`
      : i18n.date(event.startsAt, {
          weekday: 'short',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
        })
  const mode =
    event.mode === `${ATMO_EVENT_COLLECTION}#virtual`
      ? l`Online`
      : event.mode === `${ATMO_EVENT_COLLECTION}#hybrid`
        ? l`Hybrid`
        : undefined

  return (
    <View style={[a.rounded_md, a.border, t.atoms.border_contrast_low, style]}>
      <Link
        to={view.uri}
        shouldProxy
        label={l`Open ${event.name} on atmo.rsvp`}
        onPress={onEmbedInteractionCallback}
        style={[a.flex_col, a.align_start, a.p_md, a.gap_xs]}>
        <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
          {actor.startsWith('did:') ? 'atmo.rsvp' : `@${actor} · atmo.rsvp`}
        </Text>
        <Text emoji style={[a.text_lg, a.font_bold]} numberOfLines={3}>
          {event.name}
        </Text>
        <Text style={a.text_md}>{date}</Text>
        {Boolean(event.location || mode) && (
          <Text emoji style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {[mode, event.location].filter(Boolean).join(' · ')}
          </Text>
        )}
        {cancelled && (
          <Text>
            <Trans>Cancelled</Trans>
          </Text>
        )}
        {event.goingCount !== undefined && (
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {plural(event.goingCount, {
              one: '# person going',
              other: '# people going',
            })}
          </Text>
        )}
      </Link>
      <AtmoRsvpControls
        key={`${currentAccount?.did}:${event.uri}`}
        event={event}
        closed={cancelled || ended}
      />
    </View>
  )
}

function AtmoRsvpControls({
  event,
  closed,
}: {
  event: NonNullable<ReturnType<typeof useAtmoEventQuery>['data']>
  closed: boolean
}) {
  const {t: l} = useLingui()
  const t = useTheme()
  const requireAuth = useRequireAuth()
  const {did, viewer, current, status, pending, mutation} = useAtmoRsvp(event)
  const options = [
    {value: 'going', label: l`Going`},
    {value: 'interested', label: l`Interested`},
    {value: 'notgoing', label: l`Not going`},
  ] as const

  if (closed && !current) return null
  if (!did) {
    return (
      <View style={[a.px_md, a.pb_md, a.align_start]}>
        <Button
          size="small"
          color="secondary"
          label={l`Sign in to RSVP`}
          onPress={e => {
            e.stopPropagation()
            requireAuth(() => {})
          }}>
          <ButtonText>
            <Trans>Sign in to RSVP</Trans>
          </ButtonText>
        </Button>
      </View>
    )
  }

  return (
    <View style={[a.px_md, a.pb_md, a.gap_sm]}>
      <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
        {!closed &&
          options.map(({value, label}) => (
            <Button
              key={value}
              size="small"
              color={status === value ? 'primary' : 'secondary'}
              label={label}
              accessibilityState={{selected: status === value}}
              disabled={pending || !viewer.isSuccess || status === value}
              onPress={e => {
                e.stopPropagation()
                mutation.mutate(value)
              }}>
              <ButtonText>{label}</ButtonText>
            </Button>
          ))}
        {current && (
          <Button
            size="small"
            color="secondary"
            label={l`Remove RSVP`}
            disabled={pending || !viewer.isSuccess}
            onPress={e => {
              e.stopPropagation()
              mutation.mutate(null)
            }}>
            <ButtonText>
              <Trans>Remove RSVP</Trans>
            </ButtonText>
          </Button>
        )}
        {viewer.isError && (
          <Button
            size="small"
            color="secondary"
            label={l`Retry loading your RSVP`}
            onPress={e => {
              e.stopPropagation()
              void viewer.refetch()
            }}>
            <ButtonText>
              <Trans>Retry loading your RSVP</Trans>
            </ButtonText>
          </Button>
        )}
      </View>
      <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
        <Trans>RSVPs are public.</Trans>
      </Text>
      {mutation.isError && (
        <Text accessibilityRole="alert">
          <Trans>Couldn’t update your RSVP. Try again.</Trans>
        </Text>
      )}
    </View>
  )
}
