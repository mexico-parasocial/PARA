import {createContext} from 'react'

import {type AnalyticsContextType} from '#/analytics'

export const AtmosphereMetricsContext = createContext<
  AnalyticsContextType['metric'] | undefined
>(undefined)
