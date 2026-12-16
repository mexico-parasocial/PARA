import {mixActivityFeed} from '../mixActivityFeed'

const activity = (start: number, count: number) =>
  Array.from({length: count}, (_, index) => ({
    key: String(start + index),
    uri: `https://example.com/posts/${start + index}`,
  }))

const recommendations = activity(100, 8)
const interstitials = ['featuredApps', 'featuredPublications'] as const

it('preserves previously displayed rows as more timeline pages arrive', () => {
  const firstPage = activity(0, 22)
  const shared = {
    recommendations,
    interstitials: [...interstitials],
    atEnd: false,
    recommendationId: 'batch-1',
  }
  const first = mixActivityFeed({...shared, pages: [firstPage]})
  const next = mixActivityFeed({
    ...shared,
    pages: [firstPage, activity(22, 10)],
  })
  expect(next.slice(0, first.length)).toEqual(first)
  expect(
    first.filter(row => row.kind === 'interstitial').map(row => row.key),
  ).toEqual(interstitials)
})

it('deduplicates a late activity page against recommendations and adjacent pages', () => {
  const first = activity(0, 20)
  const [recommendation] = recommendations
  const feed = mixActivityFeed({
    pages: [first, [first[19], recommendation]],
    recommendations,
    interstitials: [],
    atEnd: true,
  })
  const content = feed.flatMap(row =>
    row.kind === 'activity' || row.kind === 'recommendation'
      ? [row.item.uri]
      : [],
  )
  expect(content).toHaveLength(new Set(content).size)
  expect(content).toContain(recommendation.uri)
  expect(feed.find(row => row.kind === 'recommendationsHeader')).toMatchObject({
    caughtUp: true,
  })
})

it('shows recommendations when the viewer has no timeline entries', () => {
  const feed = mixActivityFeed({
    pages: [],
    recommendations,
    interstitials: [],
    atEnd: true,
  })
  expect(feed[0]).toMatchObject({
    kind: 'recommendationsHeader',
    caughtUp: false,
  })
  expect(feed.slice(1)).toHaveLength(recommendations.length)
})

it('does not repeat article recommendations that are already on the same timeline page', () => {
  const feed = mixActivityFeed({
    pages: [activity(0, 22)],
    recommendations: [activity(20, 1)[0]],
    interstitials: [],
    atEnd: true,
  })
  expect(feed).toHaveLength(22)
  expect(feed.every(row => row.kind === 'activity')).toBe(true)
})
