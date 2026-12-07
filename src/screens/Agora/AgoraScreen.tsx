import {useState} from 'react'
import {ScrollView, View} from 'react-native'
import Animated, {useAnimatedStyle} from 'react-native-reanimated'
import {Trans, useLingui} from '@lingui/react/macro'

import {useShellLayout} from '#/state/shell/shell-layout'
import {PressableWithHover} from '#/view/com/util/PressableWithHover'
import {atoms as a, useTheme, web} from '#/alf'
import {Button, ButtonIcon} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {CircleQuestion_Stroke2_Corner2_Rounded as QuestionIcon} from '#/components/icons/Circle'
import {Tree_Stroke2_Corner0_Rounded as TreeIcon} from '#/components/icons/Tree'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import {Text} from '#/components/Typography'
import {CabildeosScreen} from '#/screens/Cabildeos/CabildeosScreen'
import {MemesScreen} from '#/screens/Dashboard/MemesScreen'
import {CommunityDirectoryScreen} from '#/screens/Data/CommunityDirectoryScreen'
import RAQMenuScreen from '#/screens/RAQ/RAQMenu'
import {HowItWorksSheet} from './components/HowItWorksSheet'
import {AgoraPinnedEvents, OfficialThreads} from './components/OfficialThreads'

export function AgoraScreen() {
  const {t: l} = useLingui()
  const t = useTheme()
  const help = Dialog.useDialogControl()
  const {footerHeight} = useShellLayout()
  const panelInsets = useAnimatedStyle(() => ({
    paddingBottom: footerHeight.get(),
  }))
  const scopes = [
    {id: 'ninth', label: l`Your 9th`},
    {id: 'region', label: l`Region`},
    {id: 'party', label: l`Party`},
  ] as const
  const sections = [
    {id: 'official-threads', label: l`Official threads`},
    {id: 'activities', label: l`Activities`},
    {id: 'cabildeos', label: l`Cabildeos`},
    {id: 'memes', label: l`Memes`},
    {id: 'raqs', label: l`RAQs`},
  ] as const

  type Scope = (typeof scopes)[number]['id']
  type Section = (typeof sections)[number]['id']
  type Panel = Scope | Exclude<Section, 'official-threads'>
  const [scope, setScope] = useState<Scope>('ninth')
  const [section, setSection] = useState<Section>('official-threads')
  const [visitedPanels, setVisitedPanels] = useState<Panel[]>(['ninth'])
  const activePanel = section === 'official-threads' ? scope : section

  function visitPanel(panel: Panel) {
    setVisitedPanels(previous =>
      previous.includes(panel) ? previous : [...previous, panel],
    )
  }

  function renderTab(
    tab: (typeof scopes)[number] | (typeof sections)[number],
    selected: boolean,
    onPress: () => void,
    compact = false,
  ) {
    return (
      <PressableWithHover
        key={tab.id}
        testID={`agora-tab-${tab.id}`}
        nativeID={`agora-tab-${tab.id}`}
        accessibilityRole="tab"
        accessibilityState={{selected}}
        aria-controls={`agora-panel-${tab.id === 'official-threads' ? scope : tab.id}`}
        onPress={onPress}
        hoverStyle={t.atoms.bg_contrast_25}
        style={[
          a.justify_center,
          a.align_center,
          compact
            ? [a.px_sm, a.rounded_full, {minHeight: 38}]
            : [a.px_lg, {minHeight: 46, borderBottomWidth: 3}],
          compact
            ? selected && t.atoms.bg_contrast_50
            : {
                borderBottomColor: selected
                  ? t.palette.primary_500
                  : 'transparent',
              },
        ]}>
        <Text
          style={[
            compact ? a.text_sm : a.text_md,
            a.font_semi_bold,
            selected ? t.atoms.text : t.atoms.text_contrast_medium,
          ]}>
          {tab.label}
        </Text>
      </PressableWithHover>
    )
  }

  const panels: Record<Panel, React.ReactNode> = {
    ninth: (
      <ScrollView style={a.flex_1} contentContainerStyle={{paddingBottom: 100}}>
        <OfficialThreads scope="ninth" />
      </ScrollView>
    ),
    region: (
      <ScrollView style={a.flex_1} contentContainerStyle={{paddingBottom: 100}}>
        <OfficialThreads scope="region" />
      </ScrollView>
    ),
    party: (
      <ScrollView style={a.flex_1} contentContainerStyle={{paddingBottom: 100}}>
        <OfficialThreads scope="party" />
      </ScrollView>
    ),
    activities: (
      <CommunityDirectoryScreen embedded header={<AgoraPinnedEvents />} />
    ),
    cabildeos: <CabildeosScreen embedded />,
    memes: <MemesScreen embedded />,
    raqs: <RAQMenuScreen embedded />,
  }

  return (
    <Layout.Screen
      testID="agoraScreen"
      style={web({height: '100dvh', minHeight: 0, overflow: 'hidden'})}>
      <Layout.Header.Outer noBottomBorder>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <Layout.Header.TitleText>
            <Trans>Ágora</Trans>
          </Layout.Header.TitleText>
        </Layout.Header.Content>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Link
            to="/community-civic-tree"
            label={l`Your Community Civic Tree`}
            size="small"
            color="secondary"
            variant="ghost"
            shape="round">
            <ButtonIcon icon={TreeIcon} size="lg" />
          </Link>
          <Button
            label={l`How it works`}
            onPress={help.open}
            size="small"
            variant="ghost"
            color="secondary"
            shape="round">
            <ButtonIcon icon={QuestionIcon} size="lg" />
          </Button>
        </View>
      </Layout.Header.Outer>

      <Layout.Center style={[a.flex_1, {minHeight: 0}]}>
        <View testID="agoraTabs">
          <View
            accessibilityRole="tablist"
            accessibilityLabel={l`Community scope`}
            style={[
              a.flex_row,
              a.px_sm,
              a.border_b,
              t.atoms.border_contrast_low,
            ]}>
            {scopes.map(tab =>
              renderTab(tab, scope === tab.id, () => {
                setScope(tab.id)
                setSection('official-threads')
                visitPanel(tab.id)
              }),
            )}
          </View>
          <View style={[a.border_b, t.atoms.border_contrast_low]}>
            <ScrollView
              accessibilityRole="tablist"
              accessibilityLabel={l`Ágora sections`}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[a.pl_md, a.pr_sm, a.py_xs, a.gap_xs]}>
              {sections.map(tab =>
                renderTab(
                  tab,
                  section === tab.id,
                  () => {
                    setSection(tab.id)
                    visitPanel(tab.id === 'official-threads' ? scope : tab.id)
                  },
                  true,
                ),
              )}
            </ScrollView>
          </View>
        </View>
        {/* Keep visited panels mounted so switching tabs preserves scroll and filters. */}
        {[...scopes, ...sections]
          .filter(tab => tab.id !== 'official-threads')
          .map((tab, index) => (
            <Animated.View
              key={tab.id}
              testID={`agoraPanel-${index}`}
              nativeID={`agora-panel-${tab.id}`}
              aria-labelledby={`agora-tab-${tab.id}`}
              role="tabpanel"
              style={
                activePanel === tab.id
                  ? [a.flex_1, {minHeight: 0}, panelInsets]
                  : a.hidden
              }>
              {visitedPanels.includes(tab.id) ? panels[tab.id] : null}
            </Animated.View>
          ))}
      </Layout.Center>

      <Dialog.Outer control={help}>
        <Dialog.Handle />
        <Dialog.ScrollableInner label={l`How it works`}>
          <HowItWorksSheet onClose={help.close} />
        </Dialog.ScrollableInner>
      </Dialog.Outer>
    </Layout.Screen>
  )
}
