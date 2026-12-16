import {useState} from 'react'

import {useListConvosQuery} from '#/state/queries/messages/list-conversations'
import {useSession} from '#/state/session'
import {parseConvoView} from '#/components/dms/util'

export function useGroupChatSearch(
  searchText: string,
  enabled: boolean,
  isPeopleLoading: boolean,
) {
  const {currentAccount} = useSession()
  const [settledSearch, setSettledSearch] = useState(searchText)
  if (!isPeopleLoading && settledSearch !== searchText) {
    setSettledSearch(searchText)
  }

  const {data: recent} = useListConvosQuery({
    enabled,
    status: 'accepted',
    lockStatus: 'unlocked',
  })
  const hasAllConversations = !!recent && !recent.pages.at(-1)?.cursor
  const shouldFetch = enabled && !!searchText.trim() && !hasAllConversations
  const {data: groupPages, isPending} = useListConvosQuery({
    enabled: shouldFetch,
    status: 'accepted',
    lockStatus: 'unlocked',
    kind: 'group',
    limit: 100,
  })

  const query = settledSearch.trim().toLocaleLowerCase()
  const pages = hasAllConversations ? recent.pages : groupPages?.pages
  const groups =
    enabled && query
      ? (pages ?? []).flatMap(page =>
          page.convos.flatMap(view => {
            const convo = parseConvoView(view, currentAccount?.did)
            return convo?.kind === 'group' &&
              convo.details.name.toLocaleLowerCase().includes(query)
              ? [convo]
              : []
          }),
        )
      : []

  return {groups, isLoading: shouldFetch && isPending}
}
