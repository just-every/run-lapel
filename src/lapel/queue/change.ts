// Changes to one existing review. Each is a single conditional UPDATE, so of two
// racing calls exactly one lands; the other reads the settled row and either
// recognises its own repeat or is refused.
import { decider, producer } from './access'
import { conflict, forbidden, notFound } from './errors'
import { readOutcome, readVerdict } from './input'
import { stateAt, toReview, transact, write, type Row, type Statement } from './store'
import type { Actor, Outcome, Review, Verdict } from './types'

const settled: Record<Review['state'], string> = {
  pending: 'This review changed. Reload and try again.',
  approved: 'This review was already decided.',
  returned: 'This review was already decided.',
  superseded: 'A newer revision replaced this one.',
  withdrawn: 'This review was withdrawn.',
  expired: 'This review has expired.',
}

/** One person's one decision, while the review waits and they may still see it. */
export async function decide(db: D1Database, actor: Actor, id: string, verdict: Verdict): Promise<void> {
  const { allowed, sees } = decider(actor)
  const { choice, reason, note } = readVerdict(verdict)
  const now = Date.now()
  const [changed, found] = await transact(db, allowed, [
    [`UPDATE lapel_reviews AS r SET state=?,decision=?,decision_reason=?,decision_note=?,decided_at=?,decided_by=?,decided_name=?
      WHERE r.id=? AND r.state='pending' AND r.expires_at>max(?,unixepoch('subsec')*1000) AND ${sees.sql} RETURNING id`,
    choice === 'approve' ? 'approved' : 'returned', choice, reason, note, now, actor.id, actor.name, String(id), now, ...sees.args],
    [`SELECT r.* FROM lapel_reviews r WHERE r.id=? AND ${sees.sql}`, String(id), ...sees.args],
  ])
  if (changed.length) return
  const row = found[0] as Row | undefined
  if (!row) throw notFound()
  const repeated = row.decided_by === actor.id && row.decision === choice && row.decision_reason === reason && row.decision_note === note
  if (!repeated) throw conflict(settled[stateAt(row, Date.now())])
}

interface Change {
  /** When the change still applies. `?1` is the id and `args` follow it. */
  open: string
  args?: Array<string | null>
  /** The new values, whose own `extra` arguments come last. */
  set: string
  extra?: Statement[1][]
}

/** The row after the change, or as it stands when the change no longer applies. */
async function amend(db: D1Database, actor: Actor, id: string, { open, args = [], set, extra = [] }: Change): Promise<Row> {
  const read = async () => {
    const [found] = await transact(db, producer(db, actor), [[`SELECT *,(${open}) AS open FROM lapel_reviews WHERE id=?1`, String(id), ...args]])
    if (!found[0]) throw notFound()
    return found[0] as Row & { open: number }
  }
  const before = await read()
  if (!before.open) return before
  const { changed, rows: [after] } = await write(db, actor,
    [`UPDATE lapel_reviews SET ${set} WHERE id=?1 AND (${open})`, String(id), ...args, ...extra],
    [['SELECT * FROM lapel_reviews WHERE id=?', String(id)]])
  if (changed) return after[0] as Row
  const raced = await read()
  // It still applies, so only the caller's access can have ended.
  if (raced.open) throw forbidden()
  return raced
}

/** Takes the text out of use, decided or not. A replaced revision is already out. */
export async function withdraw(db: D1Database, actor: Actor, id: string): Promise<Review> {
  const row = await amend(db, actor, id, { open: "state IN ('pending','approved','returned')", set: "state='withdrawn'" })
  if (row.state !== 'withdrawn') throw conflict(settled.superseded)
  return toReview(row, Date.now())
}

const rank = (value: string) => `CASE ${value} WHEN 'unknown' THEN 0 WHEN 'held' THEN 1 WHEN 'used' THEN 2 ELSE -1 END`

/**
 * Records what the source says became of this exact text. It is accepted in any
 * state, because a send can finish after its review was replaced, withdrawn or
 * expired, and it changes no state. A report only firms up: unknown, then held,
 * then used, so a late or repeated report cannot undo a recorded send.
 */
export async function outcome(db: D1Database, actor: Actor, id: string, result: Outcome, reference?: string): Promise<Review> {
  const report = readOutcome(result, reference)
  const row = await amend(db, actor, id, {
    open: `${rank('outcome')}<${rank('?2')} OR (outcome=?2 AND outcome_reference IS NULL AND ?3 IS NOT NULL)`,
    args: [report.result, report.reference],
    set: 'outcome=?2,outcome_reference=COALESCE(?3,outcome_reference),outcome_at=CASE WHEN outcome IS ?2 THEN outcome_at ELSE ?4 END',
    extra: [Date.now()],
  })
  const recorded = row.outcome === report.result && (report.reference === null || row.outcome_reference === report.reference)
  if (!recorded) throw conflict(`This text already has an outcome on record: ${row.outcome}.`)
  return toReview(row, Date.now())
}
