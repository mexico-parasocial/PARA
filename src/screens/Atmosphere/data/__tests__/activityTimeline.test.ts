import {asDatetimeString} from '@atproto/syntax'

import {getActivityRows, legacyTimeline, timeline} from '../activityTimeline'

const actor = {
  $type: 'app.bsky.actor.defs#profileViewBasic',
  did: 'did:plc:abcdefghijklmnopqrstuvwx',
  handle: 'author.example',
} as const
const collection = 'site.standard.document'
const indexedAt = asDatetimeString('2026-11-20T12:00:00.000Z')
const cid = 'bafyreiesrpabh4yf24sxxsdskve4w3jmorn3rv6gk4k3vs3fqmlxaur22u'

function subject(key: string) {
  return {
    ref: {uri: `at://${actor.did}/${collection}/${key}`, cid},
    view: {
      $type: 'app.bsky.embed.external#viewArticle',
      uri: `https://author.example/${key}`,
      title: key,
      description: '',
    },
  } as const
}

describe('getActivityRows', () => {
  it('keeps unseen activity in the actor group and deduplicates hydrated subjects across pages', () => {
    const first = subject('first')
    const second = subject('second')
    const related = {ref: second.ref, subject: second.ref.uri, indexedAt}
    const group = {
      $type: timeline.activityActorGroup.$type,
      actor: actor.did,
      collection: collection as typeof collection,
      indexedAt,
      subjects: [first],
      activities: [
        {ref: first.ref, subject: first.ref.uri, indexedAt},
        related,
      ],
    }
    const repeated = {
      $type: timeline.activityItem.$type,
      ref: first.ref,
      subject: first,
      actor: actor.did,
      collection: collection as typeof collection,
      indexedAt,
    }

    const rows = getActivityRows([
      {
        version: 2,
        data: {feed: [group], relatedViews: [actor]},
      },
      {
        version: 2,
        data: {feed: [repeated], relatedViews: []},
      },
    ])

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      record: {...first.ref, indexedAt},
      actor,
      related: [related],
    })
  })

  it('still reads the legacy feed when the server only supports V1', () => {
    const first = subject('first')
    const item = {
      $type: legacyTimeline.activityItem.$type,
      record: {...first.ref, indexedAt},
      collection: collection as typeof collection,
      view: first.view,
      viewerState: {subscribed: true},
    }

    const rows = getActivityRows([
      {
        version: 1,
        data: {feed: [item]},
      },
    ])

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({record: item.record, view: item.view})
  })
})
