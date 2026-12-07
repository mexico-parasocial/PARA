import {useState} from 'react'
import {View} from 'react-native'
import {msg} from '@lingui/core/macro'
import {useLingui} from '@lingui/react'
import {Trans} from '@lingui/react/macro'

import {cleanError} from '#/lib/strings/errors'
import {type CommunityWikiPageView} from '#/state/queries/community-activities'
import {useCreateOfficialThreadPollMutation} from '#/state/queries/official-thread-poll'
import {atoms as a, useTheme} from '#/alf'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import * as TextField from '#/components/forms/TextField'
import {H2, Text} from '#/components/Typography'

export function OfficialThreadPollDialog({
  control,
  page,
  revision,
  onPublished,
  onClose,
}: {
  control: Dialog.DialogControlProps
  page: CommunityWikiPageView
  revision?: {uri: string; title: string; options: {label: string}[]}
  onPublished: (pollUri: string) => void
  onClose: () => void
}) {
  const {_} = useLingui()
  const t = useTheme()
  const [question, setQuestion] = useState(revision?.title ?? '')
  const [options, setOptions] = useState(() => {
    const labels = revision?.options.map(option => option.label) ?? []
    while (labels.length < 2) labels.push('')
    return labels
  })
  const [details, setDetails] = useState('')
  const title = revision ? _(msg`Open a revised poll`) : _(msg`Add a poll`)
  const poll = useCreateOfficialThreadPollMutation()
  const answers = options.map(option => option.trim())
  const valid =
    question.trim() &&
    answers.every(Boolean) &&
    new Set(answers.map(answer => answer.toLowerCase())).size === answers.length

  return (
    <Dialog.Outer
      control={control}
      onClose={onClose}
      preventDismiss={poll.isPending}>
      <Dialog.Handle />
      <Dialog.ScrollableInner label={title}>
        <View style={[a.gap_md, a.pb_lg]}>
          <H2>{title}</H2>
          <Text emoji>{page.record.title}</Text>
          <Text style={t.atoms.text_contrast_medium}>
            <Trans>
              Participants choose one answer. Voting opens immediately and
              follows PARA’s public ballot rules.
            </Trans>
          </Text>
          <View>
            <TextField.LabelText>
              <Trans>Question</Trans>
            </TextField.LabelText>
            <TextField.Root>
              <TextField.Input
                label={_(msg`Question`)}
                value={question}
                onChangeText={setQuestion}
                maxLength={300}
                editable={!poll.isPending}
              />
            </TextField.Root>
          </View>
          {revision ? (
            <View>
              <TextField.LabelText>
                <Trans>What changed? (optional)</Trans>
              </TextField.LabelText>
              <TextField.Root>
                <TextField.Input
                  label={_(msg`What changed? (optional)`)}
                  value={details}
                  onChangeText={setDetails}
                  maxLength={3000}
                  editable={!poll.isPending}
                  multiline
                />
              </TextField.Root>
            </View>
          ) : null}
          {options.map((option, index) => {
            const label = _(msg`Answer ${index + 1}`)
            return (
              <View key={index} style={a.gap_xs}>
                <TextField.LabelText>{label}</TextField.LabelText>
                <TextField.Root>
                  <TextField.Input
                    label={label}
                    value={option}
                    maxLength={100}
                    editable={!poll.isPending}
                    onChangeText={value =>
                      setOptions(prev =>
                        prev.map((item, i) => (i === index ? value : item)),
                      )
                    }
                  />
                </TextField.Root>
              </View>
            )
          })}
          {options.length < 10 ? (
            <Button
              label={_(msg`Add answer`)}
              size="small"
              color="secondary"
              disabled={poll.isPending}
              onPress={() => setOptions(prev => [...prev, ''])}>
              <ButtonText>
                <Trans>Add answer</Trans>
              </ButtonText>
            </Button>
          ) : null}
          {options.length > 2 ? (
            <Button
              label={_(msg`Remove last answer`)}
              size="small"
              color="secondary"
              disabled={poll.isPending}
              onPress={() => setOptions(prev => prev.slice(0, -1))}>
              <ButtonText>
                <Trans>Remove last answer</Trans>
              </ButtonText>
            </Button>
          ) : null}
          {poll.error ? (
            <Text style={t.atoms.text}>{cleanError(poll.error)}</Text>
          ) : null}
          <Button
            label={_(msg`Open voting`)}
            color="primary"
            disabled={!valid || poll.isPending}
            onPress={() =>
              poll.mutate(
                {
                  page,
                  question: question.trim(),
                  answers,
                  revisionOf: revision?.uri,
                  details,
                },
                {
                  onSuccess: pollUri => {
                    control.close(() => onPublished(pollUri))
                  },
                },
              )
            }>
            <ButtonText>
              {poll.isPending ? (
                <Trans>Publishing…</Trans>
              ) : (
                <Trans>Open voting</Trans>
              )}
            </ButtonText>
          </Button>
        </View>
      </Dialog.ScrollableInner>
    </Dialog.Outer>
  )
}
