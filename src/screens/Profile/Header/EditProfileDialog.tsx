import {useCallback, useEffect, useRef, useState} from 'react'
import {View} from 'react-native'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Plural, Trans} from '@lingui/react/macro'

import {MAX_DESCRIPTION, MAX_DISPLAY_NAME, urls} from '#/lib/constants'
import {useCallOnce} from '#/lib/once'
import {cleanError} from '#/lib/strings/errors'
import {isOverMaxGraphemeCount} from '#/lib/strings/helpers'
import {logger} from '#/logger'
import {type ImageMeta} from '#/state/gallery'
import {useProfileUpdateMutation} from '#/state/queries/profile'
import {ErrorMessage} from '#/view/com/util/error/ErrorMessage'
import {EditableUserAvatar} from '#/view/com/util/UserAvatar'
import {UserBanner} from '#/view/com/util/UserBanner'
import {atoms as a, useTheme} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as TextField from '#/components/forms/TextField'
import {InlineLinkText} from '#/components/Link'
import {Loader} from '#/components/Loader'
import * as Prompt from '#/components/Prompt'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'
import {useSimpleVerificationState} from '#/components/verification'
import {useAnalytics} from '#/analytics'
import {
  logProfileLinkChanges,
  type ProfileLink,
  ProfileLinksEditor,
  sameProfileLinks,
  useCanEditProfileLinks,
  useOwnProfileLinksQuery,
  useSetOwnProfileLinksCache,
  useWriteProfileLinks,
} from '#/features/profileLinks'
import {type app} from '#/lexicons'
import {PRONOUN_SUGGESTIONS, PronounsDialog} from './PronounsDialog'
import {describePronounsChange} from './pronounSuggestions'

export function EditProfileDialog({
  profile,
  control,
  onUpdate,
}: {
  profile: app.bsky.actor.defs.ProfileViewDetailed
  control: Dialog.DialogControlProps
  onUpdate?: () => void
}) {
  const {_} = useLingui()
  const cancelControl = Dialog.useDialogControl()
  const [dirty, setDirty] = useState(false)

  const onPressCancel = useCallback(() => {
    if (dirty) {
      cancelControl.open()
    } else {
      control.close()
    }
  }, [dirty, control, cancelControl])

  return (
    <Dialog.Outer
      control={control}
      nativeOptions={{
        preventDismiss: dirty,
        fullHeight: true,
      }}
      webOptions={{
        onBackgroundPress: () => {
          if (dirty) {
            cancelControl.open()
          } else {
            control.close()
          }
        },
      }}
      testID="editProfileModal">
      <DialogInner
        profile={profile}
        onUpdate={onUpdate}
        setDirty={setDirty}
        onPressCancel={onPressCancel}
      />

      <Prompt.Basic
        control={cancelControl}
        title={_(msg`Discard changes?`)}
        description={_(msg`Are you sure you want to discard your changes?`)}
        onConfirm={() => control.close()}
        confirmButtonCta={_(msg`Discard`)}
        confirmButtonColor="negative"
      />
    </Dialog.Outer>
  )
}

