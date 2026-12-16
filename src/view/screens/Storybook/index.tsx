import {lazy, Suspense} from 'react'
import {type RouteProp, useRoute} from '@react-navigation/native'

import {type CommonNavigatorParams} from '#/lib/routes/types'
import * as Layout from '#/components/Layout'

const Storybook = lazy(() => import('./Storybook'))

export function StorybookScreen() {
  const {params} = useRoute<RouteProp<CommonNavigatorParams, 'Debug'>>()
  const story = params?.story
  return (
    <Layout.Screen>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>Storybook</Layout.Header.TitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>
      <Layout.Content keyboardShouldPersistTaps="handled">
        <Suspense fallback={null}>
          <Storybook key={story} story={story} />
        </Suspense>
      </Layout.Content>
    </Layout.Screen>
  )
}
