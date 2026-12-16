import {View} from 'react-native'
import {plural} from '@lingui/core/macro'
import {Trans, useLingui} from '@lingui/react/macro'

import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {usePostCollaboratorsQuery} from '#/state/queries/post-collaborators'
import {atoms as a, useTheme} from '#/alf'
import * as Dialog from '#/components/Dialog'
import * as ProfileCard from '#/components/ProfileCard'
import {Text} from '#/components/Typography'
import {type app, type com} from '#/lexicons'

/**
 * The Colaboradores sheet: the author first, then the co-authors in the
 * author's order, each with a Follow button. The author also sees who has not
 * answered yet.
 */
export function CollaboratorsDialog({
  control,
  postUri,
  author,
  collab,
}: {
  control: Dialog.DialogControlProps
  postUri: string
  author: app.bsky.actor.defs.ProfileViewBasic
  collab: com.para.feed.defs.CollabView
}) {
  return (
    <Dialog.Outer control={control}>
      <Dialog.Handle />
      <Inner
        control={control}
        postUri={postUri}
        author={author}
        collab={collab}
      />
    </Dialog.Outer>
  )
}

function Inner({
  control,
  postUri,
  author,
  collab,
}: {
  control: Dialog.DialogControlProps
  postUri: string
  author: app.bsky.actor.defs.ProfileViewBasic
  collab: com.para.feed.defs.CollabView
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const moderationOpts = useModerationOpts()
  const {data} = usePostCollaboratorsQuery({
    postUri,
    enabled: true,
    placeholder: {author, collab},
  })

  const accepted = (data?.collaborators ?? []).filter(
    c => c.state === 'accepted',
  )
  const pending = (data?.collaborators ?? []).filter(c => c.state === 'pending')
  const people = [data?.author ?? author, ...accepted.map(c => c.actor)]

  return (
    <Dialog.ScrollableInner
      label={l`Collaborators`}
      style={[a.gap_md]}
      testID="collaboratorsDialog">
      <Text style={[a.text_xl, a.font_bold, a.text_center, a.pb_sm]}>
        <Trans>Collaborators</Trans>
      </Text>
      <View style={[a.gap_lg]}>
        {moderationOpts &&
          people.map(profile => (
            // ProfileCard.Link is an anchor, so the Follow button inside it is
            // not a button nested in a button on web.
            <ProfileCard.Link
              key={profile.did}
              profile={profile}
              onPress={() => control.close()}
              testID={`collaboratorsDialog-${profile.handle}`}>
              <ProfileCard.Card
                profile={profile}
                moderationOpts={moderationOpts}
              />
            </ProfileCard.Link>
          ))}
      </View>
      {pending.length > 0 && (
        <View style={[a.pt_sm, a.gap_xs]}>
          <Text
            style={[a.text_sm, a.font_semi_bold, t.atoms.text_contrast_medium]}>
            {plural(pending.length, {
              one: '# invitation not answered yet',
              other: '# invitations not answered yet',
            })}
          </Text>
          {pending.map(c => (
            <Text
              key={c.actor.did}
              emoji
              style={[a.text_sm, t.atoms.text_contrast_medium]}>
              {c.actor.displayName || c.actor.handle}
            </Text>
          ))}
        </View>
      )}
      <Dialog.Close />
    </Dialog.ScrollableInner>
  )
}
