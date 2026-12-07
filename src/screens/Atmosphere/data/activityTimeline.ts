import {type DidString} from '@atproto/syntax'

import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'

export const legacyTimeline = app.bsky.unspecced.getAtmosphereTimeline
export const timeline = app.bsky.unspecced.getAtmosphereTimelineV2

export type Activity = Omit<
  app.bsky.unspecced.getAtmosphereTimeline.ActivityItem,
  'viewerState' | 'relatedActivity' | 'record'
> & {
  record: Omit<
    app.bsky.unspecced.getAtmosphereTimeline.ActivityRecord,
    '$type' | 'cid'
  > & {cid?: string}
  actor?: app.bsky.actor.defs.ProfileViewBasic
  count?: number
  related?: app.bsky.unspecced.getAtmosphereTimelineV2.ActivityActorGroup['activities']
}

type Page =
  | {version: 1; data: app.bsky.unspecced.getAtmosphereTimeline.$OutputBody}
  | {version: 2; data: app.bsky.unspecced.getAtmosphereTimelineV2.$OutputBody}

function readPage(page: Page): Activity[] {
  if (page.version === 1) {
    return page.data.feed.flatMap(entry =>
      bsky.isType(legacyTimeline.activityGroup, entry)
        ? entry.items.map(item => ({
            ...item,
            count: item.relatedActivity?.length,
          }))
        : bsky.isType(legacyTimeline.activityItem, entry)
          ? [{...entry, count: entry.relatedActivity?.length}]
          : [],
    )
  }

  const actors = new Map<DidString, app.bsky.actor.defs.ProfileViewBasic>()
  for (const profile of page.data.relatedViews) {
    if (bsky.matches(app.bsky.actor.defs.profileViewBasic, profile)) {
      actors.set(profile.did, profile)
    }
  }

  return page.data.feed.flatMap((entry): Activity[] => {
    if (bsky.isType(timeline.activityItem, entry)) {
      return [
        {
          record: {...entry.subject.ref, indexedAt: entry.indexedAt},
          collection: entry.collection,
          view: entry.subject.view,
          bskyPostRef: entry.subject.bskyPostRef,
          actor: actors.get(entry.actor),
          count: entry.relatedActivity?.length,
        },
      ]
    }
    if (bsky.isType(timeline.activitySubjectGroup, entry)) {
      return [
        {
          record: {...entry.subject.ref, indexedAt: entry.indexedAt},
          collection: entry.collection,
          view: entry.subject.view,
          bskyPostRef: entry.subject.bskyPostRef,
          actor: actors.get(entry.activities[0]?.actor),
          count: entry.activities.length,
        },
      ]
    }
    if (bsky.isType(timeline.activityActorGroup, entry)) {
      const rendered = new Set(entry.subjects.map(subject => subject.ref.uri))
      const related = entry.activities.filter(
        activity => !rendered.has(activity.subject),
      )
      return entry.subjects.map((subject, index) => ({
        record: {
          ...subject.ref,
          indexedAt:
            entry.activities.find(
              activity => activity.subject === subject.ref.uri,
            )?.indexedAt ?? entry.indexedAt,
        },
        collection: entry.collection,
        view: subject.view,
        bskyPostRef: subject.bskyPostRef,
        actor: actors.get(entry.actor),
        related: index === 0 ? related : undefined,
      }))
    }
    return []
  })
}

// The same subject can be hydrated again in the next page or another group.
export function getActivityRows(pages: readonly Page[]): Activity[] {
  const rows = new Map<string, Activity>()
  for (const page of pages) {
    for (const item of readPage(page)) {
      if (item.view && !rows.has(item.record.uri))
        rows.set(item.record.uri, item)
    }
  }
  return [...rows.values()]
}
