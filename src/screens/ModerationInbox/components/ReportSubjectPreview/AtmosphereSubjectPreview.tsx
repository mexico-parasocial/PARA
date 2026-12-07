import {type AtUri, isValidDid} from '@atproto/syntax'
import {moderateViewExternal} from '@bsky/sdk/moderation'
import {Trans} from '@lingui/react/macro'
import {z} from 'zod'

import {useSubjectPreviewProfile} from '#/screens/ModerationInbox/components/hooks/useSubjectPreviewProfile'
import {atoms as a} from '#/alf'
import {Text} from '#/components/Typography'
import {com, type tools} from '#/lexicons'
import * as bsky from '#/types/bsky'
import {PreviewContent} from './PreviewContent'

const snapshotSchema = z.object({
  $type: z.string(),
  title: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  labels: z.unknown().optional(),
})

export function AtmosphereSubjectPreview({
  report,
  uri,
  subjectLabel,
}: {
  report: Pick<
    tools.ozone.inbox.getReport.$OutputBody['report'],
    'subject' | 'record'
  >
  uri: AtUri
  subjectLabel: string
}) {
  const {
    query,
    profile,
    opts,
    moderation: profileModeration,
  } = useSubjectPreviewProfile(uri.host)
  const snapshot = snapshotSchema.safeParse(report.record)
  const record =
    snapshot.success && snapshot.data.$type === uri.collection
      ? snapshot.data
      : undefined
  const title =
    uri.collection === 'site.standard.publication'
      ? record?.name
      : record?.title
  const did = isValidDid(uri.host) ? uri.host : undefined
  const ref = bsky.matches(com.atproto.repo.strongRef, report.subject)
    ? report.subject
    : undefined
  const labels = bsky.matches(com.atproto.label.defs.selfLabels, record?.labels)
    ? record.labels.values
    : undefined
  const moderation =
    title && did && ref && opts
      ? moderateViewExternal(
          {
            uri: ref.uri,
            title,
            description: record?.description ?? '',
            associatedRefs: [ref],
            labels: labels?.map(({val}) => ({
              src: did,
              uri: ref.uri,
              val,
              cts: '1970-01-01T00:00:00.000Z',
            })),
          },
          opts,
        ).ui('contentView')
      : undefined
  const profileUI = profile && profileModeration?.ui('contentView')

  return (
    <PreviewContent
      testID="moderationInboxAtmospherePreview"
      title={subjectLabel}
      loading={!!title && (query.isPending || !opts)}
      moderation={profileUI?.blur ? profileUI : moderation}>
      {title && moderation ? (
        <>
          <Text emoji numberOfLines={3} style={[a.text_md, a.font_semi_bold]}>
            {title}
          </Text>
          {record?.description ? (
            <Text emoji numberOfLines={3} style={a.text_md}>
              <Trans>Description: “{record.description}”</Trans>
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={a.text_md}>
          <Trans>Content unavailable</Trans>
        </Text>
      )}
    </PreviewContent>
  )
}
