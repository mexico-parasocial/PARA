import {memo, useMemo, useState} from 'react'
import {type Insets} from 'react-native'
import {AtUri} from '@atproto/syntax'
import {type RichText as RichTextAPI} from '@bsky/sdk/richtext'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans, useLingui as useLinguiMacro} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'
import {useQueryClient} from '@tanstack/react-query'

import {makeProfileLink} from '#/lib/routes/links'
import {type PlatformNavigationProp} from '#/lib/routes/types'
import {shareUrl} from '#/lib/sharing'
import {toShareUrl} from '#/lib/strings/url-helpers'
import {type Shadow} from '#/state/cache/post-shadow'
import {precachePost} from '#/state/queries/post'
import {useRequireAuth, useSession} from '#/state/session'
import {EventStopper} from '#/view/com/util/EventStopper'
import {native} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import {useDialogControl} from '#/components/Dialog'
import {ArrowShareRight_Stroke2_Corner2_Rounded as ArrowShareRightIcon} from '#/components/icons/ArrowShareRight'
import * as Menu from '#/components/Menu'
import {useMenuControl} from '#/components/Menu'
import {ShareSheet} from '#/components/ShareDialog/ShareSheet'
import {Text} from '#/components/Typography'
import {useAnalytics} from '#/analytics'
import {IS_NATIVE} from '#/env'
import {useFeedFeedbackContext} from '#/features/feedFeedback'
import {type app} from '#/lexicons'
import {usePostBookmark} from '../BookmarkButton'
import {PostControlButton, PostControlButtonIcon} from '../PostControlButton'
import {ShareMenuItems} from './ShareMenuItems'
import {canSharePostImage, SharePostImageDialog} from './SharePostImageDialog'

let ShareMenuButton = ({
  testID,
  post,
  big,
  record,
  richText,
  timestamp,
  threadgateRecord,
  onShare,
  hitSlop,
  logContext,
}: {
  testID: string
  post: Shadow<app.bsky.feed.defs.PostView>
  big?: boolean
  record: app.bsky.feed.post.Main
  richText: RichTextAPI
  timestamp: string
  threadgateRecord?: app.bsky.feed.threadgate.Main
  onShare: () => void
  hitSlop?: Insets
  logContext: 'FeedItem' | 'PostThreadItem' | 'Post' | 'ImmersiveVideo'
}): React.ReactNode => {
  const ax = useAnalytics()
  const {_} = useLingui()
  const {feedDescriptor} = useFeedFeedbackContext()

  const shareControl = useDialogControl()
  const shareDestinationsEnabled =
    IS_NATIVE && ax.features?.enabled(ax.features.ShareDestinationsEnable)
  const menuControl = useMenuControl()
  const [hasBeenOpen, setHasBeenOpen] = useState(false)
  const lazyMenuControl = useMemo(
    () => ({
      ...menuControl,
      open(options?: Parameters<typeof menuControl.open>[0]) {
        setHasBeenOpen(true)
        // HACK. We need the state update to be flushed by the time
        // menuControl.open() fires but RN doesn't expose flushSync.
        setTimeout(() => menuControl.open(options))

        ax.metric('post:share', {
          uri: post.uri,
          authorDid: post.author.did,
          logContext,
          feedDescriptor,
          postContext: big ? 'thread' : 'feed',
        })
      },
    }),
    [
      ax,
      menuControl,
      setHasBeenOpen,
      big,
      logContext,
      feedDescriptor,
      post.uri,
      post.author.did,
    ],
  )

  const onNativeLongPress = () => {
    ax.metric('share:press:nativeShare', {})
    const urip = new AtUri(post.uri)
    const href = makeProfileLink(post.author, 'post', urip.rkey)
    const url = toShareUrl(href)
    void shareUrl(url).then(result => {
      if (!result) return
      ax.metric('share:nativeShare:result', {
        uri: post.uri,
        authorDid: post.author.did,
        entryPoint: 'LongPress',
        ...result,
      })
    })
    onShare()
  }

  if (shareDestinationsEnabled) {
    return (
      <EventStopper onKeyDown={false}>
        <PostControlButton
          testID="postShareBtn"
          big={big}
          hitSlop={hitSlop}
          label={_(msg`Share post`)}
          onPress={() => {
            setHasBeenOpen(true)
            setTimeout(() => shareControl.open())
            ax.metric('post:share', {
              uri: post.uri,
              authorDid: post.author.did,
              logContext,
              feedDescriptor,
              postContext: big ? 'thread' : 'feed',
            })
            onShare()
          }}
          onLongPress={onNativeLongPress}>
          <PostControlButtonIcon icon={ArrowShareRightIcon} />
        </PostControlButton>
        {hasBeenOpen && (
          <PostShareSheet
            control={shareControl}
            post={post}
            record={record}
            logContext={logContext}
          />
        )}
      </EventStopper>
    )
  }

  return (
    <EventStopper onKeyDown={false}>
      <Menu.Root control={lazyMenuControl}>
        <Menu.Trigger label={_(msg`Open share menu`)}>
          {({props}) => {
            return (
              <PostControlButton
                testID="postShareBtn"
                big={big}
                label={props.accessibilityLabel}
                {...props}
                onLongPress={native(onNativeLongPress)}
                hitSlop={hitSlop}>
                <PostControlButtonIcon icon={ArrowShareRightIcon} />
              </PostControlButton>
            )
          }}
        </Menu.Trigger>
        {hasBeenOpen && (
          // Lazily initialized. Once mounted, they stay mounted.
          <ShareMenuItems
            testID={testID}
            post={post}
            record={record}
            richText={richText}
            timestamp={timestamp}
            threadgateRecord={threadgateRecord}
            onShare={onShare}
          />
        )}
      </Menu.Root>
    </EventStopper>
  )
}

