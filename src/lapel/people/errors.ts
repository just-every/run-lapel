import { AuthError } from '../../modules/operator-auth/index.mjs'

export type PeopleStatus = 400 | 403 | 404 | 409 | 422 | 503

/** Its message is written for the person reading it and is safe to return as it is. */
export class PeopleError extends Error {
 constructor(readonly status: PeopleStatus, message: string) {
  super(message)
  this.name = 'PeopleError'
 }
}

const conflict = 'This person’s access just changed. Refresh the list and try again.'
const known: Record<string, [PeopleStatus, string]> = {
 unauthenticated: [403, 'Sign in as the owner to manage reviewers.'],
 invalid_email: [400, 'Enter a valid email address.'],
 invalid_display_name: [400, 'Enter a name of up to 120 characters.'],
 email_not_allowed: [403, 'This installation does not allow that email address.'],
 invitation_conflict: [409, conflict],
 authority_changed: [409, conflict],
 invitation_required: [409, conflict],
 operator_not_found: [404, 'That reviewer was not found.'],
 rate_limited: [503, 'Too many invitations in a short time. Wait 15 minutes and try again.'],
}

/** Runs work so that only a PeopleError leaves it: no account code, SQL or provider words. */
export async function guarded<T>(work: () => Promise<T>): Promise<T> {
 try {
  return await work()
 } catch (error) {
  if (error instanceof PeopleError) throw error
  if (error instanceof AuthError) {
   const answer = known[error.code]
   if (answer) throw new PeopleError(...answer)
   if (error.status === 403) throw new PeopleError(403, 'This request is not allowed.')
  }
  throw new PeopleError(503, 'Reviewer access is unavailable. Try again.')
 }
}
