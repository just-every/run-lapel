import { authConfig, type Bindings } from '../../auth.server'
import type { Trust } from '../../modules/agent-door'
import { createBusinessSettings } from '../../modules/business-settings'
import { createOperatorAuth } from '../../modules/operator-auth/index.mjs'

export interface DoorBindings {
  RER_BUSINESS_TRUST?: string
  RER_OWNER_CLAIM_ISSUER?: string
  RER_OWNER_CLAIM_INSTALLATION_ID?: string
  RER_OWNER_CLAIM_APP_ORIGIN?: string
  RER_OWNER_CLAIM_PUBLIC_KEYS?: string
  RER_AGENT_INSTALLER_KEYS?: string
}

/** Business settings need the addresses of the claimed owner. Lapel does not
 * adopt a Business roster. Only an invitation in Lapel gives reviewer access. */
export function business(env: Bindings) {
  const team = createOperatorAuth({
    db: env.DB,
    config: authConfig(env),
    clientIp: request => request.headers.get('CF-Connecting-IP') ?? '',
  }).businessTeam
  return createBusinessSettings({
    db: env.DB, trust: env.RER_BUSINESS_TRUST, team,
    business: { settings: 1, values: ['display_name'] },
  })
}

export function businessTrust(env: Bindings): Trust | null {
  const issuer = env.RER_OWNER_CLAIM_ISSUER
  const installationId = env.RER_OWNER_CLAIM_INSTALLATION_ID
  const keys = env.RER_OWNER_CLAIM_PUBLIC_KEYS
  if (!issuer && !installationId && !keys && !env.RER_OWNER_CLAIM_APP_ORIGIN) return null
  if (!issuer || !installationId || !keys) throw new Error('Incomplete Business connection')
  return { issuer, installationId, appOrigin: env.RER_OWNER_CLAIM_APP_ORIGIN ?? env.AUTH_ORIGIN, publicKeys: JSON.parse(keys) }
}
