import { decider, producer } from './access'
import { notFound, QueueError } from './errors'
import { readPage } from './input'
import { toCard, toReview, transact, type Row, type Statement } from './store'
import type { Actor, Card, Review } from './types'

/** Maximum number of cards handed to a reader at once. */
const QUEUE_LENGTH = 50

export async function status(db: D1Database, actor: Actor, id: string): Promise<Review> {
  const [found] = await transact(db, producer(db, actor), [['SELECT * FROM lapel_reviews WHERE id=?', String(id)]])
  if (!found[0]) throw notFound()
  return toReview(found[0] as Row, Date.now())
}

/** Newest first. `before` is the last id of the page already read. */
export async function list(db: D1Database, actor: Actor, options?: { state?: Review['state']; limit?: number; before?: string }): Promise<Review[]> {
  const allowed = producer(db, actor)
  const { state, limit, before } = readPage(options)
  const now = Date.now()
  const where: string[] = [], args: Array<string | number> = []
  if (state === 'expired') { where.push("state IN ('pending','approved') AND expires_at<=?"); args.push(now) }
  else if (state !== null) {
    where.push('state=?'); args.push(state)
    if (state === 'pending' || state === 'approved') { where.push('expires_at>?'); args.push(now) }
  }
  if (before !== null) { where.push('seq<(SELECT seq FROM lapel_reviews WHERE id=?)'); args.push(before) }
  const statements: Statement[] = [[`SELECT * FROM lapel_reviews ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY seq DESC LIMIT ?`, ...args, limit]]
  if (before !== null) statements.push(['SELECT 1 FROM lapel_reviews WHERE id=?', before])
  const [rows, cursor] = await transact(db, allowed, statements)
  if (cursor && !cursor.length) throw new QueueError(400, 'before is not a known review id.')
  return (rows as Row[]).map(row => toReview(row, now))
}

/** The cards waiting for this person, oldest first. */
export async function pending(db: D1Database, actor: Actor, after?: string): Promise<Card[]> {
  const { allowed, sees } = decider(actor)
  // The last skipped revision must still belong to this reader, but it may
  // have expired, been decided, withdrawn or replaced since they saw it.
  const position = after === undefined ? { sql: '', args: [] } : {
    sql: `AND r.seq > (SELECT r.seq FROM lapel_reviews r WHERE r.id=? AND ${sees.sql})`,
    args: [after, ...sees.args],
  }
  const [rows] = await transact(db, allowed, [
    [`SELECT r.* FROM lapel_reviews r WHERE r.state='pending' AND r.expires_at>? ${position.sql}
      AND ${sees.sql} ORDER BY r.seq LIMIT ?`,
    Date.now(), ...position.args, ...sees.args, QUEUE_LENGTH],
  ])
  return (rows as Row[]).map(toCard)
}
