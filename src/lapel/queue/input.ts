// Checks what callers send. Accepted text is kept exactly as given, never trimmed or
// normalised: a decision is about those exact words.
import { invalid, QueueError } from './errors'
import type { Channel, DraftInput, Outcome, Reason, Review, Sharing, Verdict } from './types'

const channels: readonly Channel[] = ['email', 'post', 'reply', 'dm']
const sharings: readonly Sharing[] = ['owner', 'reviewers', 'named']
const outcomes: readonly Outcome[] = ['used', 'held', 'unknown']
const reasons: readonly Reason[] = ['offensive', 'unprofessional']
const states: readonly Review['state'][] = ['pending', 'approved', 'returned', 'superseded', 'withdrawn', 'expired']

// NUL and unpaired surrogates do not survive storage unchanged.
const unstorable = /[\0\uD800-\uDFFF]/u

function text(value: unknown, field: string, max: number): string {
  if (typeof value !== 'string' || !value.trim()) throw invalid(`${field} is required.`)
  if (value.length > max) throw invalid(`${field} is too long (${max} characters at most).`)
  if (unstorable.test(value)) throw invalid(`${field} contains characters that cannot be stored.`)
  return value
}

const optional = (value: unknown, field: string, max: number) => value === undefined || value === null ? null : text(value, field, max)

function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (!allowed.includes(value as T)) throw invalid(`${field} must be one of: ${allowed.join(', ')}.`)
  return value as T
}

function record(value: unknown, what: string): asserts value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new QueueError(400, `${what} must be an object.`)
}

export interface Draft {
  source: string
  sourceId: string
  revision: string
  previousId: string | null
  channel: Channel
  venue: string
  context: string
  subject: string | null
  body: string
  sharing: Sharing
  reviewerGrant: string | null
  expiresAt: number | null
}

const grantId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

function readSharing(input: DraftInput): Pick<Draft, 'sharing' | 'reviewerGrant'> {
  const sharing = oneOf(input.sharing, sharings, 'sharing')
  const reviewerGrant = input.reviewerGrant ?? null
  if (sharing !== 'named') {
    if (reviewerGrant !== null) throw invalid('reviewerGrant is only for sharing with one named reviewer. Set sharing to named, or leave it out.')
  } else if (typeof reviewerGrant !== 'string' || !grantId.test(reviewerGrant)) {
    throw invalid('Sharing with one named reviewer needs reviewerGrant, their reference from the owner’s reviewer list.')
  }
  return { sharing, reviewerGrant }
}

export function readDraft(input: DraftInput): Draft {
  record(input, 'The draft')
  const channel = oneOf(input.channel, channels, 'channel')
  const expiresAt = input.expiresAt ?? null
  if (expiresAt !== null && !Number.isSafeInteger(expiresAt)) throw invalid('expiresAt must be a whole number of milliseconds.')
  return {
    source: text(input.source, 'source', 100),
    sourceId: text(input.sourceId, 'sourceId', 200),
    revision: text(input.revision, 'revision', 200),
    previousId: optional(input.previousId, 'previousId', 100),
    channel,
    venue: text(input.venue, 'venue', 200),
    context: text(input.context, 'context', 2_000),
    subject: channel === 'email' ? text(input.subject, 'subject', 1_000) : optional(input.subject, 'subject', 1_000),
    body: text(input.body, 'body', 50_000),
    ...readSharing(input),
    expiresAt,
  }
}

export function readVerdict(verdict: Verdict): { choice: Verdict['choice']; reason: Reason | null; note: string | null } {
  record(verdict, 'The decision')
  const choice = oneOf(verdict.choice, ['approve', 'return'] as const, 'choice')
  const note = verdict.note === '' ? null : optional(verdict.note, 'note', 500)
  if (choice === 'return') return { choice, reason: oneOf(verdict.reason, reasons, 'reason'), note }
  // "Approve, but change this" would release words the reviewer wanted changed.
  if (note !== null || (verdict.reason ?? null) !== null) throw invalid('An approval takes no reason or note. Return the draft to ask for a change.')
  return { choice, reason: null, note: null }
}

export function readOutcome(result: Outcome, reference?: string): { result: Outcome; reference: string | null } {
  return { result: oneOf(result, outcomes, 'result'), reference: optional(reference, 'reference', 200) }
}

export interface Page { state: Review['state'] | null; limit: number; before: string | null }

export function readPage(options: { state?: Review['state']; limit?: number; before?: string } = {}): Page {
  record(options, 'The list options')
  const { state = null, limit = 50, before = null } = options
  if (state !== null && !states.includes(state)) throw new QueueError(400, `state must be one of: ${states.join(', ')}.`)
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new QueueError(400, 'limit must be a whole number from 1 to 100.')
  if (before !== null && typeof before !== 'string') throw new QueueError(400, 'before must be a review id.')
  return { state, limit, before }
}
