import {useEffect, useRef, useState} from 'react'
import {View} from 'react-native'
import {captureRef, releaseCapture} from 'react-native-view-shot'
import {LinearGradient} from 'expo-linear-gradient'
import {isAvailableAsync, shareAsync} from 'expo-sharing'
import {InstagramStory} from '@bsky.app/expo-bluesky-swiss-army'
import {Trans, useLingui} from '@lingui/react/macro'

import {useSaveImageToMediaLibrary} from '#/lib/media/save-image'
import {logger} from '#/logger'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_NATIVE} from '#/env'
import {type app} from '#/lexicons'

const instagramAppId = process.env.EXPO_PUBLIC_INSTAGRAM_APP_ID?.trim()

export function canSharePostImage(
  post: app.bsky.feed.defs.PostView,
  record: app.bsky.feed.post.Main,
) {
  return (
    IS_NATIVE &&
    Boolean(record.text.trim()) &&
    !post.author.labels?.some(label => label.val === '!no-unauthenticated') &&
    !post.labels?.length
  )
}

export function SharePostImageDialog({
  post,
  record,
  control,
}: {
  post: app.bsky.feed.defs.PostView
  record: app.bsky.feed.post.Main
  control: Dialog.DialogControlProps
}) {
  const {t: l} = useLingui()

  return (
    <Dialog.Outer control={control}>
      <Dialog.Handle />
      <Dialog.ScrollableInner label={l`Share post as an image`}>
        <PostImagePreview post={post} text={record.text} />
        <Dialog.Close />
      </Dialog.ScrollableInner>
    </Dialog.Outer>
  )
}

function PostImagePreview({
  post,
  text,
}: {
  post: app.bsky.feed.defs.PostView
  text: string
}) {
  const {t: l} = useLingui()
  const captureTarget = useRef<React.ComponentRef<typeof View>>(null)
  const saveImage = useSaveImageToMediaLibrary()
  const [night, setNight] = useState(false)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const [instagramAvailable, setInstagramAvailable] = useState(false)

  useEffect(() => {
    if (!instagramAppId || !/^[0-9]+$/.test(instagramAppId)) return
    let active = true
    void InstagramStory.isAvailable().then(
      available => {
        if (active) setInstagramAvailable(available)
      },
      () => {},
    )
    return () => {
      active = false
    }
  }, [])

  const exportImage = async (action: 'share' | 'save' | 'instagram') => {
    if (inFlight.current || !captureTarget.current) return
    inFlight.current = true
    setBusy(true)
    let uri: string | undefined
    try {
      if (action === 'share' && !(await isAvailableAsync())) {
        Toast.show(l`Sharing images is unavailable on this device.`, {
          type: 'error',
        })
        return
      }
      uri = await captureRef(captureTarget, {format: 'png', result: 'tmpfile'})
      if (action === 'save') {
        await saveImage(uri)
      } else if (action === 'instagram' && instagramAppId) {
        await InstagramStory.share(instagramAppId, uri)
      } else {
        await shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: l`Share post as an image`,
        })
      }
    } catch (error) {
      logger.error('Post image export failed', {
        action,
        errorName: error instanceof Error ? error.name : 'Unknown',
      })
      Toast.show(
        action === 'instagram'
          ? l`Could not open Instagram Stories.`
          : l`Could not export the post image.`,
        {type: 'error'},
      )
    } finally {
      if (uri) releaseCapture(uri)
      setBusy(false)
      inFlight.current = false
    }
  }

  return (
    <View style={a.gap_lg}>
      <View
        ref={captureTarget}
        collapsable={false}
        style={[a.rounded_md, a.overflow_hidden]}>
        <LinearGradient
          colors={night ? ['#151d43', '#384784'] : ['#72b8f4', '#e2f3fe']}
          style={a.p_xl}>
          <View
            style={[
              a.rounded_md,
              a.p_lg,
              a.gap_sm,
              {backgroundColor: night ? '#13192c' : '#ffffff'},
            ]}>
            <Text
              emoji
              style={[
                a.text_lg,
                a.font_bold,
                {color: night ? '#f6f7ff' : '#141d37'},
              ]}>
              {post.author.displayName || post.author.handle}
            </Text>
            <Text style={{color: night ? '#b8c4ee' : '#465678'}}>
              @{post.author.handle}
            </Text>
            <Text
              emoji
              style={[
                a.text_lg,
                a.leading_snug,
                {color: night ? '#f6f7ff' : '#141d37'},
              ]}>
              {text}
            </Text>
          </View>
        </LinearGradient>
      </View>
      <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
        <Button
          label={night ? l`Use day theme` : l`Use night theme`}
          onPress={() => setNight(value => !value)}
          disabled={busy}>
          <ButtonText>
            {night ? (
              <Trans>Use day theme</Trans>
            ) : (
              <Trans>Use night theme</Trans>
            )}
          </ButtonText>
        </Button>
        <Button
          color="primary"
          label={l`Share image`}
          onPress={() => void exportImage('share')}
          disabled={busy}>
          <ButtonText>
            <Trans>Share image</Trans>
          </ButtonText>
        </Button>
        {instagramAvailable && (
          <Button
            label={l`Instagram Stories`}
            onPress={() => void exportImage('instagram')}
            disabled={busy}>
            <ButtonText>
              <Trans>Instagram Stories</Trans>
            </ButtonText>
          </Button>
        )}
        <Button
          label={l`Save image`}
          onPress={() => void exportImage('save')}
          disabled={busy}>
          <ButtonText>
            <Trans>Save image</Trans>
          </ButtonText>
        </Button>
      </View>
    </View>
  )
}
