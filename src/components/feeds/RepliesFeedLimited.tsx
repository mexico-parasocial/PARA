import {useLingui} from '@lingui/react/macro'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'

export function RepliesFeedLimited({hasPosts = false}: {hasPosts?: boolean}) {
  const {t: l} = useLingui()
  const t = useTheme()
  return (
    <Text style={[a.p_lg, a.text_center, t.atoms.text_contrast_medium]}>
      {hasPosts
        ? l({
            message:
              'No more posts or replies found in recent activity. Older posts are unavailable at this time.',
            comment:
              'Shown after some posts or replies when the client cannot fill the replies feed. Activity includes posts, replies and reposts.',
          })
        : l({
            message:
              'No posts or replies found in recent activity. Older posts are unavailable at this time.',
            comment:
              'Shown when no posts or replies could be displayed because the client cannot fill the replies feed. Activity includes posts, replies and reposts.',
          })}
    </Text>
  )
}
