import type { AuthAuditStatement, Operator, Session } from '../../modules/operator-auth/index.mjs'
import { reviewerNumber } from './number'

export interface Person {
 id: string; displayName: string; email: string; status: 'invited' | 'active'
 /** Only while active: what a draft names to reach this person alone. It gives no access, and a new invitation changes it. */
 reviewerGrant?: string
 /** Only while active: the short number a request to share with this person shows the owner. Left out if two active reviewers would show the same one. */
 reviewerNumber?: string
}

/** The account an email names now. Writes repeat the id, email and version, so a changed account is never granted. */
export type Account = Pick<Operator, 'id' | 'email' | 'role' | 'status' | 'version'>

export const accountByEmail = (db: D1Database, email: string) =>
 db.prepare('SELECT id,email,role,status,version FROM oa_operators WHERE email=?').bind(email).first<Account>()

export const accountById = (db: D1Database, id: string) =>
 db.prepare('SELECT id,email,role,status,version FROM oa_operators WHERE id=?').bind(id).first<Account>()

export const grantId = (db: D1Database, operatorId: string) =>
 db.prepare('SELECT grant_id FROM lapel_reviewers WHERE operator_id=?').bind(operatorId).first<string>('grant_id')

export async function holdsActiveGrant(db: D1Database, operatorId: string): Promise<boolean> {
 return !!await db.prepare(`SELECT 1 AS held FROM lapel_reviewers r JOIN oa_operators o ON o.id=r.operator_id
  WHERE r.operator_id=? AND o.role='member' AND o.status='active'`).bind(operatorId).first()
}

export async function people(db: D1Database): Promise<Person[]> {
 const { results } = await db.prepare(`SELECT o.id,o.display_name AS displayName,o.email,o.status,r.grant_id AS reviewerGrant
  FROM lapel_reviewers r JOIN oa_operators o ON o.id=r.operator_id
  WHERE o.role='member' AND o.status IN ('invited','active') ORDER BY r.granted_at,o.id`).all<Person & { reviewerGrant: string }>()
 const listed = await Promise.all(results.map(async ({ reviewerGrant, ...person }): Promise<Person> =>
  person.status === 'active' ? { ...person, reviewerGrant, reviewerNumber: await reviewerNumber(reviewerGrant) } : person))
 return listed.map(({ reviewerNumber: number, ...person }) =>
  number && listed.filter(other => other.reviewerNumber === number).length === 1 ? { ...person, reviewerNumber: number } : person)
}

/** Joins the native invitation's own transaction, which has just asserted a pending member and a live link. */
export const pendingGrant = (operatorId: string, id: string, now: number): AuthAuditStatement => [
 `INSERT INTO lapel_reviewers(operator_id,granted_at,grant_id) VALUES(?,?,?)
  ON CONFLICT(operator_id) DO UPDATE SET granted_at=excluded.granted_at,grant_id=excluded.grant_id`, [operatorId, now, id]]

// The owner's session and authority must still hold when the write runs, not only when it was read.
const ownerFence = `EXISTS(SELECT 1 FROM oa_sessions s JOIN oa_operators a ON a.id=s.operator_id
 WHERE s.id=? AND s.revoked_at IS NULL AND s.expires_at>? AND s.operator_version=a.version
 AND a.id=? AND a.version=? AND a.status='active' AND a.role='owner')`
const fenceArgs = (owner: Session, now: number) => [owner.id, now, owner.operator.id, owner.operator.version]

/** Grants a member who already signs in here. Repeating it keeps the grant they have. */
export async function grantActive(db: D1Database, owner: Session, account: Account): Promise<boolean> {
 const now = Date.now()
 await db.prepare(`INSERT INTO lapel_reviewers(operator_id,granted_at,grant_id)
  SELECT id,?,? FROM oa_operators WHERE id=? AND email=? AND version=? AND role='member' AND status='active' AND ${ownerFence}
  ON CONFLICT(operator_id) DO NOTHING`)
  .bind(now, crypto.randomUUID(), account.id, account.email, account.version, ...fenceArgs(owner, now)).run()
 return holdsActiveGrant(db, account.id)
}

/** A removed member comes back only by accepting a new invitation: the marker the accounts keep for a cancelled one. */
export async function requireInvitation(db: D1Database, owner: Session, account: Account): Promise<void> {
 const now = Date.now()
 await db.prepare(`INSERT INTO oa_invitation_cancellations(operator_id,operator_version)
  SELECT id,version FROM oa_operators WHERE id=? AND email=? AND version=? AND role='member' AND status='inactive' AND ${ownerFence}
  ON CONFLICT(operator_id) DO NOTHING`)
  .bind(account.id, account.email, account.version, ...fenceArgs(owner, now)).run()
}