function DialogInner({
  profile,
  onUpdate,
  setDirty,
  onPressCancel,
}: {
  profile: app.bsky.actor.defs.ProfileViewDetailed
  onUpdate?: () => void
  setDirty: (dirty: boolean) => void
  onPressCancel: () => void
}) {
  const {_, i18n} = useLingui()
  const t = useTheme()
  const control = Dialog.useDialogContext()
  const ax = useAnalytics()
  // the dialog's contents mount on every open, so this fires once per open
  useCallOnce(() => {
    ax.metric('profile:edit:open', {})
  })()
  const verification = useSimpleVerificationState({
    profile,
  })
  const {
    mutateAsync: updateProfileMutation,
    error: updateProfileError,
    isError: isUpdateProfileError,
  } = useProfileUpdateMutation()
  const [isSaving, setIsSaving] = useState(false)
  const isSavingRef = useRef(false)
  const [imageError, setImageError] = useState('')
  const initialDisplayName = profile.displayName || ''
  const [displayName, setDisplayName] = useState(initialDisplayName)
  const initialDescription = profile.description || ''
  const [description, setDescription] = useState(initialDescription)
  const initialPronouns = profile.pronouns || ''
  const [pronouns, setPronouns] = useState(initialPronouns)
  const pronounsControl = Dialog.useDialogControl()
  const [userBanner, setUserBanner] = useState<string | undefined | null>(
    profile.banner,
  )
  const [userAvatar, setUserAvatar] = useState<string | undefined | null>(
    profile.avatar,
  )
  const [newUserBanner, setNewUserBanner] = useState<
    ImageMeta | undefined | null
  >()
  const [newUserAvatar, setNewUserAvatar] = useState<
    ImageMeta | undefined | null
  >()

  const linksEnabled = useCanEditProfileLinks()
  const linksQuery = useOwnProfileLinksQuery(profile.did, {
    enabled: linksEnabled,
  })
  const storedLinks = linksQuery.data
  const writeProfileLinks = useWriteProfileLinks()
  const setOwnProfileLinksCache = useSetOwnProfileLinksCache()
  const [editedLinks, setEditedLinks] = useState<ProfileLink[]>()
  const [isDraggingLinks, setIsDraggingLinks] = useState(false)
  const sheetDragWasDisabled = useRef(false)
  const editorLogged = useRef(false)
  useEffect(() => {
    if (linksEnabled && storedLinks && !editorLogged.current) {
      editorLogged.current = true
      ax.metric('profile:links:editorOpen', {linkCount: storedLinks.length})
    }
  }, [ax, linksEnabled, storedLinks])
  const linksDirty =
    !!editedLinks &&
    !!storedLinks &&
    !sameProfileLinks(editedLinks, storedLinks)
  const dirty =
    linksDirty ||
    displayName !== initialDisplayName ||
    description !== initialDescription ||
    pronouns !== initialPronouns ||
    userAvatar !== profile.avatar ||
    userBanner !== profile.banner

  useEffect(() => {
    setDirty(dirty)
  }, [dirty, setDirty])

  const onSelectNewAvatar = useCallback(
    (img: ImageMeta | null) => {
      setImageError('')
      if (img === null) {
        setNewUserAvatar(null)
        setUserAvatar(null)
        return
      }
      try {
        setNewUserAvatar(img)
        setUserAvatar(img.path)
      } catch (e: unknown) {
        setImageError(cleanError(e))
      }
    },
    [setNewUserAvatar, setUserAvatar, setImageError],
  )

  const onSelectNewBanner = useCallback(
    (img: ImageMeta | null) => {
      setImageError('')
      if (!img) {
        setNewUserBanner(null)
        setUserBanner(null)
        return
      }
      try {
        setNewUserBanner(img)
        setUserBanner(img.path)
      } catch (e: unknown) {
        setImageError(cleanError(e))
      }
    },
    [setNewUserBanner, setUserBanner, setImageError],
  )

  const onPressSave = useCallback(async () => {
    if (isSavingRef.current) return
    isSavingRef.current = true
    setIsSaving(true)
    setImageError('')
    try {
      const nextLinks = linksDirty ? editedLinks : undefined
      const written = nextLinks
        ? await writeProfileLinks(profile.did, nextLinks, storedLinks ?? [])
        : undefined
      await updateProfileMutation({
        profile,
        updates: {
          displayName: displayName.trimEnd(),
          description: description.trimEnd(),
          ...(pronouns !== initialPronouns && {pronouns: pronouns.trim()}),
          ...(written && {
            links: written.refs.length ? written.refs : undefined,
          }),
        },
        newUserAvatar,
        newUserBanner,
      })
      const pronounsChange = describePronounsChange(
        initialPronouns,
        pronouns,
        PRONOUN_SUGGESTIONS.map(suggestion => i18n._(suggestion)),
      )
      if (pronounsChange) ax.metric('profile:pronouns:save', pronounsChange)
      if (nextLinks && written) {
        logProfileLinkChanges(
          ax,
          storedLinks ?? [],
          nextLinks.map((link, i) => ({...link, uri: written.refs[i].uri})),
        )
        setOwnProfileLinksCache(profile.did, nextLinks, written.refs)
        await written.deleteRemoved()
      }
      control.close(() => onUpdate?.())
      Toast.show(_(msg({message: 'Profile updated', context: 'toast'})))
    } catch (e: unknown) {
      logger.error('Failed to update user profile', {message: String(e)})
      isSavingRef.current = false
      setIsSaving(false)
    }
  }, [
    updateProfileMutation,
    initialPronouns,
    pronouns,
    i18n,
    linksDirty,
    editedLinks,
    storedLinks,
    writeProfileLinks,
    setOwnProfileLinksCache,
    ax,
    profile,
    onUpdate,
    control,
    displayName,
    description,
    newUserAvatar,
    newUserBanner,
    setImageError,
    _,
  ])

  const displayNameTooLong = isOverMaxGraphemeCount({
    text: displayName,
    maxCount: MAX_DISPLAY_NAME,
  })
  const descriptionTooLong = isOverMaxGraphemeCount({
    text: description,
    maxCount: MAX_DESCRIPTION,
  })

  const cancelButton = useCallback(
    () => (
      <Button
        label={_(msg`Cancel`)}
        onPress={onPressCancel}
        size="small"
        color="primary"
        variant="ghost"
        style={[a.rounded_full]}
        testID="editProfileCancelBtn">
        <ButtonText style={[a.text_md]}>
          <Trans>Cancel</Trans>
        </ButtonText>
      </Button>
    ),
    [onPressCancel, _],
  )

  const saveButton = useCallback(
    () => (
      <Button
        label={_(msg`Save`)}
        onPress={onPressSave}
        disabled={
          !dirty || isSaving || displayNameTooLong || descriptionTooLong
        }
        size="small"
        color="primary"
        variant="ghost"
        style={[a.rounded_full]}
        testID="editProfileSaveBtn">
        <ButtonText style={[a.text_md, !dirty && t.atoms.text_contrast_low]}>
          <Trans>Save</Trans>
        </ButtonText>
        {isSaving && <ButtonIcon icon={Loader} />}
      </Button>
    ),
    [
      _,
      t,
      dirty,
      onPressSave,
      isSaving,
      displayNameTooLong,
      descriptionTooLong,
    ],
  )

  return (
    <Dialog.ScrollableInner
      scrollEnabled={!isDraggingLinks}
      label={_(msg`Edit profile`)}
      style={[a.overflow_hidden]}
      contentContainerStyle={[a.px_0, a.pt_0]}
      header={
        <Dialog.Header renderLeft={cancelButton} renderRight={saveButton}>
          <Dialog.HeaderText>
            <Trans>Edit profile</Trans>
          </Dialog.HeaderText>
        </Dialog.Header>
      }>
      <View style={[a.relative]}>
        <UserBanner banner={userBanner} onSelectNewBanner={onSelectNewBanner} />
        <View
          style={[
            a.absolute,
            {
              top: 80,
              left: 20,
              width: 84,
              height: 84,
              borderWidth: 2,
              borderRadius: 42,
              borderColor: t.atoms.bg.backgroundColor,
            },
          ]}>
          <EditableUserAvatar
            size={80}
            avatar={userAvatar}
            onSelectNewAvatar={onSelectNewAvatar}
          />
        </View>
      </View>
      {isUpdateProfileError && (
        <View style={[a.mt_xl]}>
          <ErrorMessage message={cleanError(updateProfileError)} />
        </View>
      )}
      {imageError !== '' && (
        <View style={[a.mt_xl]}>
          <ErrorMessage message={imageError} />
        </View>
      )}
      <View style={[a.mt_4xl, a.px_xl, a.gap_xl]}>
        <View>
          <TextField.LabelText>
            <Trans>Name</Trans>
          </TextField.LabelText>
          <TextField.Root isInvalid={displayNameTooLong}>
            <Dialog.Input
              value={displayName}
              onChangeText={setDisplayName}
              label={_(msg`Name`)}
              placeholder={_(msg`e.g. Alice Lastname`)}
              testID="editProfileDisplayNameInput"
            />
          </TextField.Root>
          {displayNameTooLong && (
            <Text
              style={[
                a.text_sm,
                a.mt_xs,
                a.font_semi_bold,
                {color: t.palette.negative_400},
              ]}>
              <Plural
                value={MAX_DISPLAY_NAME}
                other="Name is too long. The maximum number of characters is #."
              />
            </Text>
          )}
        </View>

        {verification.isVerified &&
          verification.role === 'default' &&
          displayName !== initialDisplayName && (
            <Admonition type="error">
              <Trans>
                You are verified. You will lose your verification status if you
                change your display name.{' '}
                <InlineLinkText
                  label={_(
                    msg({
                      message: `Learn more`,
                      context: `english-only-resource`,
                    }),
                  )}
                  to={urls.website.blog.initialVerificationAnnouncement}>
                  <Trans context="english-only-resource">Learn more.</Trans>
                </InlineLinkText>
              </Trans>
            </Admonition>
          )}

        <View>
          <TextField.LabelText>
            <Trans>Bio</Trans>
          </TextField.LabelText>
          <TextField.Root isInvalid={descriptionTooLong}>
            <Dialog.Input
              value={description}
              onChangeText={setDescription}
              multiline
              label={_(msg`Bio`)}
              placeholder={_(msg`Tell us a bit about yourself`)}
              testID="editProfileDescriptionInput"
            />
          </TextField.Root>
          {descriptionTooLong && (
            <Text
              style={[
                a.text_sm,
                a.mt_xs,
                a.font_semi_bold,
                {color: t.palette.negative_400},
              ]}>
              <Plural
                value={MAX_DESCRIPTION}
                other="Bio is too long. The maximum number of characters is #."
              />
            </Text>
          )}
        </View>
        <View style={a.gap_xs}>
          <TextField.LabelText>
            <Trans>Pronouns</Trans>
          </TextField.LabelText>
          <View style={a.align_start}>
            <Button
              testID="editProfilePronounsBtn"
              label={
                pronouns
                  ? _(msg`Edit pronouns: ${pronouns}`)
                  : _(msg`Add pronouns`)
              }
              size="small"
              color="secondary"
              variant={pronouns ? 'solid' : 'outline'}
              onPress={() => pronounsControl.open()}>
              <ButtonText>{pronouns || <Trans>Add pronouns</Trans>}</ButtonText>
            </Button>
          </View>
          <PronounsDialog
            control={pronounsControl}
            pronouns={pronouns}
            onSave={setPronouns}
          />
        </View>
        {linksEnabled && linksQuery.isError && (
          <ErrorMessage
            message={_(msg`Could not load profile links.`)}
            onPressTryAgain={() => void linksQuery.refetch()}
          />
        )}
        {linksEnabled && storedLinks && (
          <ProfileLinksEditor
            did={profile.did}
            links={editedLinks ?? storedLinks}
            onChange={setEditedLinks}
            onDragStateChange={dragging => {
              setIsDraggingLinks(dragging)
              if (dragging) {
                sheetDragWasDisabled.current = control.disableDrag
                control.setDisableDrag(true)
              } else {
                control.setDisableDrag(sheetDragWasDisabled.current)
              }
            }}
          />
        )}
      </View>
    </Dialog.ScrollableInner>
  )
}