ShareMenuButton = memo(ShareMenuButton)
export {ShareMenuButton}

function PostShareSheet({
  control,
  post,
  record,
  logContext,
}: {
  control: ReturnType<typeof useDialogControl>
  post: Shadow<app.bsky.feed.defs.PostView>
  record: app.bsky.feed.post.Main
  logContext: 'FeedItem' | 'PostThreadItem' | 'Post' | 'ImmersiveVideo'
}) {
  const {t: l} = useLinguiMacro()
  const ax = useAnalytics()
  const navigation = useNavigation<PlatformNavigationProp>()
  const queryClient = useQueryClient()
  const {hasSession} = useSession()
  const requireAuth = useRequireAuth()
  const {isBookmarked, toggleBookmark} = usePostBookmark({post, logContext})
  const href = makeProfileLink(post.author, 'post', new AtUri(post.uri).rkey)
  const imageControl = useDialogControl()
  const shareImage = canSharePostImage(post, record)
  return (
    <>
      <ShareSheet
        control={control}
        onShareImage={shareImage ? () => imageControl.open() : undefined}
        url={toShareUrl(href)}
        title={l`Post by ${post.author.displayName || post.author.handle}`}
        onSelectPostChat={conversation => {
          precachePost(queryClient, post.uri, post)
          navigation.navigate('MessagesConversation', {
            conversation,
            embed: post.uri,
          })
        }}
        onNativeShareResult={result =>
          ax.metric('share:nativeShare:result', {
            uri: post.uri,
            authorDid: post.author.did,
            entryPoint: 'ShareMenu',
            ...result,
          })
        }>
        {post.author.labels?.some(
          label => label.val === '!no-unauthenticated',
        ) ? (
          <Text>
            <Trans>This post is only visible to logged-in users.</Trans>
          </Text>
        ) : null}
        {hasSession ? (
          <Button
            label={isBookmarked ? l`Remove from saved posts` : l`Save post`}
            onPress={() => requireAuth(toggleBookmark)}>
            <ButtonText>
              {isBookmarked ? (
                <Trans>Remove from saved posts</Trans>
              ) : (
                <Trans>Save post</Trans>
              )}
            </ButtonText>
          </Button>
        ) : null}
      </ShareSheet>
      {shareImage && (
        <SharePostImageDialog
          post={post}
          record={record}
          control={imageControl}
        />
      )}
    </>
  )
}
