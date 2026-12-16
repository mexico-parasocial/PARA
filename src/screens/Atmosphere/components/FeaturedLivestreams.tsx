import {View} from 'react-native'
import {useLingui} from '@lingui/react/macro'

import {type AtmosphereLivestreamCardData} from '#/screens/Atmosphere/data/exploreData'
import {atoms as a} from '#/alf'
import {ExploreGallery} from './ExploreGallery'
import {ExploreSectionHeader} from './ExploreSectionHeader'
import {LivestreamCard} from './LivestreamCard'

const CARD_WIDTH = 214

export function FeaturedLivestreams({
  livestreams,
  liveNow = false,
}: {
  livestreams: AtmosphereLivestreamCardData[]
  liveNow?: boolean
}) {
  const {t: l} = useLingui()

  if (!livestreams.length) return null
  const title = liveNow ? l`Live now` : l`Featured livestreams`

  return (
    <View style={[a.gap_md]}>
      <ExploreSectionHeader title={title} />
      <ExploreGallery
        items={livestreams}
        label={title}
        testID="atmosphereLivestreamsGallery"
        renderItem={(item, galleryFocus) => (
          <LivestreamCard
            livestream={item}
            width={CARD_WIDTH}
            galleryFocus={galleryFocus}
            tab={liveNow ? 'activity' : 'explore'}
          />
        )}
      />
    </View>
  )
}
