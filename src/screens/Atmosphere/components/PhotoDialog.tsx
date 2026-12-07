import {View} from 'react-native'
import {Image} from 'expo-image'
import {moderateProfile} from '@bsky/sdk/moderation'
import {Plural, Trans, useLingui} from '@lingui/react/macro'

import {sanitizeDisplayName} from '#/lib/strings/display-names'
import {sanitizeHandle} from '#/lib/strings/handles'
import {useOpenLink} from '#/lib/hooks/useOpenLink'
import {useOpenComposer} from '#/lib/hooks/useOpenComposer'
import {useRequireAuth} from '#/state/session'
import {useModerationOpts} from '#/state/preferences/moderation-opts'
import {moderateExternalView} from '#/lib/moderation/moderateExternalView'
import {atoms as a} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {useLightboxControls} from '#/components/Lightbox/state'
import {type ImageSource} from '#/components/Lightbox/types'
import {isModifiedClickEvent, Link} from '#/components/Link'
import {ContentHider} from '#/components/moderation/ContentHider'
import {RichText} from '#/components/RichText'
import {ShareSheet} from '#/components/ShareDialog/ShareSheet'
import {Text} from '#/components/Typography'
import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {type AtmospherePhotoCardData} from '../data/exploreData'
import {ExploreGallery} from './ExploreGallery'
import {AtmosphereCardMenu} from './AtmosphereCardMenu'
import {PhotoCard} from './PhotoCard'
import {type ExploreGalleryFocusProps} from './ExploreGallery'

export function PhotoDialogCard({
  photo,
  gallery,
  galleryFocus,
}: {
  photo: AtmospherePhotoCardData
  gallery: app.bsky.embed.external.ViewGallery
  galleryFocus: ExploreGalleryFocusProps
}) {
  const control = Dialog.useDialogControl()
  const opts = useModerationOpts()
  const modui = opts && moderateExternalView(gallery, opts).ui('contentList')

  if (!modui || modui.filter) return null

  return (
    <ContentHider modui={modui}>
      <PhotoCard
        photo={photo}
        galleryFocus={galleryFocus}
        onOpen={control.open}
      />
      {gallery.associatedRefs?.length ? (
        <AtmosphereCardMenu
          type="photo"
          item={gallery}
          reportableTypes={['social.grain.gallery', 'social.grain.photo']}
          author={photo.authorProfile}
          galleryFocus={galleryFocus}
        />
      ) : null}
      <PhotoDialog
        control={control}
        gallery={gallery}
        author={photo.authorProfile}
      />
    </ContentHider>
  )
}

function PhotoDialog({
  control,
  gallery,
  author,
}: {
  control: Dialog.DialogControlProps
  gallery: app.bsky.embed.external.ViewGallery
  author: app.bsky.actor.defs.ProfileViewBasic
}) {
  const {t: l} = useLingui()
  const {openLightbox} = useLightboxControls()
  const openLink = useOpenLink({preferNativeApp: true})
  const moderationOpts = useModerationOpts()
  const authorModeration = moderationOpts
    ? moderateProfile(author, moderationOpts)
    : undefined
  const authorName = sanitizeDisplayName(
    author.displayName || sanitizeHandle(author.handle),
    authorModeration?.ui('displayName'),
  )
  const {openComposer} = useOpenComposer()
  const requireAuth = useRequireAuth()
  const shareControl = Dialog.useDialogControl()
  const href = gallery.uri.startsWith('https://') ? gallery.uri : undefined
  const images = gallery.items.flatMap((item, index) => {
    if (!bsky.isType(app.bsky.embed.external.viewGalleryImage, item)) return []
    if (
      !item.fullsize.startsWith('https://') ||
      !item.thumbnail.startsWith('https://')
    )
      return []
    return [
      {
        id: String(index),
        title: item.alt || l`Photo ${index + 1}`,
        image: {
          uri: item.fullsize,
          thumbUri: item.thumbnail,
          thumbDimensions: null,
          thumbRect: null,
          dimensions: item.aspectRatio ?? null,
          alt: item.alt,
          type: 'image',
        } satisfies ImageSource,
      },
    ]
  })
  const total = gallery.photoCount ?? images.length

  return (
    <>
      <Dialog.Outer control={control}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={gallery.title || l`Photos`}>
          <View style={a.gap_md}>
            <Text style={[a.text_lg, a.font_semi_bold]}>{gallery.title}</Text>
            {!authorModeration?.ui('profileView').filter ? (
              <Link
                label={authorName}
                to={{screen: 'Profile', params: {name: author.did}}}
                onPress={() => control.close()}>
                <Text style={a.font_semi_bold}>{authorName}</Text>
              </Link>
            ) : null}
            {gallery.description.trim() ? (
              <RichText
                value={gallery.description}
                disableMentionFacetValidation
                onLinkPress={() => control.close()}
              />
            ) : null}
            <View style={[a.flex_row, a.flex_wrap, a.gap_md]}>
              <Text>
                <Plural value={total} one="# photo" other="# photos" />
              </Text>
              {gallery.likeCount ? (
                <Text>
                  <Plural
                    value={gallery.likeCount}
                    one="# like"
                    other="# likes"
                  />
                </Text>
              ) : null}
            </View>
            <ExploreGallery
              items={images}
              label={gallery.title || l`Photos`}
              testID="atmospherePhotoDialogGallery"
              showPageDots
              renderItem={(item, focus) => (
                <Button
                  label={item.title}
                  ref={focus.focusRef}
                  tabIndex={focus.tabIndex}
                  onFocus={focus.onFocus}
                  onPress={() =>
                    control.close(() =>
                      openLightbox({
                        images: images.map(entry => entry.image),
                        index: images.indexOf(item),
                      }),
                    )
                  }>
                  <Image
                    source={item.image.thumbUri}
                    contentFit="cover"
                    style={[a.rounded_md, {width: 240, height: 220}]}
                  />
                </Button>
              )}
            />
            {href ? (
              <View style={[a.flex_row, a.flex_wrap, a.align_center, a.gap_md]}>
                <Link
                  to={href}
                  label={l`Open in Grain`}
                  preferNativeApp
                  onPress={event => {
                    if (isModifiedClickEvent(event)) return
                    event.preventDefault()
                    control.close(() => void openLink(href))
                    return false
                  }}>
                  <Text style={a.font_semi_bold}>
                    <Trans>Open in Grain</Trans>
                  </Text>
                </Link>
                <Button
                  label={l`Share gallery`}
                  onPress={() => control.close(() => shareControl.open())}>
                  <ButtonText>
                    <Trans>Share gallery</Trans>
                  </ButtonText>
                </Button>
              </View>
            ) : null}
          </View>
          <Dialog.Close />
        </Dialog.ScrollableInner>
      </Dialog.Outer>
      {href ? (
        <ShareSheet control={shareControl} url={href}>
          <Button
            label={l`Create post`}
            onPress={() =>
              shareControl.close(() =>
                requireAuth(() =>
                  openComposer({text: href, logContext: 'Other'}),
                ),
              )
            }>
            <ButtonText>
              <Trans>Create post</Trans>
            </ButtonText>
          </Button>
        </ShareSheet>
      ) : null}
    </>
  )
}
