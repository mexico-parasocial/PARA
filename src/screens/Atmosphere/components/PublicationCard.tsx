import {useContext} from 'react'
import {plural} from '@lingui/core/macro'
import {useLingui} from '@lingui/react/macro'

import {formatCount} from '#/view/com/util/numeric/format'
import {type AtmospherePublicationCardData} from '#/screens/Atmosphere/data/exploreData'
import {
  AtmosphereMetricsContext,
  getAtmosphereContentIdentity,
} from '#/screens/Atmosphere/metrics'
import {atoms as a, useTheme, utils} from '#/alf'
import {PublicationCard as SharedPublicationCard} from '#/components/Post/Embed/StandardSiteEmbed'
import type * as ssTypes from '#/components/Post/Embed/StandardSiteEmbed/types'
import {Text} from '#/components/Typography'
import {type ExploreGalleryFocusProps} from './ExploreGallery'

export function PublicationCard({
  publication,
  width,
  galleryFocus,
  tab = 'explore',
}: {
  publication: AtmospherePublicationCardData
  width?: number
  galleryFocus?: ExploreGalleryFocusProps
  tab?: 'activity' | 'explore'
}) {
  const t = useTheme()
  const {t: l, i18n} = useLingui()
  const metric = useContext(AtmosphereMetricsContext)
  const count = publication.subscriptionCount ?? 0
  const knownCount = publication.knownSubscriberCount ?? 0
  const details = [
    count > 0 &&
      l({
        message: plural(count, {
          one: `${formatCount(i18n, count)} subscriber`,
          other: `${formatCount(i18n, count)} subscribers`,
        }),
        comment: 'Number of people subscribed to a publication.',
      }),
    knownCount > 0 &&
      l({
        message: plural(knownCount, {
          one: `${formatCount(i18n, knownCount)} you follow`,
          other: `${formatCount(i18n, knownCount)} you follow`,
        }),
        comment: 'How many of a publication’s subscribers the viewer follows.',
      }),
  ].filter(Boolean)
  const {accentRGB, accentForegroundRGB} = publication.view.source?.theme || {}
  let themeColors: ssTypes.ThemeColors = {
    custom: false,
    accent: t.atoms.text.color,
    accentForeground: t.atoms.text_inverted.color,
  }
  if (accentRGB && accentForegroundRGB) {
    themeColors = {
      custom: true,
      accent: utils.rgbToHex(accentRGB.r, accentRGB.g, accentRGB.b),
      accentForeground: utils.rgbToHex(
        accentForegroundRGB.r,
        accentForegroundRGB.g,
        accentForegroundRGB.b,
      ),
    }
  }

  return (
    <SharedPublicationCard
      view={publication.view}
      themeColors={themeColors}
      footer={
        details.length > 0 ? (
          <Text style={[a.pt_sm, a.text_sm, t.atoms.text_contrast_medium]}>
            {details.join(' · ')}
          </Text>
        ) : undefined
      }
      style={[a.flex_grow, width ? {width} : undefined]}
      onPress={() => {
        const identity = getAtmosphereContentIdentity(
          'site.standard.publication',
          publication.view.associatedRefs,
        )
        if (identity) {
          metric?.('atmosphere:content:press', {
            ...identity,
            tab,
            destination: 'external',
          })
        }
      }}
      linkProps={{
        ref: galleryFocus?.focusRef,
        tabIndex: galleryFocus?.tabIndex,
        onFocus: galleryFocus?.onFocus,
      }}
    />
  )
}
