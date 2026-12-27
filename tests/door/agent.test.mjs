// Run after rer build with node --test tests/door/agent.test.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heldPolicy } from '../../node_modules/@runeditrun/rer/modules/agent-door/conformance/crypto.mjs'
import { installation } from './installation.mjs'

test('Business and installer grants follow one human decision through the installed MCP and owner routes', async t => {
  const { settings, policy, grant, rpc, businessToken, ownerPost, ownerGet, call, open, signIn } = await installation(t)
  await settings()
  await policy()
  const writer = await businessToken('reviews:write')
  const reader = await grant('reviews:read')
  assert.ok((await rpc(writer, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } })).capabilities.tools)
  const readerTools = (await rpc(reader.token, 'tools/list')).tools
  assert.ok(readerTools.length && readerTools.every(tool => tool.annotations.readOnlyHint))

  const draft = {
    source: 'calendar', sourceId: 'workshop', revision: 'v1', channel: 'email',
    venue: 'Workshop team', context: 'Tomorrow’s event, registered participants',
    subject: 'Start time', body: 'We start at 10 tomorrow.\nPlease arrive early.', sharing: 'owner',
    idempotency_key: 'request-review',
  }
  assert.equal((await call(reader.token, 'submit', draft)).code, 'insufficient_scope')
  const shared = { ...draft, sharing: 'reviewers', idempotency_key: 'share-before-joining' }
  assert.equal((await call(writer, 'submit', shared)).code, 'invalid_arguments')
  assert.deepEqual((await call(reader.token, 'list', {})).reviews, [])
  assert.equal((await call(writer, 'submit', { ...draft, source: 'lapel', idempotency_key: 'reserved' })).code, 'invalid_arguments')
  const receipt = await call(writer, 'submit', draft)
  const { id, state } = receipt
  assert.equal(state, 'pending')
  assert.equal('body' in receipt, false)
  assert.equal('context' in receipt, false)
  assert.equal((await call(writer, 'submit', draft)).id, id)
  assert.equal((await call(reader.token, 'withdraw', { id, idempotency_key: 'withdraw-read' })).code, 'insufficient_scope')
  assert.equal((await call(reader.token, 'outcome', { id, result: 'held', idempotency_key: 'held-read' })).code, 'insufficient_scope')
  assert.equal((await call(writer, 'status', { id })).code, 'insufficient_scope')
  assert.deepEqual((await call(reader.token, 'list', {})).reviews.map(review => review.id), [id])
  assert.equal((await call(reader.token, 'status', { id })).body, draft.body)

  const verdict = { choice: 'return', reason: 'unprofessional', note: 'Give people a specific arrival time.' }
  assert.equal((await ownerPost('/api/queue/' + id + '/decision', verdict)).status, 200)
  const returned = await call(reader.token, 'status', { id })
  assert.equal(returned.state, 'returned')
  const { at, ...visible } = returned.decision
  assert.ok(at)
  assert.deepEqual(visible, verdict)
  const revised = await call(writer, 'submit', { ...draft, revision: 'v2', previousId: id, body: 'Please arrive by 9:50 for a 10 am start.', idempotency_key: 'rewrite' })
  assert.equal((await call(reader.token, 'status', { id })).state, 'superseded')
  assert.equal((await call(writer, 'withdraw', { id: revised.id, idempotency_key: 'withdraw' })).state, 'withdrawn')
  const reporter = await grant('reviews:write', 'reporter')
  assert.equal((await call(reporter.token, 'outcome', { id: revised.id, result: 'held', idempotency_key: 'report' })).state, 'withdrawn')
  assert.equal((await call(reader.token, 'status', { id: revised.id })).outcome.result, 'held')

  const revoke = '/agents/api/agents/' + encodeURIComponent(reader.agent.id) + '/revoke'
  assert.equal((await ownerPost(revoke, {})).status, 200)
  assert.equal((await call(reader.token, 'list', {})).status, 401)

  // Letting the tool run submits a draft. It still needs the human tone check.
  await policy(heldPolicy())
  const request = async key => {
    const held = await call(writer, 'submit', { ...draft, sourceId: key, idempotency_key: key })
    assert.equal(held.code, 'approval_required')
    return '/agents/api/approvals/' + held.approval.id
  }
  const approval = async path => (await (await ownerGet(path)).json()).approval
  const path = await request('second-workshop')
  await open()
  const { revision, summary_sha256 } = await approval(path)
  const allowed = await ownerPost(path + '/approve', { revision, summary_sha256 })
  assert.equal((await allowed.json()).approval.state, 'executed')
  const reviews = async () => (await (await ownerGet('/api/reviews')).json()).reviews
  assert.equal((await reviews()).find(item => item.sourceId === 'second-workshop').state, 'pending')

  // Stop withdraws a still-waiting Business request before it can reach the queue.
  const waiting = await request('third-workshop')
  assert.equal((await approval(waiting)).state, 'pending')
  await signIn()
  assert.equal((await ownerPost('/auth/settings/business', { stop: true })).status, 200)
  assert.equal((await approval(waiting)).state, 'refused')
  assert.equal((await rpc(writer, 'tools/list')).status, 401)
  assert.ok((await (await ownerGet('/auth/settings/identity')).json()).business.stopped)
  assert.equal((await reviews()).length, 3)
})
