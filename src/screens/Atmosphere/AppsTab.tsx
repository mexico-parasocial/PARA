import {useEffect, useState} from 'react'
import {RefreshControl, View} from 'react-native'
import {useSharedValue, withTiming} from 'react-native-reanimated'
import {Trans, useLingui} from '@lingui/react/macro'

import {TabPills} from '#/screens/Notifications/components/TabPills'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {AppCard} from './components/AppCard'
import {AtmosphereNux} from './components/AtmosphereNux'
import {getAtmosphereApps} from './data/exploreData'
import {useAtmosphereAppsQuery} from './data/useAtmosphereAppsQuery'
import {useAtmosphereExploreQuery} from './data/useAtmosphereExploreQuery'

export function AtmosphereAppsTab({active}: {active: boolean}) {
  const {t: l} = useLingui()
  const t = useTheme()
  const featured = useAtmosphereExploreQuery()
  const catalog = useAtmosphereAppsQuery(active)
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const dragProgress = useSharedValue(0)
  const entries = (catalog.data?.apps ?? []).flatMap(entry =>
    entry.id && entry.title
      ? [{...entry, id: entry.id, title: entry.title}]
      : [],
  )
  const categoryKeys = new Set(entries.map(entry => entry.category))
  const categories = [
    {key: 'all', label: l`All`},
    {key: 'writing', label: l`Blogging`},
    {key: 'photography', label: l`Photo`},
    {key: 'video', label: l`Video`},
    {key: 'games', label: l`Games`},
    {key: 'feeds', label: l`Feeds`},
    {key: 'social', label: l`Social`},
    {key: 'dev', label: l`Dev`},
    {key: 'audio', label: l`Audio`},
    {key: 'events', label: l`Events`},
    {key: 'utils', label: l`Utils`},
  ].filter(({key}) => key === 'all' || categoryKeys.has(key))
  const selectedIndex = categories.findIndex(
    ({key}) => key === selectedCategory,
  )
  const activeCategory = selectedIndex === -1 ? 'all' : selectedCategory
  const visibleEntries =
    activeCategory === 'all'
      ? entries
      : entries.filter(entry => entry.category === activeCategory)

  useEffect(() => {
    dragProgress.set(withTiming(Math.max(0, selectedIndex)))
    if (selectedIndex === -1) setSelectedCategory('all')
  }, [dragProgress, selectedIndex])

  async function onRefresh() {
    setIsRefreshing(true)
    try {
      const result = await catalog.refetch()
      if (result.data === null) await featured.refetch()
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <Layout.Content
      testID="atmosphereAppsTab"
      alwaysBounceVertical
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          tintColor={t.atoms.text.color}
        />
      }
      contentContainerStyle={[a.p_lg, a.gap_md]}>
      <AtmosphereNux active={active} />
      {catalog.isPending ? <Loader size="lg" /> : null}
      {catalog.isError ? (
        <Button
          label={l`Retry loading apps`}
          onPress={() => void catalog.refetch()}>
          <ButtonText>
            <Trans>Try again</Trans>
          </ButtonText>
        </Button>
      ) : null}
      {categories.length > 1 && (
        <TabPills
          tabs={categories}
          selectedTab={activeCategory}
          dragProgress={dragProgress}
          onSelectTab={setSelectedCategory}
          getAccessibilityHint={tab => l`Shows ${tab.label} apps`}
          gutterWidth={0}
        />
      )}
      {visibleEntries.map(entry =>
        entry.url?.startsWith('https://') ? (
          <AppCard
            key={entry.id}
            app={{...entry, href: entry.url, backgroundImage: entry.banner}}
          />
        ) : (
          <View key={entry.id} style={a.gap_sm}>
            <Text style={a.font_semi_bold}>{entry.title}</Text>
            {entry.appStoreUrl?.startsWith('https://') ? (
              <Link
                label={l`Open App Store listing`}
                to={entry.appStoreUrl}
                preferNativeApp>
                <Text>
                  <Trans>App Store</Trans>
                </Text>
              </Link>
            ) : null}
            {entry.googlePlayUrl?.startsWith('https://') ? (
              <Link
                label={l`Open Google Play listing`}
                to={entry.googlePlayUrl}
                preferNativeApp>
                <Text>
                  <Trans>Google Play</Trans>
                </Text>
              </Link>
            ) : null}
            {entry.profile ? (
              <Link
                label={l`View profile for ${entry.title}`}
                to={{screen: 'Profile', params: {name: entry.profile.did}}}>
                <Text>
                  <Trans>View profile</Trans>
                </Text>
              </Link>
            ) : null}
          </View>
        ),
      )}
      {!catalog.isPending && !entries.length && featured.data
        ? getAtmosphereApps(featured.data).map(entry => (
            <AppCard key={entry.id} app={entry} />
          ))
        : null}
    </Layout.Content>
  )
}
