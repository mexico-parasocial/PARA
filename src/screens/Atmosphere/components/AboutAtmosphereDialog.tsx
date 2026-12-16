import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {atoms as a} from '#/alf'
import * as Dialog from '#/components/Dialog'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'

export function AboutAtmosphereDialog({
  control,
  firstActionTitle,
}: {
  control: Dialog.DialogControlProps
  firstActionTitle?: string
}) {
  const {t: l} = useLingui()
  return (
    <Dialog.Outer control={control}>
      <Dialog.Handle />
      <Dialog.ScrollableInner
        label={
          firstActionTitle
            ? l`Welcome to the Atmosphere!`
            : l`About the Atmosphere`
        }>
        <View style={a.gap_md}>
          <Text style={[a.text_lg, a.font_semi_bold]}>
            {firstActionTitle ? (
              <Trans>Welcome to the Atmosphere!</Trans>
            ) : (
              <Trans>About the Atmosphere</Trans>
            )}
          </Text>
          {firstActionTitle ? (
            <Text numberOfLines={2} style={a.font_semi_bold}>
              {firstActionTitle}
            </Text>
          ) : null}
          <Text>
            <Trans>
              The Atmosphere is a network of apps built on the AT Protocol. Use
              your account with apps for photos, articles, and livestreams.
            </Trans>
          </Text>
          <Link label={l`Learn about the AT Protocol`} to="https://atproto.com">
            <Text>
              <Trans>Learn about the AT Protocol</Trans>
            </Text>
          </Link>
        </View>
        <Dialog.Close />
      </Dialog.ScrollableInner>
    </Dialog.Outer>
  )
}
