import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { installation } from './installation.mjs'

async function ok(response) {
  const body = await response.json()
  assert.equal(response.status, 200, body.error)
  return body
}

test('A reader skips two batches, returns one later draft and revisits the skipped messages', async t => {
  const { ownerGet, ownerPost, accept } = await installation(t)
  const invitation = await ok(await ownerPost('/api/reviewers', {
    displayName: 'Robin', email: 'robin@example.invalid',
  }))
  const reader = await accept(invitation.inviteUrl)
  async function page(after) {
    const path = after ? '/api/queue?after=' + encodeURIComponent(after) : '/api/queue'
    return (await ok(await reader.get(path))).cards.map(card => card.id)
  }

  let number = 0
  async function add(options = {}) {
    const { review } = await ok(await ownerPost('/api/reviews', {
      source: 'lapel', sourceId: 'clay-' + ++number, revision: '1', channel: 'post',
      venue: 'Studio', context: 'Pottery fans', body: 'Join clay class ' + number + '.',
      sharing: 'reviewers', ...options,
    }))
    return review.id
  }
  async function history() {
    const all = []
    while (all.length < number) {
      const query = all.length ? '?before=' + all.at(-1).id : ''
      const { reviews } = await ok(await ownerGet('/api/reviews' + query))
      assert.ok(reviews.length)
      all.push(...reviews)
    }
    return all.reverse()
  }

  const shared = [await add()]
  const privateId = await add({ sharing: 'owner' })
  const expiresAt = Date.now() + 2000
  const expiring = await add({ expiresAt })
  const fill = async count => {
    while (shared.length < count) shared.push(await add())
  }
  await fill(64)
  // Wait for the Worker's observed expiry, even if filling the queue was fast.
  let state
  do {
    const { review } = await ok(await ownerGet('/api/reviews/' + expiring))
    state = review.state
    if (state !== 'pending') break
    await delay(100)
  } while (Date.now() < expiresAt + 5000)
  assert.equal(state, 'expired')

  // Find the batch boundary with more work waiting. Bound setup if paging breaks.
  let first = await page()
  while (first.length === shared.length && shared.length < 256) {
    await fill(shared.length * 2)
    first = await page()
  }
  const size = first.length
  assert.ok(size > 1 && size < shared.length, 'Start with more than one full batch')
  async function checkPages(expected, after) {
    for (let i = 0; i < expected.length; i += size) {
      const batch = await page(after)
      assert.deepEqual(batch, expected.slice(i, i + size))
      after = batch.at(-1)
    }
    assert.deepEqual(await page(after), [])
  }
  await fill(2 * size + 3)
  assert.deepEqual(first, shared.slice(0, size))
  assert.deepEqual(await page(first[0]), shared.slice(1, size + 1))
  assert.deepEqual(await page(privateId), [])
  assert.deepEqual(await page(expiring), shared.slice(1, size + 1))

  // The owner withdraws an earlier card and the very cursor the reader just skipped.
  for (const id of [first[0], first.at(-1)]) {
    const { review } = await ok(await ownerPost('/api/reviews/' + id + '/withdraw', {}))
    assert.equal(review.state, 'withdrawn')
  }
  const second = await page(first.at(-1))
  assert.deepEqual(second, shared.slice(size, 2 * size))
  const later = await page(second.at(-1))
  assert.deepEqual(later, shared.slice(2 * size, 3 * size))
  assert.deepEqual((await history()).filter(review => review.decision), [])

  const verdict = { choice: 'return', reason: 'unprofessional' }
  await ok(await reader.post('/api/queue/' + later[0] + '/decision', verdict))
  const remaining = shared.slice(2 * size + 1)
  await checkPages(remaining, second.at(-1))
  const arrival = await add()
  assert.deepEqual(await page(remaining.at(-1)), [arrival])

  // Show skipped messages from the beginning, including every surviving original.
  const pending = [...first.slice(1, -1), ...second, ...remaining, arrival]
  await checkPages(pending)
  const records = await history()
  assert.deepEqual(records.filter(r => r.state === 'pending' && r.id !== privateId).map(r => r.id), pending)
  const decisions = records.filter(r => r.decision)
  assert.deepEqual(decisions.map(r => [r.id, r.state]), [[later[0], 'returned']])
  const { at, ...decision } = decisions[0].decision
  assert.deepEqual(decision, { ...verdict, by: 'Robin' })
})
