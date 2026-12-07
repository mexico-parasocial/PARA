import {useEffect, useRef, useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useIsFocused} from '@react-navigation/native'

import {useAppState} from '#/lib/appState'

import {Pager, type PagerRef} from '#/view/com/pager/Pager'
import {TabBar} from '#/view/com/pager/TabBar'
import {NotFoundScreen} from '#/view/screens/NotFound'
import {atoms as a, web} from '#/alf'
import {BetaTag} from '#/components/BetaTag'
import {Button, ButtonIcon} from '#/components/Button'
import {useDialogControl} from '#/components/Dialog'
import {CircleInfo_Stroke2_Corner0_Rounded as InfoIcon} from '#/components/icons/Circle'
import * as Layout from '#/components/Layout'
import {useAnalytics} from '#/analytics'
import {AtmosphereActivityTab} from './Atmosphere/ActivityTab'
import {AtmosphereAppsTab} from './Atmosphere/AppsTab'
import {AtmosphereDiscoverTab} from './Atmosphere/DiscoverTab'
import {AtmosphereExploreTab} from './Atmosphere/ExploreTab'
import {AboutAtmosphereDialog} from './Atmosphere/components/AboutAtmosphereDialog'
import {AtmosphereMetricsContext} from './Atmosphere/metrics'

export function AtmosphereScreen() {
  const ax = useAnalytics()
  if (!ax.features.enabled(ax.features.AtmosphereExploreEnable)) {
    return <NotFoundScreen />
  }

  return <AtmosphereTabs />
}

function AtmosphereTabs() {
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const focused = useIsFocused()
  const foreground = useAppState() === 'active'
  const [index, setIndex] = useState(0)
  const pagerRef = useRef<PagerRef>(null)
  const aboutControl = useDialogControl()
  const tab =
    (['discover', 'activity', 'explore', 'apps'] as const)[index] ?? 'discover'
  const isActive = focused && foreground

  useEffect(() => {
    if (!focused || !foreground) return
    const startedAt = Date.now()
    ax.metric('atmosphere:tab:displayed', {tab})
    return () => {
      ax.metric('atmosphere:tab:duration', {
        tab,
        durationMs: Date.now() - startedAt,
      })
    }
  }, [ax, focused, foreground, tab])

  return (
    <Layout.Screen testID="atmosphereScreen">
      <Layout.Header.Outer noBottomBorder sticky={false}>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <View style={[a.w_full, a.align_center]}>
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              <Layout.Header.TitleText style={[a.text_center]}>
                <Trans>Atmosphere</Trans>
              </Layout.Header.TitleText>
              <BetaTag />
            </View>
          </View>
        </Layout.Header.Content>
        <Layout.Header.Slot>
          <Button
            label={l`About the Atmosphere`}
            variant="ghost"
            color="secondary"
            shape="round"
            size="small"
            onPress={() => aboutControl.open()}>
            <ButtonIcon icon={InfoIcon} />
          </Button>
        </Layout.Header.Slot>
      </Layout.Header.Outer>
      <Pager
        ref={pagerRef}
        testID="atmospherePager"
        onPageSelected={setIndex}
        renderTabBar={props => (
          <Layout.Center style={[a.z_10, web([a.sticky, {top: 0}])]}>
            <TabBar
              {...props}
              items={[l`Discover`, l`Following`, l`Explore`, l`Apps`]}
            />
          </Layout.Center>
        )}>
        <AtmosphereDiscoverTab
          active={isActive && tab === 'discover'}
          onPressExplore={() => pagerRef.current?.setPage(2)}
        />
        <AtmosphereActivityTab
          active={focused && foreground && tab === 'activity'}
        />
        <AtmosphereMetricsContext.Provider value={ax.metric}>
          <AtmosphereExploreTab
            active={isActive && tab === 'explore'}
            onPressSeeMoreApps={() => pagerRef.current?.setPage(3)}
          />
        </AtmosphereMetricsContext.Provider>
        <AtmosphereAppsTab active={isActive && tab === 'apps'} />
      </Pager>
      <AboutAtmosphereDialog control={aboutControl} />
    </Layout.Screen>
  )
}
