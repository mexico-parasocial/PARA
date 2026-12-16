import {Activity, lazy, Suspense, useState} from 'react'
import {View} from 'react-native'
import {useNavigation} from '@react-navigation/native'

import {type PlatformNavigationProp as NavigationProp} from '#/lib/routes/types'
import {useSetThemePrefs} from '#/state/shell'
import {atoms as a, ThemeProvider} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as Menu from '#/components/Menu'
import {Text} from '#/components/Typography'
import {InviteFriendsDialog} from '#/features/inviteFriends'
import {
  useDeviceGeolocationApi,
  useRequestDeviceGeolocation,
} from '#/geolocation'

const Admonitions = lazy(() =>
  import('./Admonitions').then(module => ({default: module.Admonitions})),
)
const Breakpoints = lazy(() =>
  import('./Breakpoints').then(module => ({default: module.Breakpoints})),
)
const Buttons = lazy(() =>
  import('./Buttons').then(module => ({default: module.Buttons})),
)
const Dialogs = lazy(() =>
  import('./Dialogs').then(module => ({default: module.Dialogs})),
)
const Forms = lazy(() =>
  import('./Forms').then(module => ({default: module.Forms})),
)
const Haptics = lazy(() =>
  import('./Haptics').then(module => ({default: module.Haptics})),
)
const Icons = lazy(() =>
  import('./Icons').then(module => ({default: module.Icons})),
)
const Links = lazy(() =>
  import('./Links').then(module => ({default: module.Links})),
)
const Menus = lazy(() =>
  import('./Menus').then(module => ({default: module.Menus})),
)
const NewPostsPill = lazy(() =>
  import('./NewPostsPill').then(module => ({default: module.NewPostsPill})),
)
const Notifications = lazy(() =>
  import('./Notifications').then(module => ({default: module.Notifications})),
)
const Settings = lazy(() =>
  import('./Settings').then(module => ({default: module.Settings})),
)
const Shadows = lazy(() =>
  import('./Shadows').then(module => ({default: module.Shadows})),
)
const SharePlatforms = lazy(() =>
  import('./SharePlatforms').then(module => ({default: module.SharePlatforms})),
)
const Spacing = lazy(() =>
  import('./Spacing').then(module => ({default: module.Spacing})),
)
const Theming = lazy(() =>
  import('./Theming').then(module => ({default: module.Theming})),
)
const Toasts = lazy(() =>
  import('./Toasts').then(module => ({default: module.Toasts})),
)
const Tooltips = lazy(() =>
  import('./Tooltips').then(module => ({default: module.Tooltips})),
)
const Typography = lazy(() =>
  import('./Typography').then(module => ({default: module.Typography})),
)
const ListContained = lazy(() =>
  import('./ListContained').then(module => ({default: module.ListContained})),
)
const GalleryStorybook = lazy(() =>
  import('#/components/Gallery/Storybook').then(module => ({
    default: module.GalleryStorybook,
  })),
)

const SharedPreferencesTester = lazy(() =>
  import('#/screens/E2E/SharedPreferencesTesterScreen').then(module => ({
    default: module.SharedPreferencesTester,
  })),
)

const pages = [
  {id: 'tools', label: 'Development tools', Page: DevelopmentTools},
  {id: 'admonitions', label: 'Admonitions', Page: Admonitions},
  {id: 'breakpoints', label: 'Breakpoints', Page: Breakpoints},
  {id: 'buttons', label: 'Buttons', Page: Buttons},
  {id: 'dialogs', label: 'Dialogs', Page: Dialogs},
  {id: 'forms', label: 'Forms', Page: Forms},
  {id: 'haptics', label: 'Haptics', Page: Haptics},
  {id: 'icons', label: 'Icons', Page: Icons},
  {id: 'links', label: 'Links', Page: Links},
  {id: 'menus', label: 'Menus', Page: Menus},
  {id: 'new-posts-pill', label: 'New posts pill', Page: NewPostsPill},
  {id: 'notifications', label: 'Notifications', Page: Notifications},
  {id: 'settings', label: 'Settings', Page: Settings},
  {id: 'shadows', label: 'Shadows', Page: Shadows},
  {id: 'share-platforms', label: 'Share platforms', Page: SharePlatforms},
  {id: 'spacing', label: 'Spacing', Page: Spacing},
  {id: 'theming', label: 'Theming', Page: ThemeSamples},
  {id: 'toasts', label: 'Toasts', Page: Toasts},
  {id: 'tooltips', label: 'Tooltips', Page: Tooltips},
  {id: 'typography', label: 'Typography', Page: Typography},
  {id: 'contained-list', label: 'Contained list', Page: ListContained},
  {id: 'gallery', label: 'Gallery', Page: GalleryStorybook},
  {
    id: 'shared-preferences',
    label: 'Shared preferences',
    Page: SharedPreferencesTester,
  },
]

