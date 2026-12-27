import type { JsonSchema, JsonSchemaObject } from '../../modules/agent-door'

function text(maxLength: number, description?: string) {
  return { type: 'string', minLength: 1, maxLength, ...(description ? { description } : {}) }
}
function oneOf(...values: string[]) { return { type: 'string', enum: values } }
function record(properties: Record<string, JsonSchema>, required = Object.keys(properties)): JsonSchemaObject {
  return { type: 'object', properties, required, additionalProperties: false }
}

const time = { type: 'integer' }
const id = text(100, 'The Lapel review ID for one exact revision.')
const result = oneOf('used', 'held', 'unknown')
const state = oneOf('pending', 'approved', 'returned', 'superseded', 'withdrawn', 'expired')
const reference = text(200, 'An opaque record ID. Omit personal data, addresses and URLs.')
const draft = {
  source: text(100, 'Stable name of the originating tool. The name lapel is reserved for manual owner drafts.'),
  sourceId: text(200, 'Stable opaque item ID in that tool. Omit personal data.'),
  revision: text(200, 'Immutable version of the words and context in the source.'),
  previousId: text(100, 'For a new revision, the latest Lapel review ID of this source item.'),
  channel: oneOf('email', 'post', 'reply', 'dm'),
  venue: text(200, 'Platform or sender display name.'),
  context: text(2_000, 'General audience and situation, without private conversation or contact details.'),
  subject: text(1_000, 'Exact email subject. Required for email.'),
  body: text(50_000, 'Exact final plain text for a human tone check.'),
  sharing: {
    ...oneOf('owner', 'reviewers', 'named'),
    description: 'Choose owner for private review. Choose named only if sharing with one chosen reviewer is allowed, and give their reviewerGrant. Choose reviewers only if sharing with currently active invited reviewers is allowed. The owner can always answer.',
  },
  reviewerGrant: {
    type: 'string', pattern: '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$',
    description: 'The chosen reviewer’s private reference, which the owner copies from Lapel. Required when sharing is named. Omit otherwise. It is never a name or an email address.',
  },
  expiresAt: { ...time, description: 'UTC Unix milliseconds. Omit for 72 hours after arrival.' },
}
const required = ['source', 'sourceId', 'revision', 'channel', 'venue', 'context', 'body', 'sharing']
export const submission = record(draft, required)
export const byId = record({ id })
export const page = record({ state, limit: { type: 'integer', minimum: 1, maximum: 100 }, before: id }, [])
export const report = record({ id, result, reference }, ['id', 'result'])

// A write-only grant gets an acknowledgement, never a copy of a draft or a reviewer's note.
export const receipt = record({ id, state, expiresAt: time })
const summary = record({ id, state, createdAt: time, expiresAt: time, outcome: result }, ['id', 'state', 'createdAt', 'expiresAt'])
export const summaries = record({ reviews: { type: 'array', items: summary } })
export const detail = record({
  ...draft, id, state, createdAt: time,
  decision: record({
    choice: oneOf('approve', 'return'), reason: oneOf('offensive', 'unprofessional'), note: text(500), at: time,
  }, ['choice', 'at']),
  outcome: record({ result, at: time, reference }, ['result', 'at']),
}, [...required, 'id', 'state', 'createdAt', 'expiresAt'])
