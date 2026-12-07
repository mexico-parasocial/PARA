import {fireEvent, render, screen} from '@testing-library/react-native'

import {AtmosphereAppsTab} from '#/screens/Atmosphere/AppsTab'
import {useAtmosphereAppsQuery} from '#/screens/Atmosphere/data/useAtmosphereAppsQuery'

jest.mock('@lingui/react', () => ({
  useLingui: () => ({
    _: (message: {message?: string}) => message.message ?? '',
  }),
}))

jest.mock('#/screens/Atmosphere/data/useAtmosphereAppsQuery', () => ({
  useAtmosphereAppsQuery: jest.fn(),
}))

jest.mock('#/screens/Atmosphere/data/useAtmosphereExploreQuery', () => ({
  useAtmosphereExploreQuery: () => ({
    data: {
      apps: [{id: 'legacy', title: 'Featured app', url: 'https://example.com'}],
    },
  }),
}))

jest.mock('react-native-reanimated', () => ({
  useSharedValue: () => ({set: jest.fn()}),
  withTiming: (value: number) => value,
}))

jest.mock('#/components/Button', () => ({
  Button: require('react-native').Pressable,
  ButtonText: require('react-native').Text,
}))

jest.mock('#/components/Link', () => ({
  Link: require('react-native').View,
}))

jest.mock('#/components/Loader', () => ({
  Loader: () => null,
}))

jest.mock('#/components/Typography', () => ({
  Text: require('react-native').Text,
}))

jest.mock('#/components/Layout', () => ({
  Content: require('react-native').View,
}))

jest.mock('#/screens/Atmosphere/components/AtmosphereNux', () => ({
  AtmosphereNux: () => null,
}))

jest.mock('#/screens/Atmosphere/components/AppCard', () => ({
  AppCard: ({app}: {app: {title: string}}) => {
    const {Text} = require('react-native')
    return <Text>{app.title}</Text>
  },
}))

jest.mock('#/screens/Notifications/components/TabPills', () => ({
  TabPills: ({
    tabs,
    onSelectTab,
  }: {
    tabs: {key: string; label: string}[]
    onSelectTab: (key: string) => void
  }) => {
    const {Pressable, Text, View} = require('react-native')
    return (
      <View>
        {tabs.map(tab => (
          <Pressable key={tab.key} onPress={() => onSelectTab(tab.key)}>
            <Text>{tab.label}</Text>
          </Pressable>
        ))}
      </View>
    )
  },
}))

function setCatalog(data: ReturnType<typeof useAtmosphereAppsQuery>['data']) {
  jest.mocked(useAtmosphereAppsQuery).mockReturnValue({
    data,
    isPending: false,
    isError: false,
  } as ReturnType<typeof useAtmosphereAppsQuery>)
}

describe('Atmosphere app categories', () => {
  it('filters the catalog and keeps uncategorized apps under All', () => {
    setCatalog({
      apps: [
        {
          id: 'camera',
          title: 'Camera app',
          url: 'https://example.com/camera',
          category: 'photography',
        },
        {
          id: 'other',
          title: 'Other app',
          url: 'https://example.com/other',
        },
      ],
    })
    render(<AtmosphereAppsTab active />)

    expect(screen.getByText('Camera app')).toBeTruthy()
    expect(screen.getByText('Other app')).toBeTruthy()
    expect(screen.queryByText('Games')).toBeNull()

    fireEvent.press(screen.getByText('Photo'))
    expect(screen.getByText('Camera app')).toBeTruthy()
    expect(screen.queryByText('Other app')).toBeNull()
    expect(screen.queryByText('Featured app')).toBeNull()

    fireEvent.press(screen.getByText('All'))
    expect(screen.getByText('Other app')).toBeTruthy()
  })

  it('keeps featured apps available with an older AppView', () => {
    setCatalog(null)
    render(<AtmosphereAppsTab active />)

    expect(screen.getByText('Featured app')).toBeTruthy()
    expect(screen.queryByText('All')).toBeNull()
  })
})
