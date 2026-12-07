import {createRef} from 'react'
import {
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
import {act, render} from '@testing-library/react-native'

import {type BottomSheetViewProps} from './BottomSheet.types'
import {BottomSheetNativeComponent} from './BottomSheetNativeComponent'
import {BottomSheetOutlet, BottomSheetProvider} from './BottomSheetPortal'

type NativeViewProps = Pick<
  BottomSheetViewProps,
  'popover' | 'desiredContentHeight'
> & {
  children: React.ReactElement<{
    style: StyleProp<ViewStyle>
    children: React.ReactElement<{style: StyleProp<ViewStyle>}>
  }>
  containerBackgroundColor?: string
  maxHeight?: number
  style: StyleProp<ViewStyle>
}

const mockNativeViewProps = jest.fn<void, [NativeViewProps]>()

jest.mock('react-native', () => {
  const actual =
    jest.requireActual<typeof import('react-native')>('react-native')
  return Object.create(actual, {
    Platform: {value: {...actual.Platform, Version: '18.0'}},
  })
})

jest.mock('#/env', () => ({__esModule: true, IS_IPAD: false}))
jest.mock('expo-modules-core', () => {
  const actual =
    jest.requireActual<typeof import('expo-modules-core')>('expo-modules-core')
  const {View} = require('react-native')

  return {
    ...actual,
    requireNativeModule: (
      ...args: Parameters<typeof actual.requireNativeModule>
    ) =>
      args[0] === 'BottomSheet'
        ? {dismissAll: jest.fn()}
        : actual.requireNativeModule<unknown>(...args),
    requireNativeViewManager: (
      ...args: Parameters<typeof actual.requireNativeViewManager>
    ) =>
      args[0] === 'BottomSheet'
        ? function MockNativeView(props: NativeViewProps) {
            mockNativeViewProps(props)
            return <View testID="nativeBottomSheet">{props.children}</View>
          }
        : actual.requireNativeViewManager(...args),
  }
})

afterEach(() => {
  jest.clearAllMocks()
  jest.restoreAllMocks()
})

function renderOpenSheet(props: Omit<BottomSheetViewProps, 'children'>) {
  const ref = createRef<BottomSheetNativeComponent>()
  const result = render(
    <BottomSheetProvider>
      <BottomSheetNativeComponent ref={ref} {...props}>
        <View />
      </BottomSheetNativeComponent>
      <BottomSheetOutlet />
    </BottomSheetProvider>,
  )

  act(() => ref.current?.present())

  return {ref, result}
}

function lastNativeProps() {
  const props = mockNativeViewProps.mock.calls.at(-1)?.[0]
  if (!props) {
    throw new Error('Expected the native bottom sheet to render')
  }
  return props
}

it.each(['always', 'adaptive', 'never'] as const)(
  'keeps Android sheet backgrounds, sizing, and clipping in React with %s popover mode',
  popover => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const backgroundColor = '#123456'
    const {result} = renderOpenSheet({
      backgroundColor,
      containerBackgroundColor: '#abcdef',
      cornerRadius: 12,
      maxHeight: 240,
      popover,
      desiredContentHeight: 400,
    })

    const nativeProps = lastNativeProps()
    const contentStyle = StyleSheet.flatten(nativeProps.children.props.style)

    expect(nativeProps.containerBackgroundColor).toBe(backgroundColor)
    expect(nativeProps.maxHeight).toBe(240)
    expect(StyleSheet.flatten(nativeProps.style)).toEqual({
      position: 'absolute',
    })
    expect(nativeProps.popover).toBe(popover)
    expect(nativeProps.desiredContentHeight).toBe(400)
    expect(contentStyle).toMatchObject({
      flex: 1,
      backgroundColor,
      flexShrink: 1,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
      overflow: 'hidden',
      maxHeight: 240,
    })
    expect(
      StyleSheet.flatten(nativeProps.children.props.children.props.style),
    ).toMatchObject({flex: 1, flexShrink: 1})
    expect(result.getByTestId('nativeBottomSheet')).toBeTruthy()
  },
)

it('uses the content background color for the native and React iOS surfaces', () => {
  jest.replaceProperty(Platform, 'OS', 'ios')
  renderOpenSheet({
    backgroundColor: '#123456',
    cornerRadius: 12,
    maxHeight: 240,
  })

  const nativeProps = lastNativeProps()
  expect(nativeProps.containerBackgroundColor).toBe('#123456')
  expect(StyleSheet.flatten(nativeProps.children.props.style)).toMatchObject({
    backgroundColor: '#123456',
    maxHeight: 240,
  })
})

it.each(['always', 'adaptive', 'never', undefined] as const)(
  'forwards iPhone %s presentation options to the native view',
  popover => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    renderOpenSheet({popover, desiredContentHeight: 400})

    const nativeProps = lastNativeProps()
    expect(nativeProps.popover).toBe(popover)
    expect(nativeProps.desiredContentHeight).toBe(400)
  },
)
