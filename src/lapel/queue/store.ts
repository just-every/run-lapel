// Runs guarded statements as one D1 transaction and turns stored rows into the
// public shapes.
import { agentWrite } from '../door/write'
import { producer, type Condition } from './access'
import { forbidden, QueueError } from './errors'
import type { Actor, Card, Channel, Outcome, Reason, Review, Sharing } from './types'

export interface Row {
  id: string
  source: string
  source_id: string
  revision: string
  previous_id: string | null
  channel: Channel
  venue: string
  context: string
  subject: string | null
  body: string
  sharing: Exclude<Sharing, 'named'>
  /** Set on `reviewers` alone, and narrows it to the one named reviewer. */
  reviewer_grant: string | null
  created_at: number
  expires_at: number
  expiry_chosen: number
  state: Exclude<Review['state'], 'expired'>
  decision: 'approve' | 'return' | null
  decision_reason: Reason | null
  decision_note: string | null
  decided_at: number | null
  decided_by: string | null
  decided_name: string | null
  outcome: Outcome | null
  outcome_at: number | null
  outcome_reference: string | null
}

export type Statement = [sql: string, ...args: Array<string | number | null>]

/** All statements commit together or not at all; a caller `allowed` refuses gets 403. */
export async function transact(db: D1Database, allowed: Condition, statements: Statement[]): Promise<unknown[][]> {
  let results: D1Result[]
  try {
    results = await db.batch([[`SELECT ${allowed.sql} AS ok`, ...allowed.args] as Statement, ...statements]
      .map(([sql, ...args]) => db.prepare(sql).bind(...args)))
  } catch (cause) {
    throw new QueueError(503, 'Reviews are unavailable right now. Try again shortly.', { cause })
  }
  const [admitted, ...rest] = results.map(result => result.results)
  if (!(admitted[0] as { ok: number }).ok) throw forbidden()
  return rest
}

/**
 * A producer's change: one primary statement ending in its WHERE conditions, then
 * dependents that must have no effect unless it did. The live authority joins those
 * conditions. For an agent the door adds its grant, and a held request also commits
 * its approval here, or refuses with the door's own error, which passes through.
 */
export async function write(db: D1Database, actor: Actor, [sql, ...args]: Statement, dependents: Statement[]): Promise<{ changed: boolean; rows: unknown[][] }> {
  const allowed = producer(db, actor)
  if (actor.kind === 'agent') {
    const [primary, ...rest] = await agentWrite(actor, sql, args, dependents.map(([sql, ...args]) => db.prepare(sql).bind(...args)))
    return { changed: primary.meta.changes > 0, rows: rest.map(result => result.results) }
  }
  const [primary, ...rows] = await transact(db, allowed, [[`${sql} AND ${allowed.sql} RETURNING id`, ...args, ...allowed.args], ...dependents])
  return { changed: primary.length > 0, rows }
}

/** Waiting and approved work lapses at its expiry; every other state is already final for use. */
export const stateAt = (row: Row, now: number): Review['state'] =>
  (row.state === 'pending' || row.state === 'approved') && row.expires_at <= now ? 'expired' : row.state

export function toCard(row: Row): Card {
  return {
    id: row.id, channel: row.channel, venue: row.venue, context: row.context,
    ...(row.subject === null ? {} : { subject: row.subject }),
    body: row.body, createdAt: row.created_at, expiresAt: row.expires_at,
  }
}

export function toReview(row: Row, now: number): Review {
  return {
    ...toCard(row),
    source: row.source, sourceId: row.source_id, revision: row.revision,
    ...(row.previous_id === null ? {} : { previousId: row.previous_id }),
    ...(row.reviewer_grant === null ? { sharing: row.sharing } : { sharing: 'named', reviewerGrant: row.reviewer_grant }),
    state: stateAt(row, now),
    ...(row.decision === null ? {} : { decision: {
      choice: row.decision,
      ...(row.decision_reason === null ? {} : { reason: row.decision_reason }),
      ...(row.decision_note === null ? {} : { note: row.decision_note }),
      at: row.decided_at!, by: row.decided_name!,
    } }),
    ...(row.outcome === null ? {} : { outcome: {
      result: row.outcome, at: row.outcome_at!,
      ...(row.outcome_reference === null ? {} : { reference: row.outcome_reference }),
    } }),
  }
}
