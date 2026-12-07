/**
 * Where an official thread stands. A thread without a poll (or whose poll
 * the viewer cannot see) stays in `discussion`.
 */
export type ThreadStage = 'discussion' | 'voting' | 'closed' | 'outcome'

export type ThreadHistoryKind =
  'pinned' | 'votingOpened' | 'votingClosed' | 'outcomePublished'

export type ThreadHistoryEvent = {kind: ThreadHistoryKind; date: number}

type ThreadPoll = {
  phase: string
  phaseDeadline?: string
  minimumViewTier?: string
  votingOpenedAt?: string
  votingClosedAt?: string
}

type ThreadOutcome = {
  officialThreadSlug?: string
  communityUri?: string
  createdAt: string
}

type ThreadRecord = {slug: string; communityUri: string; createdAt: string}

/** Outcomes the organizers published for this thread, not for the poll alone. */
export function selectThreadOutcomes<T extends ThreadOutcome>(
  record: ThreadRecord,
  outcomes: (T | null | undefined)[],
): T[] {
  return outcomes.filter(
    (item): item is T =>
      item?.officialThreadSlug === record.slug &&
      item.communityUri === record.communityUri,
  )
}

export function getThreadStage({
  poll,
  hasOutcome,
  now,
}: {
  poll?: ThreadPoll | null
  hasOutcome: boolean
  now: number
}): ThreadStage {
  // Agora-created polls are public. Any other linked ballot keeps its own
  // access checks on the poll screen, so nothing is inferred from it here.
  if (!poll || poll.minimumViewTier !== 'public') return 'discussion'
  const deadline = Date.parse(poll.phaseDeadline ?? '')
  const closed =
    poll.phase === 'resolved' ||
    (poll.phase === 'voting' && Number.isFinite(deadline) && deadline <= now)
  if (closed) return hasOutcome ? 'outcome' : 'closed'
  return poll.phase === 'voting' ? 'voting' : 'discussion'
}

/** Dated milestones of the thread, oldest first. Undated ones are left out. */
export function getThreadHistory({
  record,
  poll,
  outcomes,
}: {
  record: ThreadRecord
  poll?: ThreadPoll | null
  outcomes: ThreadOutcome[]
}): ThreadHistoryEvent[] {
  const events: {kind: ThreadHistoryKind; date?: string}[] = [
    {kind: 'pinned', date: record.createdAt},
  ]
  if (poll?.minimumViewTier === 'public') {
    events.push({kind: 'votingOpened', date: poll.votingOpenedAt})
    if (poll.phase === 'resolved') {
      events.push({kind: 'votingClosed', date: poll.votingClosedAt})
    }
  }
  for (const outcome of outcomes) {
    events.push({kind: 'outcomePublished', date: outcome.createdAt})
  }
  return events
    .map(({kind, date}) => ({kind, date: Date.parse(date ?? '')}))
    .filter(event => Number.isFinite(event.date))
    .sort((left, right) => left.date - right.date)
}
