// The queue's public types. Times are epoch milliseconds, ids are opaque.

export type Channel = 'email' | 'post' | 'reply' | 'dm'
/** Who may read a draft besides the owner: nobody, everyone active when it arrives, or one named reviewer. */
export type Sharing = 'owner' | 'reviewers' | 'named'
export type Outcome = 'used' | 'held' | 'unknown'
export type Reason = 'offensive' | 'unprofessional'

export interface DraftInput {
  source: string
  sourceId: string
  revision: string
  /** The latest review of this source item; required for every revision after the first. */
  previousId?: string
  channel: Channel
  /** Display name of the platform or sender. */
  venue: string
  /** The audience and the situation. */
  context: string
  /** Required for email. */
  subject?: string
  body: string
  sharing: Sharing
  /** The one active reviewer's grant from the owner's list. Required for `named`, refused otherwise. */
  reviewerGrant?: string
  /** Defaults to 72 hours after arrival. */
  expiresAt?: number
}

/** What a person reviewing sees: the text and its situation, nothing about its source. */
export interface Card {
  id: string
  channel: Channel
  venue: string
  context: string
  subject?: string
  body: string
  createdAt: number
  expiresAt: number
}

export interface Review extends Card {
  source: string
  sourceId: string
  revision: string
  previousId?: string
  sharing: Sharing
  /** Only with `named`: the grant it was shared with, kept after that grant ends. */
  reviewerGrant?: string
  /** Only `approved` may still be used. A decision stays on record in every later state. */
  state: 'pending' | 'approved' | 'returned' | 'superseded' | 'withdrawn' | 'expired'
  /** `by` is a display name; the agent door leaves it out. */
  decision?: { choice: 'approve' | 'return'; reason?: Reason; note?: string; at: number; by: string }
  /** What the source reported about this exact text. It never permits anything. */
  outcome?: { result: Outcome; at: number; reference?: string }
}

export interface Verdict {
  choice: 'approve' | 'return'
  /** Required for `return`, refused for `approve`, as is a note. */
  reason?: Reason
  note?: string
}

export interface Actor {
  id: string
  name: string
  kind: 'owner' | 'reviewer' | 'agent'
  /** The agent door's context for the admitted call, set only there. Without it an agent has no access. */
  tool?: import('../../modules/agent-door').ToolContext
}
