// Run after rer build with node --test tests/door/people.test.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installation } from './installation.mjs'

const ok = async response => {
  const body = await response.json()
  assert.equal(response.status, 200, body.error)
  return body
}
const refused = async (response, status) => {
  const { error } = await response.json()
  assert.equal(response.status, status, error)
  assert.ok(error)
}
const queue = async person => (await ok(await person.get('/api/queue'))).cards
const ids = cards => cards.map(card => card.id)
const decide = (person, id, verdict) => person.post('/api/queue/' + id + '/decision', verdict)
const approve = { choice: 'approve' }

async function workspace(t) {
  const site = await installation(t)
  const owner = { get: site.ownerGet, post: site.ownerPost, delete: site.ownerDelete }
  return {
    ...site, owner,
    people: async () => (await ok(await owner.get('/api/reviewers'))).people,
    async invite(displayName) {
      const email = displayName.toLowerCase() + '@example.invalid'
      const { delivery, inviteUrl } = await ok(await owner.post('/api/reviewers', { email, displayName }))
      assert.equal(delivery, 'share')
      return inviteUrl
    },
    // The owner's own draft, added by hand in the app.
    add: async (sourceId, sharing) => (await ok(await owner.post('/api/reviews', {
      source: 'lapel', sourceId, revision: '1', channel: 'post', venue: 'Workshop page',
      context: 'People who follow the workshop', body: 'New for ' + sourceId + '. Come and try it.', sharing,
    }))).review,
  }
}

test('An invited reader returns a shared draft, approves its rewrite, and the owner and agent see the first decision', async t => {
  const { owner, people, invite, accept, add, settings, policy, grant, call } = await workspace(t)
  await settings()
  await policy()
  const writer = (await grant('reviews:write')).token
  const follower = (await grant('reviews:read', 'follower')).token
  const status = id => call(follower, 'status', { id })

  const invitation = await invite('Robin')
  assert.deepEqual((await people()).map(person => person.status), ['invited'])
  const reader = await accept(invitation)
  assert.deepEqual((await people()).map(person => [person.displayName, person.status]), [['Robin', 'active']])

  const words = {
    channel: 'email', venue: 'Workshop team', context: 'People booked on tomorrow’s workshop',
    subject: 'Start time', body: 'Be there at 10. Do not be late again.',
  }
  const submit = async (revision, change) => {
    const receipt = await call(writer, 'submit', {
      ...words, source: 'calendar', sourceId: 'workshop', revision, sharing: 'reviewers', idempotency_key: revision, ...change,
    })
    assert.equal(receipt.state, 'pending', receipt.message)
    return receipt.id
  }
  const first = await submit('v1')
  const own = (await add('pottery', 'owner')).id

  // The reader gets the shared words and their situation. The rest stays with the owner.
  const view = await ok(await reader.get('/api/queue'))
  assert.deepEqual(view.me, { name: 'Robin', kind: 'reviewer' })
  const [{ createdAt, expiresAt, ...card }, ...others] = view.cards
  assert.ok(expiresAt > createdAt)
  assert.deepEqual(card, { id: first, ...words })
  assert.deepEqual(others, [])
  assert.deepEqual(ids(await queue(owner)), [first, own])
  await refused(await decide(reader, own, approve), 404)
  for (const path of ['/api/reviews', '/api/reviewers']) await refused(await reader.get(path), 403)

  // The first decision stands. Sending it again after a lost reply is safe.
  const verdict = { choice: 'return', reason: 'unprofessional', note: 'Drop the last sentence.' }
  await ok(await decide(reader, first, verdict))
  await ok(await decide(reader, first, verdict))
  await refused(await decide(owner, first, approve), 409)
  assert.deepEqual(await queue(reader), [])
  const returned = await status(first)
  assert.equal(returned.state, 'returned')
  const { at, ...visible } = returned.decision
  assert.ok(at)
  assert.deepEqual(visible, verdict)

  // The words change again while the reader has the rewrite open. Only the latest can be approved.
  const second = await submit('v2', { previousId: first, body: 'Please be there at 10.' })
  assert.deepEqual(ids(await queue(reader)), [second])
  const third = await submit('v3', { previousId: second, body: 'Please join us from 9:50 for a 10 am start.' })
  await refused(await decide(reader, second, approve), 409)
  assert.deepEqual(ids(await queue(reader)), [third])
  await ok(await decide(reader, third, approve))
  await ok(await decide(reader, third, approve))
  await refused(await decide(reader, third, verdict), 409)
  assert.equal((await status(third)).state, 'approved')
  const reported = await call(writer, 'outcome', { id: third, result: 'used', idempotency_key: 'sent' })
  assert.equal(reported.state, 'approved', reported.message)
  const late = await call(writer, 'outcome', { id: third, result: 'held', idempotency_key: 'late-hold' })
  assert.equal(late.code, 'review_conflict')

  // The owner's record keeps every revision, who decided and what the source did.
  const { reviews } = await ok(await owner.get('/api/reviews'))
  assert.deepEqual(reviews.map(({ id, state, decision, outcome }) => [id, state, decision?.choice, decision?.by, outcome?.result]), [
    [third, 'approved', 'approve', 'Robin', 'used'],
    [second, 'superseded', undefined, undefined, undefined],
    [own, 'pending', undefined, undefined, undefined],
    [first, 'superseded', 'return', 'Robin', undefined],
  ])
  assert.deepEqual(ids(await queue(owner)), [own])
})

test('Readers see only drafts shared while they are active, and leaving or removal ends their access', async t => {
  const { owner, people, invite, accept, add } = await workspace(t)
  const robin = await accept(await invite('Robin'))
  const early = (await add('early', 'reviewers')).id
  const casey = await accept(await invite('Casey'))
  assert.deepEqual(await queue(casey), [])
  await refused(await decide(casey, early, approve), 404)
  const later = (await add('later', 'reviewers')).id
  assert.deepEqual(ids(await queue(casey)), [later])
  assert.deepEqual(ids(await queue(robin)), [early, later])

  await ok(await casey.delete('/api/reviewers/me'))
  await refused(await casey.get('/api/queue'), 401)
  await refused(await decide(casey, later, approve), 401)
  const [left, ...others] = await people()
  assert.equal(left.displayName, 'Robin')
  assert.deepEqual(others, [])
  assert.deepEqual(ids(await queue(robin)), [early, later])

  await ok(await owner.delete('/api/reviewers/' + left.id))
  await refused(await decide(robin, early, approve), 401)
  assert.deepEqual(await people(), [])
  assert.deepEqual(ids(await queue(owner)), [early, later])

  // Coming back takes a new invitation, and it opens new drafts alone.
  const returning = await accept(await invite('Robin'))
  assert.deepEqual(await queue(returning), [])
  await refused(await decide(returning, early, approve), 404)
  const fresh = (await add('fresh', 'reviewers')).id
  assert.deepEqual(ids(await queue(returning)), [fresh])
  await ok(await decide(owner, early, approve))
  await ok(await decide(returning, fresh, approve))
  assert.deepEqual(ids(await queue(owner)), [later])
})
