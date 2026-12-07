import {type Client} from '@atproto/lex'

import {MessagesEventBus} from '#/state/messages/events/agent'

function logPage(first: number, size: number) {
  return {
    logs: Array.from({length: size}, (_, offset) => ({
      rev: String(first + offset).padStart(4, '0'),
    })),
  }
}

describe('chat log catch-up', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('delivers all events when catch-up finishes within the page budget', async () => {
    const call = jest
      .fn()
      .mockResolvedValueOnce({cursor: '0000', logs: []})
      .mockResolvedValueOnce(logPage(1, 100))
      .mockResolvedValueOnce(logPage(101, 4))
    const bus = new MessagesEventBus({chatClient: {call} as unknown as Client})
    const subscriber = jest.fn()
    bus.on(subscriber, {})
    try {
      await jest.advanceTimersByTimeAsync(0)
      expect(subscriber).toHaveBeenCalledWith({
        type: 'logs',
        logs: logPage(1, 104).logs,
      })
      expect(bus.getLatestRev()).toBe('0104')
    } finally {
      bus.suspend()
    }
  })

  it('tells subscribers to reload when catch-up advances past unconsumed events', async () => {
    const call = jest
      .fn()
      .mockResolvedValueOnce({cursor: '0000', logs: []})
      .mockResolvedValueOnce(logPage(1, 100))
      .mockResolvedValueOnce(logPage(101, 100))
      .mockResolvedValueOnce(logPage(201, 100))
      .mockResolvedValueOnce({cursor: '0500', logs: []})
    const bus = new MessagesEventBus({chatClient: {call} as unknown as Client})
    const subscriber = jest.fn()
    bus.on(subscriber, {})
    try {
      await jest.advanceTimersByTimeAsync(0)
      expect(subscriber).toHaveBeenCalledWith({type: 'gap'})
      expect(subscriber).not.toHaveBeenCalledWith(
        expect.objectContaining({type: 'logs'}),
      )
      expect(bus.getLatestRev()).toBe('0500')
    } finally {
      bus.suspend()
    }
  })
})
