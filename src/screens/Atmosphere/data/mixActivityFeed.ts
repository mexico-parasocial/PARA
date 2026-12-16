type Content = {key: string; uri: string}

type Interstitial = 'featuredApps' | 'featuredPublications'

export type ActivityFeedRow<A extends Content, R extends Content> =
  | {kind: 'activity'; key: string; item: A}
  | {kind: 'recommendation'; key: string; item: R; mixed: boolean}
  | {kind: 'recommendationsHeader'; key: string; caughtUp: boolean}
  | {kind: 'interstitial'; key: string; section: Interstitial}

export function mixActivityFeed<A extends Content, R extends Content>({
  pages,
  recommendations,
  interstitials,
  atEnd,
  recommendationId,
}: {
  pages: A[][]
  recommendations: R[]
  interstitials: Interstitial[]
  atEnd: boolean
  recommendationId?: string
}): ActivityFeedRow<A, R>[] {
  const rows: ActivityFeedRow<A, R>[] = []
  const displayed = new Set<string>()
  let nextRecommendation = 0
  let nextInterstitial = 0
  let contentCount = 0
  let activityCount = 0
  let seed = 0
  for (const char of recommendationId ?? '') {
    seed = (Math.imul(seed, 31) + char.charCodeAt(0)) | 0
  }
  const nextGap = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return 3 + (seed >>> 29)
  }
  let gap = nextGap()

  const takeRecommendation = (pageUris: Set<string>) => {
    while (nextRecommendation < recommendations.length) {
      const item = recommendations[nextRecommendation++]
      if (!displayed.has(item.uri) && !pageUris.has(item.uri)) return item
    }
  }

  const push = (row: ActivityFeedRow<A, R>, allowInterstitial = true) => {
    rows.push(row)
    contentCount++
    const section = interstitials[nextInterstitial]
    if (
      section &&
      allowInterstitial &&
      contentCount >= 2 + 15 * nextInterstitial
    ) {
      rows.push({kind: 'interstitial', key: section, section})
      nextInterstitial++
    }
  }

  for (const page of pages) {
    const pageUris = new Set(page.map(item => item.uri))
    for (const item of page) {
      if (displayed.has(item.uri)) continue
      displayed.add(item.uri)
      push({kind: 'activity', key: `activity:${item.key}`, item})
      activityCount++
      if (activityCount < gap || rows.at(-1)?.kind === 'interstitial') continue
      const recommendation = takeRecommendation(pageUris)
      if (!recommendation) continue
      displayed.add(recommendation.uri)
      push(
        {
          kind: 'recommendation',
          key: `recommendation:${recommendation.key}`,
          item: recommendation,
          mixed: true,
        },
        false,
      )
      activityCount = 0
      gap = nextGap()
    }
  }

  if (atEnd) {
    const remaining = recommendations.slice(nextRecommendation)
    let hasRecommendationHeader = false
    for (const item of remaining) {
      if (displayed.has(item.uri)) continue
      displayed.add(item.uri)
      if (!hasRecommendationHeader) {
        rows.push({
          kind: 'recommendationsHeader',
          key: 'recommended',
          caughtUp: contentCount > 0,
        })
        hasRecommendationHeader = true
      }
      push({
        kind: 'recommendation',
        key: `recommendation:${item.key}`,
        item,
        mixed: false,
      })
    }
  }
  return rows
}
