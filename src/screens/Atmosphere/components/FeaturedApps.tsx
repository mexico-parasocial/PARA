import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {type AtmosphereAppCardData} from '#/screens/Atmosphere/data/exploreData'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {Text} from '#/components/Typography'
import {AppCard} from './AppCard'

export function FeaturedApps({
  apps,
  onPressSeeMore,
}: {
  apps: AtmosphereAppCardData[]
  onPressSeeMore?: () => void
}) {
  const {t: l} = useLingui()
  if (!apps.length) return null

  return (
    <View style={[a.gap_md]}>
      <Text accessibilityRole="header" style={[a.text_lg, a.font_semi_bold]}>
        <Trans>Apps on the Atmosphere</Trans>
      </Text>
      <View style={[a.gap_md]}>
        {apps.map(app => (
          <AppCard key={app.id} app={app} />
        ))}
      </View>
      {onPressSeeMore ? (
        <Button label={l`See more apps`} onPress={onPressSeeMore}>
          <ButtonText>
            <Trans>See more apps</Trans>
          </ButtonText>
        </Button>
      ) : null}
    </View>
  )
}
