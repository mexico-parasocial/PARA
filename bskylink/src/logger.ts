import {subsystemLogger} from '@atproto/common'

export const httpLogger: ReturnType<typeof subsystemLogger> =
  subsystemLogger('bskylink')
export const dbLogger: ReturnType<typeof subsystemLogger> =
  subsystemLogger('bskylink:db')
export const redirectLogger: ReturnType<typeof subsystemLogger> =
  subsystemLogger('bskylink:redirect')

redirectLogger.info = (
  orig =>
  (...args: any[]) => {
    const [msg, ...rest] = args
    orig.apply(redirectLogger, [String(msg), ...rest])
    console.log('[bskylink:redirect]', ...args)
  }
)(redirectLogger.info) as typeof redirectLogger.info
