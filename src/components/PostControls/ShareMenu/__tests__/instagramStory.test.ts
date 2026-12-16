const mockRequireNative = jest.fn()

jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: (name: string) => mockRequireNative(name),
}))

function loadBridge() {
  let bridge!: typeof import('../../../../../modules/expo-bluesky-swiss-army/src/InstagramStory/index.native')
  jest.isolateModules(() => {
    bridge = require('../../../../../modules/expo-bluesky-swiss-army/src/InstagramStory/index.native')
  })
  return bridge
}

it('hands the captured PNG and Meta app ID to the native Stories bridge', async () => {
  const share = jest.fn().mockResolvedValue(undefined)
  mockRequireNative.mockReturnValue({
    isAvailable: jest.fn().mockResolvedValue(true),
    share,
  })
  const bridge = loadBridge()
  await expect(bridge.isAvailable()).resolves.toBe(true)
  await bridge.share('12345', 'file:///tmp/para-post.png')
  expect(mockRequireNative).toHaveBeenCalledWith('ExpoBlueskyInstagramStory')
  expect(share).toHaveBeenCalledWith('12345', 'file:///tmp/para-post.png')
})

it('reports Stories unavailable when the bridge is missing', async () => {
  mockRequireNative.mockReturnValue(null)
  const bridge = loadBridge()
  await expect(bridge.isAvailable()).resolves.toBe(false)
  await expect(bridge.share('12345', 'file:///tmp/post.png')).rejects.toThrow(
    'Instagram Stories sharing is unavailable',
  )
})
