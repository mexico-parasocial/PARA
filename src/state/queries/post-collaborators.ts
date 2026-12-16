import {type AtUriString, type DatetimeString} from '@atproto/syntax'
import {useQuery} from '@tanstack/react-query'

import {STALE} from '#/state/queries'
import {createQueryKey} from '#/state/queries/util'
import {useAgent, useSession} from '#/state/session'
import {type app, com} from '#/lexicons'

const RQKEY_ROOT = 'post-collaborators'

/** The response depends on the viewer: only the author sees pending invites. */
export const createPostCollaboratorsQueryKey = ({
  postUri,
  viewerDid,
}: {
  postUri: string
  viewerDid?: string
}) => createQueryKey(RQKEY_ROOT, {postUri, viewerDid})

export type PostCollaborators = com.para.feed.getPostCollaborators.$OutputBody

/**
 * The Colaboradores sheet. `placeholder` is built from the post view's
 * `collab` field, so the sheet renders before the request returns.
 */
export function usePostCollaboratorsQuery({
  postUri,
  enabled,
  placeholder,
}: {
  postUri: string
  enabled: boolean
  placeholder?: {
    author: app.bsky.actor.defs.ProfileViewBasic
    collab: com.para.feed.defs.CollabView
  }
}) {
  const agent = useAgent()
  const {currentAccount} = useSession()
  return useQuery<PostCollaborators>({
    staleTime: STALE.SECONDS.THIRTY,
    enabled,
    queryKey: createPostCollaboratorsQueryKey({
      postUri,
      viewerDid: currentAccount?.did,
    }),
    queryFn: () =>
      agent.appviewClient.call(com.para.feed.getPostCollaborators, {
        post: postUri as AtUriString,
      }),
    placeholderData: placeholder
      ? {
          post: postUri as AtUriString,
          author: placeholder.author,
          collaborators: placeholder.collab.collaborators.map(actor => ({
            actor,
            state: 'accepted',
            // Not shown; replaced when the request returns.
            invitedAt: new Date(0).toISOString() as DatetimeString,
          })),
        }
      : undefined,
  })
}
