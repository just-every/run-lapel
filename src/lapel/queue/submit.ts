import { activeReviewers, producer } from './access'
import { conflict, forbidden, invalid } from './errors'
import { readDraft, type Draft } from './input'
import { toReview, transact, write, type Row, type Statement } from './store'
import type { Actor, DraftInput, Review } from './types'

const DEFAULT_LIFE_MS = 72 * 3600_000

/** The end of an item's chain: the one review nothing has replaced. */
const latest = (source: string, sourceId: string) => `SELECT r.id FROM lapel_reviews r WHERE r.source=${source} AND r.source_id=${sourceId}
  AND NOT EXISTS(SELECT 1 FROM lapel_reviews n WHERE n.previous_id=r.id)`

/** `named` is stored as `reviewers` narrowed by its grant. */
const stored = (draft: Draft): Row['sharing'] => draft.sharing === 'named' ? 'reviewers' : draft.sharing

/** The active reviewers a shared draft reaches: the one whose grant it names, or all when it names none. */
const readers = (grant: string) => `${activeReviewers} AND (${grant} IS NULL OR g.grant_id=${grant})`

// Shared work reaches only the reviewers active when it arrives. With none, nobody
// who joins later could read it either, so it is refused instead of stored.
const reviewerCheck = (draft: Draft): Statement => [`SELECT EXISTS(SELECT 1 FROM ${readers('?1')}) AS ok`, draft.reviewerGrant]

function requireReviewer(draft: Draft, [check]: unknown[]) {
  if (draft.sharing === 'owner' || (check as { ok: number }).ok) return
  throw invalid(draft.sharing === 'named'
    ? 'The named reviewer is not active under this reference, so nothing was submitted or replaced. Ask the owner for a current reviewer, then submit again. Or choose owner only.'
    : 'No reviewer is active right now, so nothing was submitted or replaced. Invite an eligible reviewer or wait for one to join, then submit again. Or choose owner only.')
}

const sameDraft = (row: Row, draft: Draft) =>
  row.channel === draft.channel && row.venue === draft.venue && row.context === draft.context
  && row.subject === draft.subject && row.body === draft.body
  && row.sharing === stored(draft) && row.reviewer_grant === draft.reviewerGrant
  && (draft.expiresAt === null ? row.expiry_chosen === 0 : row.expiry_chosen === 1 && row.expires_at === draft.expiresAt)

/** The review this exact revision already has, or null when it may be added now. */
async function recorded(db: D1Database, actor: Actor, draft: Draft): Promise<Row | null> {
  const [found, end, reviewer] = await transact(db, producer(db, actor), [
    ['SELECT * FROM lapel_reviews WHERE source=? AND source_id=? AND revision=?', draft.source, draft.sourceId, draft.revision],
    [latest('?1', '?2'), draft.source, draft.sourceId],
    reviewerCheck(draft),
  ])
  const row = found[0] as Row | undefined
  if (row) {
    if (!sameDraft(row, draft)) throw conflict('This revision was already submitted with different content. Submit the change as a new revision.')
    return row
  }
  if (draft.expiresAt !== null && draft.expiresAt <= Date.now()) throw invalid('expiresAt must be in the future, in milliseconds.')
  if (((end[0] as { id: string } | undefined)?.id ?? null) !== draft.previousId) {
    throw conflict(draft.previousId === null
      ? 'This item already has a review. Name the latest one as previousId.'
      : 'previousId is not the latest review of this item.')
  }
  requireReviewer(draft, reviewer)
  return null
}

/**
 * Adds one revision. In the same transaction it replaces the review it names and
 * records who may see it. Sending the same revision again returns the first review;
 * a revision that does not follow the latest one, or is shared while no reviewer it
 * would reach is active, changes nothing.
 */
export async function submit(db: D1Database, actor: Actor, input: DraftInput): Promise<Review> {
  const draft = readDraft(input)
  const earlier = await recorded(db, actor, draft)
  if (earlier) return toReview(earlier, Date.now())
  const id = crypto.randomUUID(), now = Date.now()
  const { changed, rows: [, , added, reviewer] } = await write(db, actor,
    [`INSERT INTO lapel_reviews(id,source,source_id,revision,previous_id,channel,venue,context,subject,body,sharing,created_at,expires_at,expiry_chosen,reviewer_grant)
      SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15
      WHERE ?13>max(?12,unixepoch('subsec')*1000) AND ?5 IS (${latest('?2', '?3')})
       AND (?11='owner' OR EXISTS(SELECT 1 FROM ${readers('?15')}))
       AND NOT EXISTS(SELECT 1 FROM lapel_reviews WHERE source=?2 AND source_id=?3 AND revision=?4)`,
    id, draft.source, draft.sourceId, draft.revision, draft.previousId, draft.channel, draft.venue, draft.context, draft.subject, draft.body,
    stored(draft), now, draft.expiresAt ?? now + DEFAULT_LIFE_MS, draft.expiresAt === null ? 0 : 1, draft.reviewerGrant], [
      // Each change names the new row, so none acts unless it was added.
      [`UPDATE lapel_reviews SET state='superseded' WHERE state IN ('pending','approved','returned')
        AND id=(SELECT previous_id FROM lapel_reviews WHERE id=?)`, id],
      [`INSERT INTO lapel_review_readers(review_id,operator_id,grant_id)
        SELECT n.id,g.operator_id,g.grant_id FROM lapel_reviews n JOIN ${readers('n.reviewer_grant')} WHERE n.id=? AND n.sharing='reviewers'`, id],
      ['SELECT * FROM lapel_reviews WHERE id=?', id],
      reviewerCheck(draft),
    ])
  if (changed) return toReview(added[0] as Row, now)
  // Another call settled this item first, the last reviewer it would reach left, or the caller's access ended.
  const raced = await recorded(db, actor, draft)
  if (raced) return toReview(raced, Date.now())
  // Someone may have joined since, so ask what held when the write was refused.
  requireReviewer(draft, reviewer)
  throw forbidden()
}
