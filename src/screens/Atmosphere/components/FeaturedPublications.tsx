import {View} from 'react-native'
import {useLingui} from '@lingui/react/macro'

import {type AtmospherePublicationCardData} from '#/screens/Atmosphere/data/exploreData'
import {atoms as a} from '#/alf'
import {ExploreSectionHeader} from './ExploreSectionHeader'
import {PublicationCard} from './PublicationCard'

export function FeaturedPublications({
  publications,
  tab,
}: {
  publications: AtmospherePublicationCardData[]
  tab?: 'activity' | 'explore'
}) {
  const {t: l} = useLingui()

  if (!publications.length) return null

  return (
    <View testID="atmospherePublicationsGallery" style={[a.gap_md]}>
      <ExploreSectionHeader title={l`Featured publications`} />
      {publications.slice(0, 5).map(publication => (
        <PublicationCard
          key={publication.id}
          publication={publication}
          tab={tab}
        />
      ))}
    </View>
  )
}
