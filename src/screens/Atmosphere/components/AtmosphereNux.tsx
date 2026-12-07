import {useEffect} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useIsMutating} from '@tanstack/react-query'

import {HITSLOP_10} from '#/lib/constants'
import {Nux, useNux, useSaveNux} from '#/state/queries/nuxs'
import {usePdsClient, useSession} from '#/state/session'
import {atoms as a, tokens} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {GradientFill} from '#/components/GradientFill'
import {TimesLarge_Stroke2_Corner0_Rounded as XIcon} from '#/components/icons/TimesLarge'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'
import {useAnalytics} from '#/analytics'
import {AboutAtmosphereDialog} from './AboutAtmosphereDialog'

export function AtmosphereNux({active = true}: {active?: boolean}) {
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const {hasSession} = useSession()
  const client = usePdsClient()
  const learnControl = Dialog.useDialogControl()
  const {nux, status} = useNux(Nux.AtmosphereNux)
  const {mutate: save} = useSaveNux()
  const isSaving =
    useIsMutating({
      mutationKey: ['saveNux', client.did],
      predicate: mutation =>
        (mutation.state.variables as {id?: string} | undefined)?.id ===
        Nux.AtmosphereNux,
    }) > 0
  const visible =
    hasSession && status === 'ready' && !isSaving && !nux?.completed

  useEffect(() => {
    if (visible && active) ax.metric('atmosphere:nux:impression', {})
  }, [ax, visible, active])

  if (!visible) return null

  const dismiss = () => {
    save(
      {id: Nux.AtmosphereNux, completed: true, data: undefined},
      {
        onSuccess: () => ax.metric('atmosphere:nux:bannerDismissed', {}),
        onError: () =>
          Toast.show(l`Could not dismiss the banner. Try again.`, {
            type: 'error',
          }),
      },
    )
  }

  return (
    <View style={a.pb_md}>
      <View
        style={[
          a.w_full,
          a.relative,
          a.rounded_md,
          a.overflow_hidden,
          {minHeight: 200},
        ]}>
        <GradientFill gradient={tokens.gradients.sky} />
        <View
          style={[a.flex_1, a.justify_end, a.align_start, a.p_lg, a.gap_xs]}>
          <Text
            emoji
            style={[a.text_lg, a.font_bold, {color: 'white'}]}
            numberOfLines={2}>
            <Trans>Discover the Atmosphere</Trans>
          </Text>
          <Text
            emoji
            style={[a.text_sm, a.leading_snug, {color: 'white', maxWidth: 260}]}
            numberOfLines={4}>
            <Trans>
              Bluesky is part of a growing network of hundreds of social apps.
              Your account unlocks them all.
            </Trans>
          </Text>
          <Button
            label={l`Learn more`}
            size="small"
            color="secondary_inverted"
            onPress={() => {
              ax.metric('atmosphere:nux:learnMore', {})
              learnControl.open()
            }}>
            <ButtonText>
              <Trans>Learn more</Trans>
            </ButtonText>
          </Button>
        </View>
        <Button
          label={l`Dismiss Discover the Atmosphere banner`}
          accessibilityHint={l`Hides this banner from Atmosphere`}
          hitSlop={HITSLOP_10}
          testID="atmosphereNuxDismiss"
          onPress={dismiss}
          color="secondary_inverted"
          shape="round"
          size="tiny"
          style={[
            a.absolute,
            a.align_center,
            a.justify_center,
            {top: a.p_md.padding, right: a.p_md.padding},
          ]}>
          <ButtonIcon icon={XIcon} size="sm" />
        </Button>
      </View>
      <AboutAtmosphereDialog control={learnControl} />
    </View>
  )
}
