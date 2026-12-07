import {useState} from 'react'
import {plural} from '@lingui/core/macro'
import {Plural, Trans, useLingui} from '@lingui/react/macro'

import {useSession} from '#/state/session'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {useFormatPostStatCount} from '#/components/PostControls/util'
import * as Tooltip from '#/components/Tooltip'
import {useAgeAssurance} from '#/ageAssurance'
import {useAnalytics} from '#/analytics'
import {type app} from '#/lexicons'

export function PostViewCount({post}: {post: app.bsky.feed.defs.PostView}) {
  const {t: l} = useLingui()
  const ax = useAnalytics()
  const {currentAccount} = useSession()
  const {flags, state, Access} = useAgeAssurance()
  const [visible, setVisible] = useState(false)
  const formatCount = useFormatPostStatCount()
  const count = post.viewCount

  if (
    !ax.features.enabled(ax.features.PostViewCountsEnable) ||
    currentAccount?.did !== post.author.did ||
    state.access !== Access.Full ||
    !flags.hasDeclaredAge ||
    flags.isDeclaredUnderAdultAge ||
    count === undefined ||
    !Number.isSafeInteger(count) ||
    count < 100
  ) {
    return null
  }

  const fullCount = l({
    message: plural(count, {one: '# view', other: '# views'}),
    comment: 'Private post view count.',
  })
  const compactCount = formatCount(count)
  const explanation = l`This view count estimates how often your post was seen in Bluesky’s apps. Only you can see this number.`
  return (
    <Tooltip.Outer visible={visible} onVisibleChange={setVisible}>
      <Tooltip.Target>
        <Button
          testID="postViewCount"
          label={fullCount}
          accessibilityHint={l`Shows how view counts work`}
          accessibilityState={{expanded: visible}}
          size="tiny"
          color="secondary"
          variant="ghost"
          onPress={() => setVisible(value => !value)}>
          <ButtonText style={a.text_xs}>
            <Trans comment="Private post view count. The count may use compact notation.">
              {compactCount} <Plural value={count} one="view" other="views" />
            </Trans>
          </ButtonText>
        </Button>
      </Tooltip.Target>
      <Tooltip.BubbleText label={explanation}>{explanation}</Tooltip.BubbleText>
    </Tooltip.Outer>
  )
}
