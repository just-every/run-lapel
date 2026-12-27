import { defineTool, ToolRefusal, type ClassAndFacts, type ToolContext } from '../../modules/agent-door'
import { list, outcome, QueueError, status, submit, withdraw, type Actor, type DraftInput, type Outcome, type Review } from '../queue'
import { people } from '../people/grants'
import { reviewerNumber } from '../people/number'
import * as schema from './schema'

const clauses = ['LAPEL-AGENT-001']
const read = { scope: 'reviews:read', readOnly: true, clauses }
const write = { scope: 'reviews:write', readOnly: false, clauses, outputSchema: schema.receipt }

function actor(tool: ToolContext): Actor {
  if (!tool.person.active || tool.person.role !== 'owner') {
    throw new ToolRefusal('forbidden', 'Only an active owner can sponsor a Lapel agent.')
  }
  return { kind: 'agent', id: tool.agent.id, name: tool.agent.name, tool }
}

const sensitive = {
  classes: ['sensitive' as const],
  classify(_args: Record<string, unknown>, ctx: ToolContext): ClassAndFacts[] {
    actor(ctx)
    return [{ class: 'sensitive', facts: { kind: 'correspondence', measure: 1 } }]
  },
}

async function fromQueue<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation
  } catch (error) {
    if (!(error instanceof QueueError)) throw error
    const code = {
      400: 'invalid_arguments', 403: 'forbidden', 404: 'review_not_found',
      409: 'review_conflict', 422: 'invalid_arguments', 503: 'reviews_unavailable',
    }[error.status]
    throw new ToolRefusal(code, error.message)
  }
}

/** Refuse a mismatched choice before anyone is asked to approve it. The queue
 * checks that the reference is current, in the transaction that stores the draft. */
function checkSharing({ sharing, reviewerGrant }: Record<string, unknown>) {
  if (sharing === 'named' && reviewerGrant === undefined) {
    throw new ToolRefusal('invalid_arguments', 'Give the reviewerGrant of the one reviewer the owner chose. Nothing was shared.', { field: 'reviewerGrant' })
  }
  if (sharing !== 'named' && reviewerGrant !== undefined) {
    throw new ToolRefusal('invalid_arguments', 'reviewerGrant is only for named sharing. Nothing was shared.', { field: 'reviewerGrant' })
  }
}

/** The number the owner's list shows beside the chosen reviewer, never the reference itself. Without one active
 * match the owner could not tell who would read this, so a new revision is refused before anyone is asked. A
 * revision already here shares nothing new: the queue returns its receipt or refuses the change. */
async function chosenReviewer(db: D1Database, args: Record<string, unknown>): Promise<string> {
  const grant = String(args.reviewerGrant)
  const reviewer = (await people(db)).find(person => person.reviewerGrant === grant)
  if (reviewer?.reviewerNumber) return reviewer.reviewerNumber
  if (!await db.prepare('SELECT 1 FROM lapel_reviews WHERE source=? AND source_id=? AND revision=?')
    .bind(args.source, args.sourceId, args.revision).first()) {
    throw new ToolRefusal('invalid_arguments', reviewer
      ? 'The owner cannot tell this reviewer from another by number, so nothing was shared. Ask the owner to remove this reviewer and invite them again, or choose owner only.'
      : 'The named reviewer is not active under this reference, so nothing was shared. Ask the owner for a current reviewer, or choose owner only.', { field: 'reviewerGrant' })
  }
  return reviewerNumber(grant)
}

async function audience(db: D1Database, args: Record<string, unknown>): Promise<string> {
  switch (args.sharing) {
    case 'owner': return 'Owner only'
    case 'named': return 'Owner and reviewer ' + await chosenReviewer(db, args) + ' · Check this number in Lapel under Reviewers'
    case 'reviewers': return 'Owner and currently active invited reviewers'
    default: throw new ToolRefusal('invalid_arguments', 'Unknown sharing choice.', { field: 'sharing' })
  }
}

const receipt = ({ id, state, expiresAt }: Review) => ({ result: { id, state, expiresAt } })

const draftKind = { email: 'Email from', post: 'Post on', reply: 'Reply on', dm: 'Direct message on' }

function previewLine(value: string, limit: number) {
  let line = ''
  for (const char of value.trim().replace(/\s+/g, ' ')) {
    if (line.length + char.length > limit) return line.trimEnd() + '…'
    line += char
  }
  return line
}

const noReview = 'No saved review matches this ID'
const matchReceipt = 'Match the review ID in History or on the original tool’s receipt.'

async function draftPreview(ctx: ToolContext, id: string) {
  // Leave review_not_found to run, after any required owner decision.
  const review = await fromQueue(status(ctx.db, actor(ctx), id).catch(error => {
    if (error instanceof QueueError && error.status === 404) return null
    throw error
  }))
  if (!review) return null

  // The door checks the preview again at approval. A verdict can arrive while the request waits.
  const { channel, venue, revision, subject, body } = review
  return {
    name: `${draftKind[channel]} ${previewLine(venue, 50)} · Revision ${previewLine(revision, 32)}`,
    text: [
      ...(subject ? ['Subject · ' + previewLine(subject, 80)] : []),
      'Draft · ' + previewLine(body, 120),
      '', 'Review ID · ' + id,
    ].join('\n'),
  }
}

