import { prepareBearerWrite, ToolRefusal } from '../../modules/agent-door'
import { runningPair } from '../../modules/agent-door/pairing'
import type { Actor } from '../queue/types'

/** The queue supplies a conditional primary write and any dependent statements
 * on the same D1. Recheck the sponsorship and grant in that write, including
 * requests that spent time waiting for a separate Business policy approval. */
export async function agentWrite(
  actor: Actor, sql: string, bindings: unknown[], dependents: D1PreparedStatement[] = [],
): Promise<D1Result[]> {
  const ctx = actor.tool
  if (actor.kind !== 'agent' || !ctx || ctx.agent.id !== actor.id || !ctx.scopes.includes('reviews:write')) {
    throw new ToolRefusal('forbidden', 'This action needs a current Lapel writer grant.')
  }
  const grant = ctx.clientId?.match(/^installer-grant:(.+)$/)?.[1]
  if (!ctx.consent && !grant) throw new ToolRefusal('unauthenticated', 'No active Lapel grant.')
  const authority = ctx.consent
    ? `${runningPair} AND NOT EXISTS (
        SELECT 1 FROM agent_door_state s, json_each(s.envelope,'$.revoked.consents') c WHERE s.id=1 AND c.value=?)`
    : `EXISTS(SELECT 1 FROM agent_door_installer_grants g
        WHERE g.id=? AND g.agent=a.id AND g.sponsor=o.id AND g.revoked_at IS NULL
          AND g.expires_at>unixepoch('subsec')*1000)`
  const effect = prepareBearerWrite(ctx, `${sql} AND EXISTS(
    SELECT 1 FROM agent_door_agents a JOIN oa_operators o ON o.id=a.sponsor
      JOIN agent_door_state s ON s.id=1
    WHERE a.id=? AND a.revoked=0 AND o.id=? AND o.role='owner' AND o.status='active'
      AND s.local_paused=0 AND (s.envelope IS NULL OR (
        json_extract(s.envelope,'$.paused')=0 AND json_extract(s.envelope,'$.exp')>unixepoch()
        AND NOT EXISTS(SELECT 1 FROM json_each(s.envelope,'$.revoked.agents') WHERE value=a.id)))
      AND ${authority}
    ) AND`, ...bindings, ctx.agent.id, ctx.person.id, ctx.consent ?? grant)
  return ctx.approvalBatch ? ctx.approvalBatch(effect, dependents) : ctx.db.batch([effect, ...dependents])
}
