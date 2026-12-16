import {useContext} from 'react'
import {View} from 'react-native'
import {Image} from 'expo-image'
import {LinearGradient} from 'expo-linear-gradient'
import {Trans, useLingui} from '@lingui/react/macro'

import {type AtmosphereAppCardData} from '#/screens/Atmosphere/data/exploreData'
import {AtmosphereMetricsContext} from '#/screens/Atmosphere/metrics'
import {atoms as a, utils} from '#/alf'
import * as Dialog from '#/components/Dialog'
import {isModifiedClickEvent, Link} from '#/components/Link'
import {Text} from '#/components/Typography'

export function AppCard({app}: {app: AtmosphereAppCardData}) {
  const metric = useContext(AtmosphereMetricsContext)
  const {t: l} = useLingui()
  const control = Dialog.useDialogControl()
  const hasWebsite = app.href.startsWith('https://')
  function logPress(
    destination:
      'appDialog' | 'external' | 'appStore' | 'googlePlay' | 'profile',
  ) {
    metric?.('atmosphere:app:press', {
      appProfileDid: app.profile?.did,
      appUrl: app.href,
      destination,
    })
  }

  return (
    <View
      style={[
        a.w_full,
        a.relative,
        a.rounded_xl,
        a.overflow_hidden,
        {backgroundColor: app.overlayColor},
      ]}>
      {app.backgroundImage ? (
        <Image
          source={app.backgroundImage}
          contentFit="cover"
          style={[a.absolute, {top: 0, right: 0, bottom: 0, width: 96}]}
          accessible={false}
        />
      ) : undefined}
      {app.overlayColor ? (
        <LinearGradient
          colors={[
            utils.alpha(app.overlayColor, 1),
            utils.alpha(app.overlayColor, 0),
          ]}
          start={{x: 0, y: 0.5}}
          end={{x: 1, y: 0.5}}
          style={[a.absolute, {top: 0, right: 0, bottom: 0, width: 96}]}
          pointerEvents="none"
        />
      ) : undefined}
      <Link
        to={app.href}
        onPress={event => {
          if (!isModifiedClickEvent(event)) {
            logPress('appDialog')
            event.preventDefault()
            control.open()
            return false
          }
          logPress('external')
        }}
        label={l`About ${app.title}`}
        accessibilityHint=""
        style={[a.w_full]}>
        <View
          style={[
            a.flex_row,
            a.w_full,
            a.align_center,
            a.gap_md,
            a.py_md,
            {paddingLeft: 24, paddingRight: 96},
          ]}>
          {app.logo ? (
            <Image
              source={app.logo}
              contentFit="cover"
              style={[a.rounded_md, {width: 44, height: 44}]}
              accessible={false}
            />
          ) : undefined}
          <View style={[a.flex_1, a.gap_2xs]}>
            <Text
              emoji
              style={[a.text_md, a.font_semi_bold, {color: app.textColor}]}
              numberOfLines={1}>
              {app.title}
            </Text>
            {app.description ? (
              <Text
                emoji
                style={[a.text_sm, a.leading_snug, {color: app.textColor}]}
                numberOfLines={2}>
                {app.description}
              </Text>
            ) : undefined}
          </View>
        </View>
      </Link>
      <Dialog.Outer control={control}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={app.title}>
          <View style={[a.gap_md]}>
            <Text style={[a.text_xl, a.font_bold]}>{app.title}</Text>
            {app.description ? <Text>{app.description}</Text> : null}
            {hasWebsite ? (
              <Link
                to={app.href}
                label={l`Open ${app.title}`}
                onPress={() => logPress('external')}
                preferNativeApp>
                <Text>
                  <Trans>Open website</Trans>
                </Text>
              </Link>
            ) : null}
            {app.appStoreUrl?.startsWith('https://') ? (
              <Link
                to={app.appStoreUrl}
                label={l`Open App Store listing`}
                onPress={() => logPress('appStore')}
                preferNativeApp>
                <Text>
                  <Trans>App Store</Trans>
                </Text>
              </Link>
            ) : null}
            {app.googlePlayUrl?.startsWith('https://') ? (
              <Link
                to={app.googlePlayUrl}
                label={l`Open Google Play listing`}
                onPress={() => logPress('googlePlay')}
                preferNativeApp>
                <Text>
                  <Trans>Google Play</Trans>
                </Text>
              </Link>
            ) : null}
            {app.profile ? (
              <Link
                to={{screen: 'Profile', params: {name: app.profile.did}}}
                label={l`View profile for ${app.title}`}
                onPress={() => {
                  logPress('profile')
                  control.close()
                }}>
                <Text>
                  <Trans>View profile</Trans>
                </Text>
              </Link>
            ) : null}
          </View>
          <Dialog.Close />
        </Dialog.ScrollableInner>
      </Dialog.Outer>
    </View>
  )
}
