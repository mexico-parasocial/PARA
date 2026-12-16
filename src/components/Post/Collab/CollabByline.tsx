import {Pressable, View} from 'react-native'
import {Plural, Trans, useLingui} from '@lingui/react/macro'

import {moderateProfile} from '#/lib/moderation/subjects'
import {NON_BREAKING_SPACE} from '#/lib/strings/constants'
import {sanitizeDisplayName} from '#/lib/strings/display-names'
import {sanitizeHandle} from '#/lib/strings/handles'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {UserAvatar} from '#/view/com/util/UserAvatar'
import {atoms as a, useTheme, web} from '#/alf'
import {AvatarStack} from '#/components/AvatarStack'
import * as Dialog from '#/components/Dialog'
import {CollaboratorsDialog} from '#/components/Post/Collab/CollaboratorsDialog'
import {Text} from '#/components/Typography'
import {type app, type com} from '#/lexicons'

function nameOf(profile: app.bsky.actor.defs.ProfileViewBasic) {
  return sanitizeDisplayName(
    profile.displayName || sanitizeHandle(profile.handle),
  )
}

/** True when the post has co-authors worth showing in its header. */
export function hasCollaborators(
  collab: com.para.feed.defs.CollabView | undefined,
): collab is com.para.feed.defs.CollabView {
  return !!collab?.collaborators.length
}

/**
 * A collab post's co-authors. `inline` continues the author's name ("and luis",
 * "and 3 more"); `standalone` stands on its own line under the author header
 * ("With luis", "With 3 collaborators"), with their avatars. Pressing either
 * opens the Colaboradores sheet.
 */
export function CollabByline({
  postUri,
  author,
  collab,
  variant = 'inline',
}: {
  postUri: string
  author: app.bsky.actor.defs.ProfileViewBasic
  collab: com.para.feed.defs.CollabView
  variant?: 'inline' | 'standalone'
}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const control = Dialog.useDialogControl()
  const collaborators = collab.collaborators
  if (!collaborators.length) return null
  const first = nameOf(collaborators[0])
  const textSize = a.text_md
  const names = collaborators.map(nameOf).join(', ')
  const standalone = variant === 'standalone'

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={l`With ${names}. View collaborators.`}
        accessibilityHint=""
        hitSlop={{top: 8, bottom: 8}}
        onPress={() => control.open()}
        style={[
          a.flex_shrink,
          standalone && [a.flex_row, a.align_center, a.gap_sm],
          web({cursor: 'pointer'}),
        ]}
        testID="collabByline">
        {standalone && <AvatarStack profiles={collaborators} size={22} />}
        {standalone ? (
          <Text
            emoji
            numberOfLines={1}
            style={[a.flex_shrink, textSize, a.leading_snug, t.atoms.text]}>
            {collaborators.length === 1 ? (
              <Trans>
                With <Text style={[textSize, a.font_semi_bold]}>{first}</Text>
              </Trans>
            ) : (
              <Trans>
                With{' '}
                <Text style={[textSize, a.font_semi_bold]}>
                  <Plural
                    value={collaborators.length}
                    one="# collaborator"
                    other="# collaborators"
                  />
                </Text>
              </Trans>
            )}
          </Text>
        ) : (
          <Text
            emoji
            numberOfLines={1}
            style={[textSize, a.leading_tight, t.atoms.text]}>
            {/* A plain leading space collapses on web, where this text
                starts its own flex item; PostMeta spaces the handle the same
                way. */}
            {NON_BREAKING_SPACE}
            {collaborators.length === 1 ? (
              <Trans>
                and <Text style={[textSize, a.font_semi_bold]}>{first}</Text>
              </Trans>
            ) : (
              <>
                <Text style={[textSize, a.font_semi_bold]}>
                  <Plural
                    value={collaborators.length}
                    one="and # more"
                    other="and # more"
                  />
                </Text>
              </>
            )}
          </Text>
        )}
      </Pressable>
      <CollaboratorsDialog
        control={control}
        postUri={postUri}
        author={author}
        collab={collab}
      />
    </>
  )
}

/**
 * The first collaborator's avatar, tucked against the bottom corner of the
 * author's, so the two read as one byline.
 */
export function CollabAvatarBadge({
  collab,
  authorSize,
}: {
  collab: com.para.feed.defs.CollabView
  authorSize: number
}) {
  const t = useTheme()
  const moderationOpts = useModerationOpts()
  const first = collab.collaborators[0]
  if (!first || !moderationOpts) return null
  const size = Math.round(authorSize * 0.5)
  const border = 2
  return (
    <View
      pointerEvents="none"
      style={[
        a.absolute,
        a.rounded_full,
        t.atoms.bg,
        {
          right: -border * 2,
          bottom: -border * 2,
          padding: border,
        },
      ]}>
      <UserAvatar
        size={size}
        avatar={first.avatar}
        type={first.associated?.labeler ? 'labeler' : 'user'}
        moderation={moderateProfile(first, moderationOpts).ui('avatar')}
      />
    </View>
  )
}
