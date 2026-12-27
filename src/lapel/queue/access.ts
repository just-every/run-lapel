// Who may do what, as SQL conditions. Each one runs inside the statement it guards,
// so removing a person takes effect on their very next read or write, even one
// already in flight. Each uses plain `?`, which SQLite numbers after any `?N` written
// before it, so place a condition last where a statement numbers its own.
import { forbidden } from './errors'
import type { Actor } from './types'

export interface Condition { sql: string; args: string[] }

const owner = (id: string): Condition => ({
  sql: "EXISTS(SELECT 1 FROM oa_operators o WHERE o.id=? AND o.role='owner' AND o.status='active')",
  args: [id],
})

/** Reviewers whose access is live now: an active member holding a grant. */
export const activeReviewers = "lapel_reviewers g JOIN oa_operators o ON o.id=g.operator_id AND o.role='member' AND o.status='active'"

/** Submitting and following work: an owner, or an agent within a call its door admitted on
 * this store. The door rechecks an agent's grant around a read, and inside each write. */
export function producer(db: D1Database, actor: Actor): Condition {
  if (actor.kind === 'agent' && actor.tool?.db === db && actor.tool.agent.id === actor.id) return { sql: '1', args: [] }
  if (actor.kind === 'owner') return owner(actor.id)
  throw forbidden()
}

/** Deciding: `allowed` admits the person at all, `sees` admits them to the row aliased `r`. */
export function decider(actor: Actor): { allowed: Condition; sees: Condition } {
  if (actor.kind === 'owner') return { allowed: owner(actor.id), sees: owner(actor.id) }
  if (actor.kind !== 'reviewer') throw forbidden()
  return {
    allowed: { sql: `EXISTS(SELECT 1 FROM ${activeReviewers} WHERE g.operator_id=?)`, args: [actor.id] },
    sees: {
      sql: `EXISTS(SELECT 1 FROM ${activeReviewers} JOIN lapel_review_readers v ON v.operator_id=g.operator_id AND v.grant_id=g.grant_id
       WHERE v.review_id=r.id AND g.operator_id=?)`,
      args: [actor.id],
    },
  }
}
