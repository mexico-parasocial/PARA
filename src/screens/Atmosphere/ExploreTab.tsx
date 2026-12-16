import {useContext, useEffect, useRef} from 'react'
import {View} from 'react-native'
import {useLingui} from '@lingui/react/macro'

import {useNonReactiveCallback} from '#/lib/hooks/useNonReactiveCallback'
import {ErrorMessage} from '#/view/com/util/error/ErrorMessage'
import {
  getAtmosphereAnnouncementBanner,
  getAtmosphereApps,
  getAtmosphereArticles,
  getAtmosphereLivestreams,
  getAtmospherePhotos,
  getAtmospherePublications,
} from '#/screens/Atmosphere/data/exploreData'
import {useAtmosphereExploreQuery} from '#/screens/Atmosphere/data/useAtmosphereExploreQuery'
import {AtmosphereMetricsContext} from '#/screens/Atmosphere/metrics'
import {atoms as a} from '#/alf'
import * as Layout from '#/components/Layout'
import {Loader} from '#/components/Loader'
import {AnnouncementBanner} from './components/AnnouncementBanner'
import {AtmosphereNux} from './components/AtmosphereNux'
import {ExploreGalleryBleed} from './components/ExploreGallery'
import {FeaturedApps} from './components/FeaturedApps'
import {FeaturedArticles} from './components/FeaturedArticles'
import {FeaturedLivestreams} from './components/FeaturedLivestreams'
import {FeaturedPhotos} from './components/FeaturedPhotos'
import {FeaturedPublications} from './components/FeaturedPublications'
import {useAtmosphereFeedback} from './feedback'

export function AtmosphereExploreTab({
  active = true,
  onPressSeeMoreApps,
}: {active?: boolean; onPressSeeMoreApps?: () => void} = {}) {
  const {t: l} = useLingui()
  const {data, isError, isPending, refetch} = useAtmosphereExploreQuery()
  const getArticleFeedback = useAtmosphereFeedback(
    'articles',
    data?.articles.recIdStr,
  )
  const getPhotoFeedback = useAtmosphereFeedback(
    'photos',
    data?.photos.recIdStr,
  )

  const metric = useContext(AtmosphereMetricsContext)
  const seen = useRef(new Set<string>())
  const layouts = useRef(new Map<string, {y: number; height: number}>())
  const viewport = useRef({y: 0, height: 0})
  const logSections = useNonReactiveCallback(() => {
    if (!active || !viewport.current.height) return
    for (const [collection, section] of layouts.current) {
      if (
        section.height > 0 &&
        section.y + section.height > viewport.current.y &&
        section.y < viewport.current.y + viewport.current.height &&
        !seen.current.has(collection)
      ) {
        seen.current.add(collection)
        metric?.('atmosphere:section:impression', {tab: 'explore', collection})
      }
    }
  })
  useEffect(() => {
    if (active) logSections()
    else seen.current.clear()
  }, [active, logSections])

  const errorMessage = (
    <ErrorMessage
      message={l`Could not load Atmosphere content. Please try again.`}
      onPressTryAgain={() => void refetch()}
    />
  )

  if (!data) {
    return (
      <Layout.Content
        testID="atmosphereExploreTab"
        contentContainerStyle={[a.pb_xl]}>
        {isPending ? (
          <View
            testID="atmosphereExploreTabLoading"
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={l`Loading Atmosphere content`}
            accessibilityHint=""
            style={[a.align_center, a.justify_center, a.py_5xl]}>
            <Loader size="xl" />
          </View>
        ) : isError ? (
          errorMessage
        ) : undefined}
      </Layout.Content>
    )
  }

  const announcementBanner = getAtmosphereAnnouncementBanner(data)

  return (
    <Layout.Content
      testID="atmosphereExploreTab"
      contentContainerStyle={[a.pb_xl]}
      scrollEventThrottle={125}
      onLayout={({nativeEvent}) => {
        viewport.current.height = nativeEvent.layout.height
        logSections()
      }}
      onScroll={({nativeEvent}) => {
        viewport.current.y = nativeEvent.contentOffset.y
        logSections()
      }}>
      <ExploreGalleryBleed>
        <View style={[a.gap_lg, a.px_lg, a.py_lg]}>
          {isError ? errorMessage : undefined}
          <AtmosphereNux active={active} />
          {announcementBanner ? (
            <AnnouncementBanner banner={announcementBanner} />
          ) : undefined}
          {(
            [
              [
                'site.standard.document',
                <FeaturedArticles
                  articles={getAtmosphereArticles(data)}
                  getFeedback={article =>
                    article.view &&
                    getArticleFeedback(article.view, 'site.standard.document')
                  }
                />,
              ],
              [
                'place.stream.livestream',
                <FeaturedLivestreams
                  livestreams={getAtmosphereLivestreams(data)}
                />,
              ],
              [
                'social.grain.gallery',
                <FeaturedPhotos
                  photos={getAtmospherePhotos(data)}
                  galleries={
                    new Map(data.photos.items.map(({view}) => [view.uri, view]))
                  }
                  getFeedback={gallery =>
                    getPhotoFeedback(gallery, 'social.grain.gallery')
                  }
                />,
              ],
              [
                'site.standard.publication',
                <FeaturedPublications
                  publications={getAtmospherePublications(data)}
                />,
              ],
              [
                'atmosphereApp',
                <FeaturedApps
                  apps={getAtmosphereApps(data)}
                  onPressSeeMore={onPressSeeMoreApps}
                />,
              ],
            ] as const
          ).map(([collection, section]) => (
            <View
              key={collection}
              onLayout={({nativeEvent}) => {
                layouts.current.set(collection, nativeEvent.layout)
                logSections()
              }}>
              {section}
            </View>
          ))}
        </View>
      </ExploreGalleryBleed>
    </Layout.Content>
  )
}
