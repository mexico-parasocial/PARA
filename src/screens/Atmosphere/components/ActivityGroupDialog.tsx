import {useState} from 'react'
import {View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'
import {useInfiniteQuery} from '@tanstack/react-query'

import {isUnsupportedMethodError} from '#/lib/api/unsupported-method'
import {useAppviewClient} from '#/state/session'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {type Activity} from '../data/activityTimeline'

const PAGE_SIZE = 10
type Related = NonNullable<Activity['related']>

export function ActivityGroupDialog({
  control,
  activities,
  collection,
  actor,
  renderItem,
}: {
  control: Dialog.DialogControlProps
  activities: Related
  collection: Activity['collection']
  actor: Activity['actor']
  renderItem: (item: Activity) => React.ReactNode
}) {
  const {t: l} = useLingui()
  const [open, setOpen] = useState(false)
  const client = useAppviewClient()
  const query = useInfiniteQuery({
    enabled: open,
    queryKey: ['atmosphereActivityGroup', client.did, activities],
    initialPageParam: 0,
    queryFn: async ({pageParam, signal}) => {
      const page = activities.slice(pageParam, pageParam + PAGE_SIZE)
      const records = page.map(activity =>
        activity.ref.uri === activity.subject
          ? {uri: activity.ref.uri, cid: activity.ref.cid}
          : {uri: activity.subject},
      )
      const views = await client
        .call(app.bsky.unspecced.getAtmosphereRecordViews, {records}, {signal})
        .then(
          result => result.views,
          error => {
            if (!isUnsupportedMethodError(error)) throw error
            return Promise.all(
              records.map(record =>
                client.call(
                  app.bsky.unspecced.getAtmosphereRecordView,
                  record,
                  {signal},
                ),
              ),
            )
          },
        )
      // The batch endpoint returns one wrapper per input, even without a view.
      return views.flatMap(({view}, index): Activity[] => {
        const activity = page[index]
        const external = app.bsky.embed.external
        const hasRefs =
          bsky.isType(external.viewArticle, view) ||
          bsky.isType(external.viewArticlePublication, view) ||
          bsky.isType(external.viewGallery, view) ||
          bsky.isType(external.viewLivestream, view)
        return activity && hasRefs
          ? [
              {
                record: {
                  uri: activity.subject,
                  cid:
                    records[index].cid ??
                    view.associatedRefs?.find(
                      ref => ref.uri === activity.subject,
                    )?.cid,
                  indexedAt: activity.indexedAt,
                },
                collection,
                view,
                actor,
              },
            ]
          : []
      })
    },
    getNextPageParam: (_, __, offset) =>
      offset + PAGE_SIZE < activities.length ? offset + PAGE_SIZE : undefined,
  })
  const seen = new Set<string>()
  const items = (query.data?.pages.flat() ?? []).filter(item => {
    if (seen.has(item.record.uri)) return false
    seen.add(item.record.uri)
    return true
  })

  return (
    <Dialog.Outer
      control={control}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}>
      <Dialog.Handle />
      <Dialog.ScrollableInner label={l`Related activity`}>
        <View style={a.gap_md}>
          {items.map(item => (
            <View key={item.record.uri}>{renderItem(item)}</View>
          ))}
          {query.isPending || query.isFetchingNextPage ? (
            <Loader size="md" />
          ) : null}
          {query.isError || query.hasNextPage ? (
            <Button
              label={query.isError ? l`Try again` : l`Load more`}
              disabled={query.isFetching}
              onPress={() => {
                if (query.hasNextPage) void query.fetchNextPage()
                else void query.refetch()
              }}>
              <ButtonText>
                {query.isError ? (
                  <Trans>Try again</Trans>
                ) : (
                  <Trans>Load more</Trans>
                )}
              </ButtonText>
            </Button>
          ) : !query.isPending && !items.length ? (
            <Text>
              <Trans>No related activity is available.</Trans>
            </Text>
          ) : null}
        </View>
        <Dialog.Close />
      </Dialog.ScrollableInner>
    </Dialog.Outer>
  )
}
