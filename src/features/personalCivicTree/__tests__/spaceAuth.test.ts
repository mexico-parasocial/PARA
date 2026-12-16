import {localSpaceOrigin,prepareSpaceConsent} from '../spaceAuth.web'

const mockSignIn = jest.fn()
const mockDispose = jest.fn()
const mockSignOut = jest.fn()
jest.mock('../../../../assets/spaces/oauth', () => ({
  BrowserOAuthClient: jest.fn(() => ({
    signInPopup: mockSignIn,
    dispose: mockDispose,
  })),
  buildAtprotoLoopbackClientMetadata: jest.fn(() => ({
    client_id: 'http://localhost',
  })),
}))

const did = 'did:plc:alice'
const session = {
  did,
  server: {clientMetadata: {client_id: 'http://localhost'}},
  signOut: mockSignOut,
}
const storage = {setItem: jest.fn(), removeItem: jest.fn()}
beforeEach(() => {
  jest.clearAllMocks()
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: new URL('http://127.0.0.1:8081/'),
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: storage,
  })
})
it('does not enable loopback consent on remote origins', () => {
  Object.defineProperty(globalThis, 'location', {
    configurable: true,
    value: new URL('https://para.example/'),
  })
  expect(localSpaceOrigin()).toBe(false)
})
it('signs out the wrong account and clears popup state', async () => {
  mockSignIn.mockResolvedValueOnce({...session, did: 'did:plc:bob'})
  const consent = await prepareSpaceConsent(did, () => did)
  await expect(consent.authorize()).rejects.toThrow('Account changed')
  expect(storage.setItem).toHaveBeenCalledWith('para:tree-consent', did)
  expect(storage.removeItem).toHaveBeenCalledWith('para:tree-consent')
  expect(mockSignOut).toHaveBeenCalledTimes(1)
  await consent.close()
})
it('drops a pending grant if the user switches accounts', async () => {
  let active = did
  mockSignIn.mockImplementationOnce(() => {
    active = 'did:plc:bob'
    return Promise.resolve(session)
  })
  const consent = await prepareSpaceConsent(did, () => active)
  await expect(consent.authorize()).rejects.toThrow('Account changed')
  expect(mockSignOut).toHaveBeenCalledTimes(1)
  await consent.close()
})
it('disposes the SDK and prevents reads after disconnect', async () => {
  mockSignIn.mockResolvedValueOnce(session)
  const consent = await prepareSpaceConsent(did, () => did)
  const api = await consent.authorize()
  await consent.close()
  await expect(api.listBackups()).rejects.toThrow('Account changed')
  expect(mockSignOut).toHaveBeenCalledTimes(1)
  expect(mockDispose).toHaveBeenCalledTimes(1)
})
