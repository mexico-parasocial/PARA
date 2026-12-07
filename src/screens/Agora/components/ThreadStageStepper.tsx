import {View} from 'react-native'
import {useLingui} from '@lingui/react/macro'

import {atoms as a, useTheme} from '#/alf'
import {Text} from '#/components/Typography'
import {type ThreadStage} from '../threadStage'

/** How many of the three steps are complete at each stage. */
const COMPLETED: Record<ThreadStage, number> = {
  discussion: 0,
  voting: 1,
  closed: 2,
  outcome: 3,
}

/**
 * Discussion, vote, outcome: the path of an official thread that has a
 * poll. The step in progress is emphasized; later steps are muted.
 */
export function ThreadStageStepper({stage}: {stage: ThreadStage}) {
  const t = useTheme()
  const {t: l} = useLingui()
  const completed = COMPLETED[stage]
  const steps = [
    l`Discussion`,
    stage === 'voting' ? l`Voting open` : l`Vote`,
    stage === 'closed' ? l`Outcome pending` : l`Outcome`,
  ]
  const current = steps[Math.min(completed, steps.length - 1)]

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={l`Thread progress: ${current}`}
      accessibilityHint=""
      accessibilityValue={{min: 0, max: steps.length, now: completed}}
      style={[a.flex_row, a.gap_sm]}>
      {steps.map((label, index) => {
        const reached = index <= completed
        const active = index === completed
        return (
          <View key={index} style={[a.flex_1, a.gap_xs]}>
            <View
              style={[
                a.rounded_full,
                {
                  height: 4,
                  backgroundColor: reached
                    ? t.palette.primary_500
                    : t.palette.contrast_100,
                },
              ]}
            />
            <Text
              numberOfLines={1}
              style={[
                a.text_sm,
                active && a.font_semi_bold,
                reached ? t.atoms.text : t.atoms.text_contrast_medium,
              ]}>
              {label}
            </Text>
          </View>
        )
      })}
    </View>
  )
}
