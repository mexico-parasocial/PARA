import {useEffect, useRef, useState} from 'react'
import {ScrollView, View} from 'react-native'
import {setStringAsync} from 'expo-clipboard'
import {Trans, useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {type PlatformNavigationProp} from '#/lib/routes/types'
import {type ShareResult, shareUrl} from '#/lib/sharing'
import {logger} from '#/logger'
import {useAppendMessageDraft} from '#/state/messages/message-drafts'
import {useSession} from '#/state/session'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {SendViaChatDialog} from '#/components/dms/dialogs/ShareViaChatDialog'
import {RecentChats} from '#/components/PostControls/ShareMenu/RecentChats'
import {Text} from '#/components/Typography'
import {useAgeAssurance} from '#/ageAssurance'
import {IS_WEB} from '#/env'
import {getSharePlatform, type SharePlatformId} from './catalog'
import {getInstalledSharePlatforms} from './detect'
import {
  hasPasteFallback,
  needsPaste,
  openSharePlatform,
  ShareOpenError,
} from './share'

export function ShareSheet({
  control,
  url,
  onSelectPostChat,
  onShareImage,
  onNativeShareResult,
  title,
  children,
}: {
  control: Dialog.DialogControlProps
  url: string
  onSelectPostChat?: (conversation: string) => void
  onShareImage?: () => void
  onNativeShareResult?: (result: ShareResult) => void
  title?: string
  children?: React.ReactNode
}) {
  const {t: l} = useLingui()
  const chatControl = Dialog.useDialogControl()
  const navigation = useNavigation<PlatformNavigationProp>()
  const appendDraft = useAppendMessageDraft()
  const {hasSession} = useSession()
  const aa = useAgeAssurance()
  const [hint, setHint] = useState<string>()
  const [installedTargets, setInstalledTargets] = useState<SharePlatformId[]>(
    [],
  )
  const operation = useRef(0)
  const targetLookup = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const loadTargets = () => {
    const id = ++targetLookup.current
    void getInstalledSharePlatforms().then(
      targets => {
        if (id === targetLookup.current) setInstalledTargets(targets)
      },
      () => {},
    )
  }

  const reset = () => {
    operation.current++
    targetLookup.current++
    clearTimeout(timer.current)
    timer.current = undefined
    setHint(undefined)
    setInstalledTargets([])
  }
  useEffect(
    () => () => {
      operation.current++
      targetLookup.current++
      clearTimeout(timer.current)
    },
    [],
  )

  const copy = async () => {
    clearTimeout(timer.current)
    const id = ++operation.current
    try {
      await setStringAsync(url)
      if (id === operation.current) setHint(l`Link copied.`)
    } catch {
      if (id === operation.current) setHint(l`Could not copy the link.`)
    }
  }

  const shareTo = (target: SharePlatformId) => {
    clearTimeout(timer.current)
    const id = ++operation.current
    const {label} = getSharePlatform(target)
    const content = {url, title: title ?? l`Share link`}
    const onError = () => {
      if (id === operation.current) setHint(l`Could not open ${label}.`)
    }
    const open = (paste: boolean) => {
      if (id !== operation.current) return
      return openSharePlatform(target, content, {paste}).then(
        result => {
          if (id !== operation.current) return
          if (!result.copiedLink) setHint(undefined)
          control.close()
        },
        error => {
          logger.warn('Could not open share destination', {
            platform: target,
            usedPasteFallback: paste,
            stage: error instanceof ShareOpenError ? error.stage : 'unknown',
            errorName:
              error instanceof ShareOpenError && error.cause instanceof Error
                ? error.cause.name
                : 'Unknown',
          })
          if (!paste && hasPasteFallback(target) && id === operation.current) {
            showPasteHint()
          } else {
            onError()
          }
        },
      )
    }
    const showPasteHint = () => {
      setHint(l`Paste the link in ${label}.`)
      timer.current = setTimeout(() => void open(true), 800)
    }
    if (needsPaste(target)) showPasteHint()
    else void open(false)
  }

  const openConversation = (conversation: string) => {
    if (onSelectPostChat) {
      onSelectPostChat(conversation)
    } else {
      appendDraft(conversation, url)
      navigation.navigate('MessagesConversation', {conversation})
    }
  }

  return (
    <>
      <Dialog.Outer control={control} onOpen={loadTargets} onClose={reset}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={l`Share`}>
          <View style={a.gap_sm}>
            <Button label={l`Copy link`} onPress={() => void copy()}>
              <ButtonText>
                <Trans>Copy link</Trans>
              </ButtonText>
            </Button>
            {!IS_WEB ? (
              <>
                <Button
                  label={l`Share via another app`}
                  onPress={() => {
                    reset()
                    control.close(() => {
                      void shareUrl(url).then(result => {
                        if (result) onNativeShareResult?.(result)
                      })
                    })
                  }}>
                  <ButtonText>
                    <Trans>Share via another app</Trans>
                  </ButtonText>
                </Button>
                {onShareImage && (
                  <Button
                    label={l`Share post as an image`}
                    onPress={() => control.close(onShareImage)}>
                    <ButtonText>
                      <Trans>Share post as an image</Trans>
                    </ButtonText>
                  </Button>
                )}
                {installedTargets.length > 0 ? (
                  <ScrollView
                    horizontal
                    contentContainerStyle={a.gap_sm}
                    showsHorizontalScrollIndicator={false}>
                    {installedTargets.map(target => {
                      const platform = getSharePlatform(target)
                      return (
                        <Button
                          key={target}
                          color="secondary"
                          label={l`Share via ${platform.label}`}
                          onPress={() => shareTo(target)}>
                          <ButtonText>{platform.label}</ButtonText>
                        </Button>
                      )
                    })}
                  </ScrollView>
                ) : null}
              </>
            ) : null}
            {hasSession && aa.state.access === aa.Access.Full ? (
              <>
                <RecentChats onSelectConversation={openConversation} />
                <Button
                  label={l`Send via chat`}
                  onPress={() => control.close(() => chatControl.open())}>
                  <ButtonText>
                    <Trans>Send via chat</Trans>
                  </ButtonText>
                </Button>
              </>
            ) : null}
            {children}
            {hint ? <Text accessibilityLiveRegion="polite">{hint}</Text> : null}
          </View>
          <Dialog.Close />
        </Dialog.ScrollableInner>
      </Dialog.Outer>
      <SendViaChatDialog
        control={chatControl}
        title={l`Send to…`}
        onSelectChat={openConversation}
      />
    </>
  )
}
