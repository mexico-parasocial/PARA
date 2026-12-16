import {AtUri, isAtUriString, isValidDid} from '@atproto/syntax'

type ModerationPushBase = {
  reason: 'moderation-inbox'
  version: '1'
  recipientDid: string
  serviceDid: string
}

export type ModerationPush = ModerationPushBase &
  (
    | {section: 'reports'; reportId: string}
    | {section: 'subjects'; subject: string}
  )

export function parseModerationPush(data: unknown): ModerationPush | null {
  if (typeof data !== 'object' || data === null) return null

  const {
    reason,
    version,
    recipientDid,
    serviceDid,
    section,
    reportId,
    subject,
  } = data as Record<string, unknown>
  if (
    reason !== 'moderation-inbox' ||
    version !== '1' ||
    typeof recipientDid !== 'string' ||
    !isValidDid(recipientDid) ||
    typeof serviceDid !== 'string' ||
    !isValidDid(serviceDid)
  ) {
    return null
  }

  const base = {reason, version, recipientDid, serviceDid} as const
  if (section === 'reports') {
    if (
      typeof reportId !== 'string' ||
      !/^[1-9][0-9]*$/.test(reportId) ||
      !Number.isSafeInteger(Number(reportId))
    ) {
      return null
    }
    return {...base, section, reportId}
  }

  if (section === 'subjects') {
    if (subject === recipientDid) return {...base, section, subject}
    if (isAtUriString(subject) && !subject.includes('#')) {
      const uri = new AtUri(subject)
      if (uri.host === recipientDid && uri.collection && uri.rkey) {
        return {...base, section, subject}
      }
    }
  }
  return null
}

export function moderationPushDestination(payload: ModerationPush) {
  const moderationService = payload.serviceDid
  if (payload.section === 'reports') {
    return {
      name: 'ModerationInboxReportDetails',
      params: {moderationService, id: payload.reportId},
    } as const
  }
  return {
    name: 'ModerationInboxNoticeDetails',
    params: {moderationService, subject: payload.subject},
  } as const
}
