// Disposable installation. Both issuers have fresh keys and only sign for the local Worker.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID, webcrypto } from 'node:crypto'
import { serveHosted } from '../../node_modules/@runeditrun/rer/cli/hosted-output.mjs'
import { businessOpenSession } from '../../node_modules/@runeditrun/rer/cli/hosted-business-open.mjs'
import { ownerBindings, ownerClaim, ownerKeys, ownerSession } from '../../node_modules/@runeditrun/rer/cli/hosted-owner.mjs'
import { accessToken, autonomousPolicy, policyEnvelope, seconds, signJws } from '../../node_modules/@runeditrun/rer/modules/agent-door/conformance/crypto.mjs'
import { OWNER_SIGNIN_PATH, ownerSigninDigest } from '../../src/modules/operator-auth/owner-signin-grant.mjs'
import setup from '../../rer-setup.json' with { type: 'json' }
import surface from '../../agent-surface.json' with { type: 'json' }

export async function installation(t) {
  const person = { email: 'owner@example.invalid', sub: randomUUID() }
  const keys = await ownerKeys(process.cwd(), {}, person)
  const { kid, pair, business, installationId, issuer } = keys
  const installer = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const claim = setup.steps.find(step => step.type === 'owner-claim')
  const hosted = await serveHosted(process.cwd(), { fixturePreparation: true, bindings: {
    ...ownerBindings(keys, { claim, native: {}, email: person.email }),
    MAIL_PROVIDER: 'none', MAIL_FROM: '',
    RER_AGENT_INSTALLER_KEYS: JSON.stringify({ installer: await webcrypto.subtle.exportKey('jwk', installer.publicKey) }),
  } })
  t.after(() => hosted.close())
  const { origin } = hosted
  const post = (path, data, headers = {}) => hosted.fetch(path.slice(1), {
    method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(data),
  })
  const { path, claimToken } = await ownerClaim({ claim, hosted, keys, email: person.email })
  const owner = await ownerSession(await post(path, { token: claimToken, displayName: 'Owner', returnTo: '/app' }))
  assert.equal(owner.failure, undefined)
  let { cookie } = owner
  const context = {
    origin, person, business, surface, agentId: 'publisher', consent: randomUUID(), seq: 0, revision: 0,
    signer: { privateKey: pair.privateKey, kid, issuer, installationId },
  }

  async function settings(displayName = 'Workshop') {
    const iat = seconds()
    const settings = await signJws(pair.privateKey, kid, 'rer-business-settings+jwt', {
      v: 1, iss: issuer, aud: origin, sub: installationId, business, email: person.email, owner_id: person.sub,
      jti: randomUUID(), iat, exp: iat + 300, rev: 1,
      values: { display_name: displayName }, logo: null, team: null,
    })
    assert.equal((await post('/api/rer/business-settings', { settings })).status, 200)
  }

  async function policy(document = autonomousPolicy()) {
    const { policy, payload } = await policyEnvelope(context, document)
    assert.equal((await post('/api/rer/agent-policy', { policy })).status, 200)
    Object.assign(context, { revision: payload.revision, seq: payload.seq })
  }

  async function grant(scope, id = 'operations') {
    const iat = seconds()
    const request = await signJws(installer.privateKey, 'installer', 'rer-agent-installer-grant+jwt', {
      v: 1, aud: origin + '/api/rer/agent-grants', job: 'tone-review', scope,
      agent: { id, name: id }, expires_in: 3600, iat, exp: iat + 60, jti: randomUUID(),
    })
    const response = await post('/api/rer/agent-grants', { request })
    assert.equal(response.status, 201)
    return (await response.json()).grant
  }

  async function rpc(token, method, params = {}) {
    const response = await post('/mcp', { jsonrpc: '2.0', id: randomUUID(), method, params }, { authorization: 'Bearer ' + token })
    const { error, result } = await response.json()
    const failure = error?.data ?? result?._meta?.['com.runeditrun/error']
    if (failure) return { status: response.status, ...failure }
    assert.equal(response.status, 200)
    assert.ok(result)
    return result.structuredContent ?? result
  }

  return {
    settings, policy, grant, rpc,
    async open() {
      cookie = await businessOpenSession(hosted, { signer: context.signer, ownerId: person.sub })
    },
    // Stop asks for fresh local proof. Mint a one-time rer signin grant in the
    // disposable database and have the native owner handler consume it.
    async signIn() {
      const db = await (await hosted.preparation()).database('DB')
      const token = randomBytes(32).toString('base64url'), now = Date.now()
      await db.prepare(`INSERT INTO oa_owner_signins(id,token_hash,operator_id,operator_version,created_at,expires_at)
        SELECT ?,?,o.id,o.version,?,? FROM oa_operators o JOIN oa_bootstrap b ON b.claim_id=o.id`)
        .bind(randomUUID(), await ownerSigninDigest(token), now, now + 60_000).run()
      const signed = await ownerSession(await post(OWNER_SIGNIN_PATH, { token }))
      assert.equal(signed.failure, undefined)
      cookie = signed.cookie
    },
    businessToken: scope => accessToken(context, { scope }),
    ownerPost: (path, data) => post(path, data, { cookie }),
    ownerGet: (path, accept = 'application/json') => hosted.fetch(path.slice(1), { headers: { cookie, accept } }),
    ownerDelete: path => hosted.fetch(path.slice(1), { method: 'DELETE', headers: { origin, cookie } }),
    // Mail is off, so the owner is handed the invitation. Open it as its recipient,
    // with cookies of their own.
    async accept(inviteUrl) {
      const link = new URL(inviteUrl)
      assert.equal(link.origin + link.pathname, origin + '/auth/confirm')
      const page = await hosted.fetch((link.pathname + link.search).slice(1), { headers: { accept: 'text/html' } })
      assert.equal(page.status, 200)
      assert.deepEqual(page.headers.getSetCookie(), [])
      await page.body?.cancel()
      const joined = await post(link.pathname, { token: link.searchParams.get('token') })
      assert.equal(joined.headers.get('location'), '/app')
      const { cookie, failure } = await ownerSession(joined)
      assert.equal(failure, undefined)
      return {
        get: (path, accept = 'application/json') => hosted.fetch(path.slice(1), { headers: { cookie, accept } }),
        post: (path, data) => post(path, data, { cookie }),
        delete: path => hosted.fetch(path.slice(1), { method: 'DELETE', headers: { origin, cookie } }),
      }
    },
    call: (token, name, args) => rpc(token, 'tools/call', { name: 'lapel.' + name, arguments: args }),
  }
}
