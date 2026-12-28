// Run after rer build with node --test tests/door/people.test.mjs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'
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
    async invite(displayName, email = displayName.toLowerCase() + '@example.invalid') {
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

test('An owner can pick an older return by its ending and audience and revise just that post', async t => {
  const { owner, add } = await workspace(t)
  const { module: { recentReturns, ReturnedWork } } = await runnerImport('./src/lapel/app/History.tsx', { configFile: false })
  async function feedback() {
    const { reviews } = await ok(await owner.get(recentReturns))
    return renderToStaticMarkup(createElement(ReturnedWork, { reviews, compact: true, error: '' }))
  }
  const targets = html => Array.from(html.matchAll(/href="\/app\?view=add&amp;previous=([^"]+)"/g), ([, id]) => id)
  const submit = async fields => (await ok(await owner.post('/api/reviews', {
    source: 'lapel', revision: '1', channel: 'post', venue: 'Pond club', context: 'New sailors', sharing: 'owner', ...fields,
  }))).review
  const opening = 'Join us at the paper boat festival for a quiet afternoon on the pond. ' +
    'We have plenty of folding paper, a covered bench and a long runway. '
  const west = await submit({ sourceId: 'west', body: opening + 'Only experts at the west dock.' })
  const east = await submit({ sourceId: 'east', body: opening + 'Beginners stay off the east pier.' })
  // The same words can be returned for one audience and still wait on another's rewrite.
  const veterans = await submit({ sourceId: 'veterans', body: west.body, context: 'Sailors racing since the first regatta' })
  const waiting = await add('festival', 'owner')
  const verdict = { choice: 'return', reason: 'unprofessional' }
  await ok(await decide(owner, east.id, { ...verdict, note: 'Sounds unfriendly.' }))
  await ok(await decide(owner, veterans.id, { ...verdict, note: 'Skip the boast.' }))
  await ok(await decide(owner, west.id, { ...verdict, note: 'Include new visitors.' }))

  // The last post returned was submitted first. Find it without opening an editor.
  const choices = [...(await feedback()).matchAll(/<summary>(.*?)<\/summary>(.*?)<\/details>/gs)]
  assert.equal(choices.length, 3)
  assert.ok(choices.some(([, summary]) => summary.includes('east pier')))
  const matching = choices.filter(([, summary]) => summary.includes('west dock') && summary.includes(west.context))
  assert.equal(matching.length, 1)
  const [[, , panel]] = matching
  assert.ok(panel.includes(west.body) && panel.includes('Include new visitors.'))
  assert.ok(!panel.includes('Sounds unfriendly.') && !panel.includes('Skip the boast.'))
  const links = targets(panel)
  assert.deepEqual(links, [west.id])
  const rewrite = await submit({
    sourceId: west.sourceId, previousId: links[0], revision: '2', body: opening + 'Everyone is welcome at the west dock.',
  })
  assert.equal(rewrite.state, 'pending')
  assert.equal(rewrite.decision, undefined)
  assert.deepEqual(ids(await queue(owner)), [waiting.id, rewrite.id])
  assert.deepEqual(targets(await feedback()), [veterans.id, east.id])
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

test('A named review follows one current invitation and never widens on retry or reinvitation', async t => {
  const { owner, people, invite, accept, settings, policy, businessToken, grant, call } = await workspace(t)
  await settings()
  await policy()
  const writer = await businessToken('reviews:write')
  const follower = (await grant('reviews:read')).token
  const status = id => call(follower, 'status', { id })
  const submit = (draft, key) => call(writer, 'submit', { ...draft, idempotency_key: key })
  const draft = {
    source: 'studio-calendar', sourceId: 'open-house', revision: '1', channel: 'post',
    venue: 'Studio calendar', context: 'Neighbours planning to visit',
    body: 'The studio is open this Saturday. Come say hello!', sharing: 'named',
  }
  const selected = await accept(await invite('Avery', 'avery.studio@example.invalid'))
  const otherInvitation = await invite('Avery', 'avery.calendar@example.invalid')
  const getPerson = async email => (await people()).find(person => person.email === email)
  const person = await getPerson('avery.studio@example.invalid')
  const otherPerson = () => getPerson('avery.calendar@example.invalid')
  assert.ok(person.reviewerGrant)
  assert.equal((await otherPerson()).reviewerGrant, undefined)
  const other = await accept(otherInvitation)
  const otherGrant = (await otherPerson()).reviewerGrant
  assert.ok(otherGrant)
  assert.notEqual(otherGrant, person.reviewerGrant)

  assert.equal((await submit(draft, 'missing-recipient')).code, 'invalid_arguments')
  const request = { ...draft, reviewerGrant: person.reviewerGrant }
  for (const sharing of ['owner', 'reviewers']) {
    assert.equal((await submit({ ...request, sharing }, sharing)).code, 'invalid_arguments')
  }
  const receipt = await submit(request, 'named')
  assert.equal(receipt.state, 'pending', receipt.message)
  assert.equal(receipt.reviewerGrant, undefined)
  const { id } = receipt
  const [card] = await queue(selected)
  assert.equal(card.id, id)
  assert.equal(card.body, draft.body)
  assert.equal(card.reviewerGrant, undefined)
  assert.deepEqual(ids(await queue(owner)), [id])
  assert.deepEqual(await queue(other), [])
  await refused(await decide(other, id, approve), 404)
  await refused(await other.get('/api/reviews/' + id), 403)
  await refused(await selected.get('/api/reviewers'), 403)
  assert.equal((await call(follower, 'list', {})).reviews[0].reviewerGrant, undefined)
  assert.equal((await status(id)).sharing, 'named')
  assert.equal((await status(id)).reviewerGrant, person.reviewerGrant)

  const retarget = { ...request, reviewerGrant: otherGrant }
  assert.equal((await submit(retarget, 'named')).code, 'idempotency_conflict')
  assert.equal((await submit(retarget, 'same-revision-new-recipient')).code, 'review_conflict')
  await ok(await owner.delete('/api/reviewers/' + person.id))
  await refused(await decide(selected, id, approve), 401)
  const returning = await accept(await invite('Avery', person.email))
  const newGrant = (await getPerson(person.email)).reviewerGrant
  assert.ok(newGrant)
  assert.notEqual(newGrant, person.reviewerGrant)

  assert.equal((await submit(request, 'named')).id, id)
  assert.equal((await submit(request, 'lost-receipt')).id, id)
  assert.equal((await submit({
    ...request, revision: '2', previousId: id, body: 'Drop in on Saturday afternoon.',
  }, 'inactive-recipient-for-new-revision')).code, 'invalid_arguments')
  for (const reviewer of [returning, other]) {
    assert.deepEqual(await queue(reviewer), [])
    await refused(await decide(reviewer, id, approve), 404)
  }
  assert.equal((await status(id)).state, 'pending')
  await ok(await decide(owner, id, approve))
  const approved = await status(id)
  assert.equal(approved.state, 'approved')
  assert.equal(approved.reviewerGrant, person.reviewerGrant)
  assert.equal(approved.decision.by, undefined)

  const { review: manual } = await ok(await owner.post('/api/reviews', {
    ...draft, source: 'lapel', reviewerGrant: newGrant,
  }))
  assert.deepEqual(ids(await queue(returning)), [manual.id])
  assert.deepEqual(await queue(other), [])
  await ok(await decide(returning, manual.id, approve))
  assert.equal((await ok(await owner.get('/api/reviews/' + manual.id))).review.decision.by, person.displayName)
})
