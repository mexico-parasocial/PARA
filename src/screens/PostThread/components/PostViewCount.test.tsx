import {I18nProvider} from '@lingui/react'
import {setupI18n} from '@lingui/core'
import {render, screen} from '@testing-library/react-native'

import {type app} from '#/lexicons'
import {PostViewCount} from './PostViewCount'

const mockViewer = {did: 'did:plc:author'}
const mockAge = {hasDeclaredAge: true, isDeclaredUnderAdultAge: false}
const mockFeatureEnabled = jest.fn(() => true)

jest.mock('#/state/session', () => ({
  useSession: () => ({currentAccount: mockViewer}),
}))
jest.mock('#/ageAssurance', () => ({
  useAgeAssurance: () => ({
    flags: mockAge,
    state: {access: 'full'},
    Access: {Full: 'full'},
  }),
}))
jest.mock('#/analytics', () => ({
  useAnalytics: () => ({
    features: {
      enabled: mockFeatureEnabled,
      PostViewCountsEnable: 'post-view-counts',
    },
  }),
}))
jest.mock('#/alf', () => ({atoms: {text_xs: {fontSize: 12}}}))
jest.mock('#/components/PostControls/util', () => ({
  useFormatPostStatCount: () => (count: number) => String(count),
}))
jest.mock('#/components/Button', () => {
  const {Text, View} = jest.requireActual('react-native')
  return {Button: View, ButtonText: Text}
})
jest.mock('#/components/Tooltip', () => {
  const {View} = jest.requireActual('react-native')
  return {Outer: View, Target: View, BubbleText: View}
})

const i18n = setupI18n({locale: 'en', messages: {en: {}}})

function renderCount(count = 100) {
  const post = {
    author: {did: 'did:plc:author'},
    viewCount: count,
  } as unknown as app.bsky.feed.defs.PostView
  render(
    <I18nProvider i18n={i18n}>
      <PostViewCount post={post} />
    </I18nProvider>,
  )
  return screen.queryByTestId('postViewCount')
}

beforeEach(() => {
  mockViewer.did = 'did:plc:author'
  mockAge.hasDeclaredAge = true
  mockAge.isDeclaredUnderAdultAge = false
  mockFeatureEnabled.mockReturnValue(true)
})

test('shows 100 views for the eligible author', () => {
  expect(renderCount()).toBeTruthy()
})

test('hides the count from other viewers', () => {
  mockViewer.did = 'did:plc:another'
  expect(renderCount()).toBeNull()
})

test('hides the count when the age is unknown', () => {
  mockAge.hasDeclaredAge = false
  expect(renderCount()).toBeNull()
})

test('hides the count for minors', () => {
  mockAge.isDeclaredUnderAdultAge = true
  expect(renderCount()).toBeNull()
})

test('hides counts below 100', () => {
  expect(renderCount(99)).toBeNull()
})
