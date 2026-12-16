import {Keyboard, View} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {
  ADULT_CONTENT_LABELS,
  type AdultSelfLabel,
  OTHER_SELF_LABELS,
  type OtherSelfLabel,
  type SelfLabel,
} from '#/lib/moderation'
import {atoms as a, useTheme, web} from '#/alf'
import {Button, ButtonIcon, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as Toggle from '#/components/forms/Toggle'
import {Check_Stroke2_Corner0_Rounded as Check} from '#/components/icons/Check'
import {TinyChevronBottom_Stroke2_Corner0_Rounded as TinyChevronIcon} from '#/components/icons/TinyChevronBottom'
import {Shield_Stroke2_Corner0_Rounded} from '#/components/icons/Shield'
import {Text} from '#/components/Typography'

export function LabelsBtn({
  labels,
  onChange,
}: {
  labels: SelfLabel[]
  onChange: (v: SelfLabel[]) => void
}) {
  const control = Dialog.useDialogControl()
  const {t: l} = useLingui()

  const hasLabel = labels.length > 0
  const adultLabels = labels.filter((label): label is AdultSelfLabel =>
    ADULT_CONTENT_LABELS.includes(label),
  )
  const otherLabels = labels.filter((label): label is OtherSelfLabel =>
    OTHER_SELF_LABELS.includes(label),
  )

  const updateAdultLabels = (newLabels: AdultSelfLabel[]) => {
    const newLabel = newLabels.at(-1)
    const filtered = labels.filter(l => !ADULT_CONTENT_LABELS.includes(l))
    onChange(newLabel ? [...filtered, newLabel] : filtered)
  }

  const updateOtherLabels = (newLabels: OtherSelfLabel[]) => {
    const newLabel = newLabels.at(-1)
    const filtered = labels.filter(l => !OTHER_SELF_LABELS.includes(l))
    onChange(newLabel ? [...filtered, newLabel] : filtered)
  }

  return (
    <>
      <Button
        color="secondary"
        size="small"
        testID="labelsBtn"
        onPress={() => {
          Keyboard.dismiss()
          control.open()
        }}
        label={l`Content warnings`}
        accessibilityHint={l`Opens a dialog to add a content warning to your post`}>
        <ButtonIcon icon={hasLabel ? Check : Shield_Stroke2_Corner0_Rounded} />
        <ButtonText numberOfLines={1} maxFontSizeMultiplier={2}>
          {labels.length > 0 ? (
            <Trans>Labels added</Trans>
          ) : (
            <Trans>Labels</Trans>
          )}
        </ButtonText>
        <ButtonIcon icon={TinyChevronIcon} size="2xs" />
      </Button>

      <Dialog.Outer control={control} nativeOptions={{preventExpansion: true}}>
        <Dialog.Handle />
        <DialogInner
          adultLabels={adultLabels}
          otherLabels={otherLabels}
          updateAdultLabels={updateAdultLabels}
          updateOtherLabels={updateOtherLabels}
        />
      </Dialog.Outer>
    </>
  )
}

function DialogInner({
  adultLabels,
  otherLabels,
  updateAdultLabels,
  updateOtherLabels,
}: {
  adultLabels: AdultSelfLabel[]
  otherLabels: OtherSelfLabel[]
  updateAdultLabels: (labels: AdultSelfLabel[]) => void
  updateOtherLabels: (labels: OtherSelfLabel[]) => void
}) {
  const {t: l} = useLingui()
  const control = Dialog.useDialogContext()
  const t = useTheme()
  const adultOptions = [
    {
      name: 'sexual',
      text: l`Suggestive`,
      description: l`Pictures meant for adults.`,
      adjacent: 'trailing',
    },
    {
      name: 'nudity',
      text: l`Nudity`,
      description: l`Artistic or non-erotic nudity.`,
      adjacent: 'both',
    },
    {
      name: 'porn',
      text: l`Adult`,
      description: l`Sexual activity or erotic nudity.`,
      adjacent: 'leading',
    },
  ] as const
  const description = adultOptions.find(option =>
    adultLabels.includes(option.name),
  )?.description

  return (
    <Dialog.ScrollableInner
      label={l`Add a content warning`}
      style={[a.w_full, web({maxWidth: 400})]}>
      <View style={[a.flex_1, a.gap_lg]}>
        <View style={a.gap_sm}>
          <Text style={[a.text_2xl, a.font_bold]}>
            <Trans>Add a content warning</Trans>
          </Text>
          <Text
            style={[a.text_md, a.leading_snug, t.atoms.text_contrast_medium]}>
            <Trans>
              Please add any content warning labels that are applicable for the
              media you are posting.
            </Trans>
          </Text>
        </View>
        <View style={a.gap_sm}>
          <Text style={[a.text_md, a.font_medium]}>
            <Trans>Adult Content</Trans>
          </Text>
          <Toggle.Group
            label={l`Adult Content labels`}
            values={adultLabels}
            onChange={values => updateAdultLabels(values as AdultSelfLabel[])}>
            <Toggle.PanelGroup>
              {adultOptions.map(option => (
                <Toggle.Item
                  key={option.name}
                  name={option.name}
                  label={option.text}
                  hitSlop={0}>
                  {({selected}) => (
                    <Toggle.Panel active={selected} adjacent={option.adjacent}>
                      <Toggle.PanelText>{option.text}</Toggle.PanelText>
                    </Toggle.Panel>
                  )}
                </Toggle.Item>
              ))}
            </Toggle.PanelGroup>
          </Toggle.Group>
          {description && (
            <Text style={[a.leading_snug, t.atoms.text_contrast_medium]}>
              {description}
            </Text>
          )}
        </View>
        <View style={a.gap_sm}>
          <Text style={[a.text_md, a.font_medium]}>
            <Trans>Other</Trans>
          </Text>
          <Toggle.Group
            label={l`Other content labels`}
            values={otherLabels}
            onChange={values => updateOtherLabels(values as OtherSelfLabel[])}>
            <Toggle.Item
              name="graphic-media"
              label={l`Graphic Media`}
              hitSlop={0}>
              {({selected}) => (
                <Toggle.Panel active={selected}>
                  <Toggle.PanelText>
                    <Trans>Graphic Media</Trans>
                  </Toggle.PanelText>
                </Toggle.Panel>
              )}
            </Toggle.Item>
          </Toggle.Group>
          {otherLabels.includes('graphic-media') && (
            <Text style={[a.leading_snug, t.atoms.text_contrast_medium]}>
              <Trans>
                Media that may be disturbing or inappropriate for some
                audiences.
              </Trans>
            </Text>
          )}
        </View>
        <Button
          label={l`Done`}
          onPress={() => control.close()}
          color="primary"
          size="large"
          testID="confirmBtn">
          <ButtonText>
            <Trans>Done</Trans>
          </ButtonText>
        </Button>
      </View>
      <Dialog.Close />
    </Dialog.ScrollableInner>
  )
}