async function changeSummary(ctx: ToolContext, id: string, action: string, items: string[]) {
  // With write-only access, use the supplied receipt ID without checking whether the draft exists.
  const canRead = ctx.scopes.includes(read.scope)
  const draft = canRead ? await draftPreview(ctx, id) : null
  const name = canRead ? draft?.name ?? noReview : 'No draft preview with write-only access'
  return {
    target: { name: action + ' · ' + name, id },
    text: draft?.text ?? 'Review ID · ' + id,
    items: [matchReceipt, ...items],
  }
}

export const tools = [
  defineTool({
    ...write, ...sensitive, name: 'lapel.submit', title: 'Ask for a human tone review',
    description: 'Queue permitted final text for one human read. Keep the same source, sourceId and revision for an exact retry. A rewrite, changed context or changed sharing choice needs a new revision and previousId. Nothing is sent.',
    inputSchema: schema.submission,
    classify(args, ctx) {
      if (String(args.source).trim().toLowerCase() === 'lapel') {
        throw new ToolRefusal('invalid_arguments', 'Lapel is reserved for drafts the owner creates here. Use the name of the originating tool.', { field: 'source' })
      }
      checkSharing(args)
      return sensitive.classify(args, ctx)
    },
    async summary(args, ctx) {
      return {
        target: { name: 'Tone review for ' + args.venue },
        text: String(args.body),
        items: [
          'Channel ' + args.channel, 'Audience and situation • ' + args.context,
          ...(args.subject ? ['Subject • ' + args.subject] : []),
          await audience(ctx.db, args),
          'Revision ' + args.revision,
          ...(args.previousId ? [
            'Replaces review ID · ' + args.previousId, matchReceipt,
            'Any earlier tone approval stops applying. This revision needs its own review.',
          ] : []),
          args.expiresAt ? 'Expires at Unix millisecond ' + args.expiresAt : 'Expires in 72 hours',
        ],
      }
    },
    async run(args, ctx) {
      return receipt(await fromQueue(submit(ctx.db, actor(ctx), args as unknown as DraftInput)))
    },
  }),
  defineTool({
    ...read, ...sensitive, name: 'lapel.status', title: 'Check the current review',
    description: 'Read the exact draft, audience, sharing choice, current state, expiry, decision and reported outcome. A retained decision on a superseded, withdrawn or expired draft cannot clear it for use. Approval covers tone alone.',
    inputSchema: schema.byId, outputSchema: schema.detail, untrusted: true,
    async summary(args, ctx) {
      const id = String(args.id)
      const draft = await draftPreview(ctx, id)
      if (!draft) return { target: { name: noReview }, text: id }
      return {
        target: { name: draft.name }, text: draft.text,
        items: ['Approval lets the agent read the draft and its review. It does not approve the tone or send the message.'],
      }
    },
    async run(args, ctx) {
      const { decision, ...review } = await fromQueue(status(ctx.db, actor(ctx), String(args.id)))
      if (!decision) return { result: review }
      const { by: _reviewer, ...verdict } = decision
      return { result: { ...review, decision: verdict } }
    },
  }),
  defineTool({
    ...read, name: 'lapel.list', title: 'List review states',
    description: 'List review IDs and states newest first. Follow a page with its last ID as before. Default 50 items. Use lapel.status to check the exact words and decision.',
    inputSchema: schema.page, outputSchema: schema.summaries, classes: ['standard'],
    classify(args, ctx) {
      actor(ctx)
      return [{ class: 'standard', facts: { measure: Number(args.limit ?? 50) } }]
    },
    async run(args, ctx) {
      const page = await fromQueue(list(ctx.db, actor(ctx), args))
      return { result: { reviews: page.map(({ id, state, createdAt, expiresAt, outcome }) => ({
        id, state, createdAt, expiresAt, ...(outcome ? { outcome: outcome.result } : {}),
      })) } }
    },
  }),
  defineTool({
    ...write, ...sensitive, name: 'lapel.withdraw', title: 'Withdraw a review',
    description: 'Withdraw one revision from review and further use. This retains its history and does not recall a message.',
    inputSchema: schema.byId,
    summary: (args, ctx) => changeSummary(ctx, String(args.id), 'Withdraw', [
      'Withdrawing takes this revision out of review and use. Any earlier tone approval stops applying.',
      'Lapel keeps the history. This does not approve the tone, send a message or recall one.',
    ]),
    async run(args, ctx) {
      return receipt(await fromQueue(withdraw(ctx.db, actor(ctx), String(args.id))))
    },
  }),
  defineTool({
    ...write, ...sensitive, name: 'lapel.outcome', title: 'Record the source outcome',
    description: 'Record what the source reports for this exact review ID. Use unknown if evidence is missing. This never sends anything or changes the tone decision.',
    inputSchema: schema.report,
    summary: (args, ctx) => changeSummary(ctx, String(args.id), 'Record outcome', [
      'Source reports ' + args.result, ...(args.reference ? ['Reference ' + args.reference] : []),
      'Approval records this report only. It does not change the tone decision, permit use or send the message.',
    ]),
    async run(args, ctx) {
      return receipt(await fromQueue(outcome(ctx.db, actor(ctx), String(args.id), args.result as Outcome, args.reference as string | undefined)))
    },
  }),
]
