// Who may review. Accounts, sessions, invitations and mail are the native
// operator accounts; this adds the owner's individual grant and nothing else.
import { authConfig, operatorAuth, type Bindings } from '../../auth.server'
import { operatorMail } from '../../mail.server.mjs'
import { createOperatorAuth, normalizeEmail, type AuthHooks, type RolePolicy, type Session } from '../../modules/operator-auth/index.mjs'
import { businessOpenProof } from '../../modules/owner-claim/business-open.mjs'
import { business, businessTrust } from '../door/business'
import type { Actor } from '../queue/types'
import { guarded, PeopleError } from './errors'
import { accountByEmail, accountById, grantActive, grantId, holdsActiveGrant, pendingGrant, people, requireInvitation, type Person } from './grants'

export type { Person } from './grants'
export { PeopleError } from './errors'

/** The signed-in owner or reviewer. Null for everyone else: signed out, an admin, or a member without a grant. */
export async function current(request: Request, env: Bindings): Promise<Actor | null> {
 return guarded(async () => {
  const operator = (await operatorAuth(env).getSession(request))?.operator
  if (!operator) return null
  const actor = { id: operator.id, name: operator.displayName }
  if (operator.role === 'owner') return { ...actor, kind: 'owner' }
  return operator.role === 'member' && await holdsActiveGrant(env.DB, operator.id) ? { ...actor, kind: 'reviewer' } : null
 })
}

export async function roster(request: Request, env: Bindings): Promise<Person[]> {
 return guarded(async () => {
  await requireOwner(request, env)
  return people(env.DB)
 })
}

export interface Invited {
 /** `email`: the mail provider took it, which is not proof it arrived. `development`: a local or demo copy sent nothing.
  * `active`: they already sign in here and can review now. `share`: no email went, and the owner passes the link on. */
 delivery: 'email' | 'development' | 'active' | 'share'
 /** Only with `share`: this person's own single-use invitation, given once to the owner who asked. Never store or log it. */
 inviteUrl?: string
 expiresAt?: number
}

/** Invites one person to review. Someone who already signs in here as a member is granted at once, without mail. */
export async function invite(request: Request, env: Bindings, input: { email: string; displayName: string }): Promise<Invited> {
 return guarded(async () => {
  const post = sameOriginPost(request, env)
  const owner = await requireOwner(post, env)
  const email = normalizeEmail(input?.email), displayName = personName(input?.displayName)
  const account = await accountByEmail(env.DB, email)
  if (account && account.role !== 'member') throw new PeopleError(409, 'That person already manages this installation and cannot be added as a reviewer.')
  if (account?.status === 'active') {
   if (!await grantActive(env.DB, owner, account)) throw changed()
   return { delivery: 'active' }
  }
  if (account?.status === 'inactive') await requireInvitation(env.DB, owner, account)

  const grant = crypto.randomUUID()
  const auth = ownerAccounts(env, grant)
  // The declaration leaves out what accounts/admin.mjs answers when no mail went.
  const sent: { delivery?: string; inviteUrl?: string; expiresAt?: number } = await auth.invite(post, { email, displayName, role: 'member', returnTo: '/app' })
  if (sent.delivery === undefined) return { delivery: 'email' }
  // A newer invitation, a cancellation or an acceptance ended this one meanwhile.
  const invited = await accountByEmail(env.DB, email)
  if (invited?.status !== 'invited' || await grantId(env.DB, invited.id) !== grant) throw changed()
  if (sent.delivery === 'failed') {
   if (sent.inviteUrl && sent.expiresAt) return { delivery: 'share', inviteUrl: sent.inviteUrl, expiresAt: sent.expiresAt }
   await auth.cancelInvitation(post, invited.id)
   throw new PeopleError(503, 'The invitation email could not be sent, so no one was added. Check this installation’s mail settings.')
  }
  // Nothing was sent: a local or demo copy suppressed it. Anywhere else the link is no longer live.
  if (env.AUTH_LOCAL !== 'true' && env.RER_DEMO !== '1') throw changed()
  return { delivery: 'development' }
 })
}

/** Ends a reviewer's grant and sign-in at once, or cancels their pending invitation. Repeating it changes nothing. */
export async function remove(request: Request, env: Bindings, id: string): Promise<void> {
 return guarded(async () => {
  const post = sameOriginPost(request, env)
  await requireOwner(post, env)
  const account = typeof id === 'string' ? await accountById(env.DB, id) : null
  if (account?.role === 'member' && account.status === 'inactive') return
  if (!account || account.role !== 'member' || !await grantId(env.DB, account.id)) throw new PeopleError(404, 'That reviewer was not found.')
  const auth = ownerAccounts(env)
  // The status change and the end of the grant are one transaction (0030).
  if (account.status === 'invited') await auth.cancelInvitation(post, account.id)
  else await auth.setOperatorStatus(post, account.id, 'inactive')
 })
}

/** A reviewer ends their own access: the grant, their sessions and their sign-in here. Only the owner's new invitation, accepted, brings them back. */
export async function leave(request: Request, env: Bindings): Promise<void> {
 return guarded(async () => {
  const post = sameOriginPost(request, env)
  const actor = await current(post, env)
  if (actor?.kind !== 'reviewer') throw new PeopleError(403, 'Only a signed-in reviewer can leave.')
  await accounts(env, ({ actor: self, action, target }) => action === 'operators:deactivate' && self.role === 'member' && target?.id === self.id)
   .setOperatorStatus(post, actor.id, 'inactive')
 })
}

// The accounts of operatorAuth under a narrower policy. Keep the two alike: the
// company named in the mail and the proof an owner gives by opening from the Business.
function accounts(env: Bindings, rolePolicy: RolePolicy, hooks: AuthHooks = {}) {
 const trust = businessTrust(env)
 return createOperatorAuth({
  db: env.DB, config: authConfig(env), mailSender: operatorMail(env),
  clientIp: request => request.headers.get('CF-Connecting-IP') ?? '', rolePolicy, hooks,
  businessSettings: business(env),
  ...(trust ? { businessOpenProof: businessOpenProof({ db: env.DB, trust }) } : {}),
 })
}

// The native accounts, for the owner alone. A new invitation and its grant are
// written in one transaction, so neither exists without the other.
const ownerAccounts = (env: Bindings, grant?: string) => accounts(env, ({ actor }) => actor.role === 'owner', {
 audit: ({ action, subjectId, now }) => grant && subjectId && action === 'operators.invite' ? [pendingGrant(subjectId, grant, now)] : [],
})

const changed = () => new PeopleError(409, 'This person’s access just changed. Refresh the list and try again.')

async function requireOwner(request: Request, env: Bindings): Promise<Session> {
 const session = await operatorAuth(env).getSession(request)
 if (session?.operator.role !== 'owner') throw new PeopleError(403, 'Sign in as the owner to manage reviewers.')
 return session
}

// The native mutations admit only a same-origin POST. A DELETE passes the same
// origin check here and reaches them as one, without its spent body.
function sameOriginPost(request: Request, env: Bindings): Request {
 if (!['POST', 'DELETE'].includes(request.method) || request.headers.get('origin') !== env.AUTH_ORIGIN || request.headers.get('sec-fetch-site') === 'cross-site') throw new PeopleError(403, 'This request is not allowed.')
 return new Request(request.url, { method: 'POST', headers: request.headers })
}

function personName(value: unknown): string {
 if (typeof value !== 'string' || !value.trim() || value.length > 120 || /[\x00-\x1f]/.test(value)) throw new PeopleError(400, 'Enter a name of up to 120 characters.')
 return value.trim()
}
