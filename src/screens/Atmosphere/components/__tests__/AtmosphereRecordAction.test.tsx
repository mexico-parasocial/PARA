import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {fireEvent, render, screen, waitFor} from '@testing-library/react-native'

import {com, site, social} from '#/lexicons'
import {AtmosphereRecordAction} from '../AtmosphereRecordAction'

const mockCreate = jest.fn()
const mockCall = jest.fn()
const mockToast = jest.fn()

jest.mock('@lingui/react', () => ({
  useLingui: () => ({_: (value: {message: string}) => value.message}),
}))

jest.mock('#/state/session', () => ({
  useSession: () => ({currentAccount: {did: 'did:web:viewer.test'}}),
  usePdsClient: () => ({create: mockCreate, call: mockCall}),
}))
jest.mock('#/alf', () => ({atoms: {}}))
jest.mock('#/components/Toast', () => ({
  show: (...args: unknown[]) => mockToast(...args),
}))
jest.mock('#/components/Button', () => {
  const {Text, TouchableOpacity} =
    jest.requireActual<typeof import('react-native')>('react-native')
  return {
    Button: ({
      label,
      disabled,
      ...props
    }: React.ComponentProps<typeof TouchableOpacity> & {label: string}) => (
      <TouchableOpacity
        {...props}
        accessibilityLabel={label}
        accessibilityHint=""
        accessibilityRole="button"
        accessibilityState={{disabled}}
        disabled={disabled}
      />
    ),
    ButtonText: Text,
  }
})

function renderAction(
  props: React.ComponentProps<typeof AtmosphereRecordAction>,
) {
  const cache = new QueryClient({defaultOptions: {queries: {gcTime: Infinity}}})
  return render(
    <QueryClientProvider client={cache}>
      <AtmosphereRecordAction {...props} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  jest.clearAllMocks()
})

it.each([
  [
    'recommend',
    'site.standard.document',
    'document',
    site.standard.graph.recommend,
    'Recommend article',
    'Remove recommendation',
  ],
  [
    'favorite',
    'social.grain.gallery',
    'subject',
    social.grain.favorite,
    'Favorite gallery',
    'Remove favorite',
  ],
  [
    'subscribe',
    'site.standard.publication',
    'publication',
    site.standard.graph.subscription,
    'Subscribe',
    'Unsubscribe',
  ],
] as const)(
  'writes the correct PDS record for %s',
  async (kind, collection, field, lexicon, button, undoButton) => {
    const uri = `at://did:web:creator.test/${collection}/content`
    mockCreate.mockResolvedValue({
      uri: `at://did:web:viewer.test/${lexicon.$type}/action`,
    })
    const sendFeedback = jest.fn()
    renderAction({kind, references: [{uri}], viewer: {}, sendFeedback})

    fireEvent.press(screen.getByText(button))
    await waitFor(() =>
      expect(screen.getByRole('button', {name: undoButton})).toBeEnabled(),
    )
    expect(mockCreate).toHaveBeenCalledWith(
      lexicon,
      {[field]: uri, createdAt: expect.any(String)},
      {repo: 'did:web:viewer.test'},
    )
    expect(sendFeedback).toHaveBeenCalledTimes(kind === 'subscribe' ? 0 : 1)

    mockCall.mockResolvedValue({})
    fireEvent.press(screen.getByText(undoButton))
    await waitFor(() => expect(screen.getByText(button)).toBeVisible())
    expect(mockCall).toHaveBeenCalledWith(
      com.atproto.repo.deleteRecord,
      {repo: 'did:web:viewer.test', collection: lexicon.$type, rkey: 'action'},
    )
  },
)

it('declines to delete an action record belonging to another account', async () => {
  renderAction({
    kind: 'favorite',
    references: [
      {uri: 'at://did:web:creator.test/social.grain.gallery/content'},
    ],
    viewer: {uri: 'at://did:web:other.test/social.grain.favorite/action'},
  })
  fireEvent.press(screen.getByText('Remove favorite'))
  await waitFor(() => expect(mockToast).toHaveBeenCalled())
  expect(mockCall).not.toHaveBeenCalled()
})