export default function Storybook({story}: {story?: string}) {
  const {setColorMode, setDarkTheme} = useSetThemePrefs()
  const [selection, setSelection] = useState(() => {
    const index = Math.max(
      0,
      pages.findIndex(page => page.id === story),
    )
    return {index, visited: new Set([index])}
  })

  return (
    <View style={[a.p_xl, a.gap_xl]}>
      <View style={[a.flex_row, a.flex_wrap, a.gap_md]}>
        <Menu.Root>
          <Menu.Trigger label="Choose a story">
            {({props}) => (
              <Button
                {...props}
                label="Choose a story"
                color="primary"
                size="small">
                <ButtonText>{pages[selection.index].label}</ButtonText>
              </Button>
            )}
          </Menu.Trigger>
          <Menu.Outer>
            <Menu.Group>
              {pages.map(({label}, index) => (
                <Menu.Item
                  key={label}
                  label={label}
                  onPress={() =>
                    setSelection(previous => ({
                      index,
                      visited: new Set([...previous.visited, index]),
                    }))
                  }>
                  <Menu.ItemText>{label}</Menu.ItemText>
                </Menu.Item>
              ))}
            </Menu.Group>
          </Menu.Outer>
        </Menu.Root>
        <Menu.Root>
          <Menu.Trigger label="Choose theme">
            {({props}) => (
              <Button
                {...props}
                label="Choose theme"
                color="secondary"
                size="small">
                <ButtonText>Theme</ButtonText>
              </Button>
            )}
          </Menu.Trigger>
          <Menu.Outer>
            <Menu.Group>
              {(['system', 'light', 'dim', 'dark'] as const).map(theme => (
                <Menu.Item
                  key={theme}
                  label={theme}
                  onPress={() => {
                    if (theme === 'dim' || theme === 'dark') {
                      setColorMode('dark')
                      setDarkTheme(theme)
                    } else {
                      setColorMode(theme)
                    }
                  }}>
                  <Menu.ItemText>{theme}</Menu.ItemText>
                </Menu.Item>
              ))}
            </Menu.Group>
          </Menu.Outer>
        </Menu.Root>
      </View>

      {pages.map(({label, Page}, index) =>
        selection.visited.has(index) ? (
          <Activity
            key={label}
            mode={index === selection.index ? 'visible' : 'hidden'}>
            <Suspense fallback={<Text>Loading story…</Text>}>
              <View style={[a.gap_xl, a.pb_5xl]}>
                <Page />
              </View>
            </Suspense>
          </Activity>
        ) : null,
      )}
    </View>
  )
}

function ThemeSamples() {
  return (
    <>
      {(['light', 'dim', 'dark'] as const).map(theme => (
        <ThemeProvider key={theme} theme={theme}>
          <Theming />
        </ThemeProvider>
      ))}
    </>
  )
}

function DevelopmentTools() {
  const navigation = useNavigation<NavigationProp>()
  const requestDeviceGeolocation = useRequestDeviceGeolocation()
  const {setDeviceGeolocation} = useDeviceGeolocationApi()
  const inviteFriendsControl = Dialog.useDialogControl()
  return (
    <>
      <Button
        color="primary"
        size="small"
        onPress={() => navigation.navigate('SharedPreferencesTester')}
        label="two"
        testID="sharedPrefsTestOpenBtn">
        <ButtonText>Open Shared Prefs Tester</ButtonText>
      </Button>
      <Button
        color="primary_subtle"
        size="large"
        onPress={() => {
          void requestDeviceGeolocation().then(req => {
            if (req.granted && req.location) {
              setDeviceGeolocation(req.location)
            }
          })
        }}
        label="crash">
        <ButtonText>Get GPS Location</ButtonText>
      </Button>

      <Button
        color="primary"
        size="large"
        onPress={() => inviteFriendsControl.open()}
        label="Open invite friends sheet (APP-2142)">
        <ButtonText>Open invite friends sheet (APP-2142)</ButtonText>
      </Button>
      <InviteFriendsDialog control={inviteFriendsControl} />
    </>
  )
}
