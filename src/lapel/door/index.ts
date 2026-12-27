import { operatorAuth, type Bindings } from '../../auth.server'
import { rejectedResponse } from '../../base/rejected-response'
import branding from '../../branding.json'
import {
  CORE_CAPABILITIES, createAgentDoor, isAgentDoorPath, operatorAuthPeople, type Person,
} from '../../modules/agent-door'
import { business, businessTrust } from './business'
import { tools } from './tools'

const settingsPaths = ['/api/rer/business-settings', '/rer-business-logo', '/rer-business.css']
const asOwner = (person: Person | null) => person?.active && person.role === 'owner' ? person : null

function agentDoor(env: Bindings, ctx: ExecutionContext) {
  const db = env.DB
  const trust = businessTrust(env)
  const auth = operatorAuth(env, work => ctx.waitUntil(work))
  const native = operatorAuthPeople({
    db, session: request => auth.getSession(request),
    ...(trust ? { provesPerson: request => auth.provesPerson!(request) } : {}),
  })
  // A reviewer signs into the same app as the owner but has no seat in
  // Business approvals, agent administration, audit or tool discovery.
  const people = {
    ...native,
    async session(request: Request) { return asOwner(await native.session(request)) },
    async sponsor(claims: { sub: string }) { return asOwner(await native.sponsor(claims)) },
    async person(id: string) { return asOwner(await native.person(id)) },
  }
  return createAgentDoor({
    seed: 'lapel', name: branding.name, specialist: 'tone review',
    db, origin: env.AUTH_ORIGIN, trust, people, tools, capabilities: CORE_CAPABILITIES,
    instructions: [
      'Use lapel.submit only for final text already cleared for this audience and sharing choice. No contact details, private conversations, handles or record links.',
      'Use owner unless the owner has cleared wider sharing. For one chosen reviewer use named with the reviewerGrant the owner gave you. If it is refused, ask the owner. Never switch to reviewers or another person instead.',
      'A Business approval lets a tool run. A separate human read in Lapel decides tone only.',
      'Read lapel.status again before use. Check the exact revision, words, audience, sharing, reviewerGrant if named, expiry and current approval. A past decision or a replayed write is never proof of current eligibility.',
      'A return, edit or changed context needs a new revision with previousId. The source controls facts, permissions, privacy and any delivery. Report what happened with lapel.outcome.',
    ].join(' '),
    installer: {
      keys: env.RER_AGENT_INSTALLER_KEYS ? JSON.parse(env.RER_AGENT_INSTALLER_KEYS) : null,
      jobs: [{ id: 'tone-review', title: 'Submit drafts and follow human tone reviews', scopes: ['reviews:read', 'reviews:write'] }],
      async sponsor() {
        const row = await db.prepare(`SELECT o.id FROM oa_operators o
          LEFT JOIN oa_bootstrap b ON b.claim_id=o.id
          WHERE o.role='owner' AND o.status='active'
          ORDER BY b.claim_id IS NULL, o.created_at, o.id LIMIT 1`).first<{ id: string }>()
        return row ? people.person(row.id) : null
      },
    },
  })
}

export async function lapelDoor(request: Request, env: Bindings, ctx: ExecutionContext): Promise<Response | null> {
  const path = new URL(request.url).pathname
  const settings = settingsPaths.includes(path)
  if (!settings && !isAgentDoorPath(path)) return null
  try {
    const door = settings ? business(env) : agentDoor(env, ctx)
    const response = await door.handle(request)
    return response && rejectedResponse(request, response)
  } catch {
    return rejectedResponse(request, Response.json({ error: 'connection_unavailable' }, {
      status: 503, headers: { 'cache-control': 'no-store' },
    }))
  }
}
