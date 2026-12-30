import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { json } from 'node:stream/consumers'
import { test } from 'node:test'
import { chromium, expect } from '@playwright/test'
import { installation } from './installation.mjs'

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

async function readerFixture(t, displayName, company) {
  const servers = []
  // After hooks run in order. Drain browser requests before the Worker closes.
  t.after(() => Promise.all(servers.map(server => server[Symbol.asyncDispose]())))
  const { ownerGet, ownerPost, accept, settings } = await installation(t)
  if (company) await settings(company)
  const invitation = await ownerPost('/api/reviewers', { displayName, email: displayName.toLowerCase() + '@example.invalid' })
  const reader = await accept((await invitation.json()).inviteUrl)
  return {
    ownerGet, ownerPost,
    openReader: (options, launch) => openPage(t, servers, reader, options, launch),
    openOwner: (options, launch) => openPage(t, servers, { get: ownerGet, post: ownerPost }, options, launch),
  }
}

// Forward the browser's document, assets and requests to the installed Worker.
// The disposable reader's session stays with the fixture.
async function openPage(t, servers, reader, options = {}, launch = {}) {
  const server = createServer(async (request, response) => {
    const result = request.method === 'POST'
      ? await reader.post(request.url, await json(request))
      : await reader.get(request.url, request.headers.accept)
    response.writeHead(result.status, { 'content-type': result.headers.get('content-type') })
    response.end(Buffer.from(await result.arrayBuffer()))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  servers.push(server)
  const browser = await chromium.launch(launch)
  t.after(() => browser.close())
  const context = await browser.newContext(options)
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port + '/app')
  return page
}

// Hold the next read of this path, as a slow connection would.
async function holdNext(page, path) {
  const held = new Promise(resolve => {
    void page.route(path, route => resolve(() => route.continue()), { times: 1 })
  })
  await page.waitForRequest(path)
  return held
}

test('Matching messages keep distinct places through a skip, a break and a return to the writer', async t => {
  const { ownerGet, ownerPost, openReader, openOwner } = await readerFixture(t, 'Brook')
  const picnic = 'Visitors to the club picnic.'
  const friends = 'Friends finishing a volunteer shift.'
  const family = 'A family cancelling after a loss.'
  const post = { channel: 'post', context: picnic, body: 'Bring a blanket and join us at noon.' }
  const email = { channel: 'email', subject: 'A quick note', body: 'You’re finally off the hook!' }
  const ids = []
  async function add(fields) {
    const result = await ownerPost('/api/reviews', {
      source: 'lapel', sourceId: 'club-' + ids.length, revision: '1', sharing: 'reviewers', venue: 'Acorn club', ...fields,
    })
    assert.equal(result.status, 200)
    ids.push((await result.json()).review.id)
  }
  await add(post)
  await add(post)
  await add({ ...email, context: friends })
  await add({ ...email, context: family })
  await add(post)

  const page = await openReader(phone)
  const heading = page.getByRole('heading', { level: 1 })
  const tap = name => page.getByRole('button', { name, exact: true }).tap()
  const note = page.getByRole('textbox', { name: /Note for the writer/ })
  async function current(number, audience) {
    await expect(heading).toHaveAccessibleName('Check the tone Message ' + number)
    await expect(heading.getByText('Message ' + number, { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.context p')).toHaveText(audience)
    await expect(page.locator('.receipt')).toBeEmpty()
    if (number !== 1) await expect(heading).toBeFocused()
  }
  await current(1, picnic)
  await tap('Approve tone')
  await current(2, picnic)
  await tap('Skip for now')
  await current(3, friends)
  await tap('Approve tone')
  await current(4, family)
  await expect(page.locator('main')).not.toContainText(friends)
  await tap('Return…')
  const feedback = 'That joke feels out of place.'
  await note.fill(feedback)
  const refresh = page.waitForResponse('**/api/queue*')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await (await refresh).finished()
  await expect(heading).toContainText('Message 4')
  await expect(note).toBeFocused()
  await expect(note).toHaveValue(feedback)
  await tap('Return as unprofessional')
  await current(5, picnic)
  await tap('Return…')
  await expect(note).toHaveValue('')
  await tap('Cancel')
  await tap('Approve tone')
  await expect(page.locator('main h2')).toContainText(/skipped 1\b/)
  await tap('Show skipped messages')
  await current(2, picnic)

  const owner = await openOwner()
  await owner.getByText('Feedback on a returned message').click()
  const receipt = owner.locator('.returned')
  for (const detail of [family, ids[3], 'unprofessional', feedback]) await expect(receipt).toContainText(detail)
  await expect(receipt).not.toContainText(friends)
  const { reviews } = await (await ownerGet('/api/reviews')).json()
  const states = ['approved', 'pending', 'approved', 'returned', 'approved']
  assert.deepEqual(reviews.reverse().map(r => [r.id, r.state]), ids.map((id, i) => [id, states[i]]))

  await tap('Approve tone')
  await expect(page.getByText('No messages waiting.')).toBeVisible()
  await expect(heading).not.toContainText('Message')
  await expect(page.getByText('Tone approved for message 2.')).toBeVisible()

  // A new arrival gets its own place. If the owner finishes the only skip,
  // going back still needs to orient the reader on the same open message.
  const situation = 'The club runs on volunteer shifts. '.repeat(8) + family + '\n' +
    'The picnic will go ahead as planned. '.repeat(8)
  await add(post)
  await add({ ...email, context: situation })
  await tap('Check again')
  await current(6, picnic)
  await tap('Skip for now')
  await current(7, situation)
  await page.keyboard.press('End')
  const decided = await ownerPost('/api/queue/' + ids[5] + '/decision', { choice: 'approve' })
  assert.equal(decided.status, 200)
  await decided.body.cancel()
  await tap('Show skipped messages')
  await expect(page.getByText('Show skipped messages')).toHaveCount(0)
  await current(7, situation)
  await owner.reload()
  await expect(owner.locator('.context p')).toHaveText(situation)
  await tap('Return…')
  await expect(note).toHaveValue('')
  await tap('Return as offensive')
  await expect(page.getByText('Message 7 returned for rewording.')).toBeVisible()
  await expect(page.getByText('No messages waiting.')).toBeVisible()

  // The owner had this exact message open. The difference is in the middle.
  await owner.evaluate(() => window.dispatchEvent(new Event('focus')))
  const settled = owner.locator('.settled')
  await expect(settled).toContainText(ids[6])
  await expect(settled).toContainText('offensive')
  await expect(settled).not.toContainText(feedback)
  await settled.getByText('Audience and situation').click()
  await expect(settled.locator('details p')).toBeVisible()
  assert.equal(await settled.locator('details p').textContent(), situation)
  await page.getByText('Account', { exact: true }).tap()
  await tap('Sign out')
  await expect(page).toHaveURL(/\/signin$/)
})

test('writer sees late feedback for the exact post without losing the draft', async t => {
  const { openOwner } = await readerFixture(t, 'Fern')
  const writer = await openOwner({ viewport: { width: 320, height: 568 } }, { channel: 'chromium' })
  const body = writer.getByRole('textbox', { name: 'Message', exact: true })
  const feedback = writer.locator('form .feedback')
  const entry = id => writer.locator('details.entry').filter({ hasText: id })
  const link = name => writer.locator('main').getByRole('link', { name, exact: true })

  async function submit(name) {
    const saved = writer.waitForResponse('**/api/reviews')
    await writer.getByRole('button', { name }).click()
    const { review } = await (await saved).json()
    assert.equal(review.sharing, 'owner')
    return review
  }

  async function add(ending) {
    await writer.getByLabel('Channel').selectOption('post')
    await writer.getByLabel('Sender or platform').fill('Lantern club')
    await writer.getByLabel('Audience and situation').fill('First-time makers joining a workshop.')
    await body.fill('Join us at the lantern workshop. ' + ending)
    return submit('Add for review')
  }

  async function revise(review) {
    const row = entry(review.id)
    await expect(row.locator('summary')).toContainText('Waiting')
    await row.locator('summary').click()
    await expect(row.locator('.message')).toHaveText(review.body)
    await expect(row.locator('.feedback')).toHaveCount(0)
    await row.getByRole('link', { name: 'Revise message' }).click()
    await expect(body).toHaveValue(review.body)
    await expect(feedback).toHaveCount(0)
    // Turn off Playwright's focus emulation after navigating to this revision.
    const session = await writer.context().newCDPSession(writer)
    await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  }

  await link('Add message').click()
  const original = await add('Keep up or stay home!')
  await link('Add another').click()
  const other = await add('Latecomers are hopeless!')
  await link('History').click()
  await revise(original)
  const draft = 'Come make a lantern with us!'
  await body.fill(draft)
  await writer.keyboard.press('ArrowLeft')
  // About what a phone keyboard leaves. The note must not push the message out of view.
  await writer.setViewportSize({ width: 320, height: 340 })
  await body.scrollIntoViewIfNeeded()

  // The same owner returns both private posts, the newer lookalike last.
  const reader = await writer.context().newPage()
  await reader.bringToFront()
  assert.equal(await writer.evaluate(() => document.hasFocus()), false)
  await reader.goto(new URL('/app', writer.url()).href)
  const note = 'Let beginners know they can work at their own pace.'
  const unrelated = 'Drop the comment about late arrivals.'
  async function returnPost(post, reason, message) {
    await expect(reader.getByRole('article', { name: 'Message' }).locator('.message')).toHaveText(post.body)
    await reader.getByRole('button', { name: 'Return…' }).click()
    await reader.getByLabel(/Note for the writer/).fill(message)
    await reader.getByRole('button', { name: 'Return as ' + reason }).click()
  }
  await returnPost(original, 'unprofessional', note)
  await returnPost(other, 'offensive', unrelated)
  await expect(reader.getByText('No messages waiting.')).toBeVisible()

  await writer.bringToFront()
  assert.equal(await writer.evaluate(() => document.hasFocus()), true)
  await expect(feedback).toContainText('Returned as unprofessional.')
  await expect(feedback.locator('span')).toHaveText(note)
  await expect(feedback).toBeInViewport({ ratio: 1 })
  await expect(writer.locator('main')).not.toContainText(unrelated)
  await expect(body).toBeFocused()
  await expect(body).toBeInViewport({ ratio: .95 })
  await expect(body).toHaveValue(draft)
  await writer.keyboard.type(' at your own pace', { delay: 80 })
  const revised = 'Come make a lantern with us at your own pace!'
  await expect(body).toHaveValue(revised)
  const next = await submit('Submit revision')
  assert.notEqual(next.id, original.id)
  assert.equal(next.sourceId, original.sourceId)
  assert.equal(next.previousId, original.id)
  assert.equal(next.revision, '2')
  assert.equal(next.body, revised)
  t.diagnostic(`Original ${original.id}, similar post ${other.id}, revision ${next.id}`)

  await link('History').click()
  const first = entry(original.id)
  await expect(entry(other.id).locator('.feedback span')).toHaveText(unrelated)
  await expect(first.locator('summary')).toContainText('Replaced')
  await first.locator('summary').click()
  await expect(first.locator('.message')).toHaveText(original.body)
  await expect(first.locator('.feedback')).toContainText('returned it as unprofessional')
  await expect(first.locator('.feedback span')).toHaveText(note)
  await revise(next)

  // A failed check on the waiting revision must preserve the selection too.
  await body.fill('Everyone is welcome!')
  await writer.keyboard.press('Shift+ArrowLeft')
  await reader.bringToFront()
  const path = '**/api/reviews/' + next.id
  await writer.route(path, route => route.abort())
  await writer.bringToFront()
  await expect(writer.getByRole('status')).toContainText('Couldn’t check for feedback.')
  await expect(body).toBeFocused()
  await expect(body).toHaveValue('Everyone is welcome!')
  await writer.keyboard.type(' to join.')
  await expect(body).toHaveValue('Everyone is welcome to join.')
  await writer.unroute(path)
  const retry = writer.waitForResponse(path)
  await writer.getByRole('button', { name: 'Check again' }).click()
  const { review } = await (await retry).json()
  assert.equal(review.id, next.id)
  await expect(writer.getByRole('status')).toHaveCount(0)
  await expect(body).toHaveValue('Everyone is welcome to join.')

  // A slow check holds the revision. The note it brings has to be seen first.
  await reader.bringToFront()
  await reader.getByRole('button', { name: 'Check again' }).click()
  await returnPost(next, 'offensive', unrelated)
  let posts = 0
  writer.on('request', request => { if (request.method() === 'POST') posts++ })
  const held = holdNext(writer, path)
  await writer.bringToFront()
  const release = await held
  const send = writer.locator('form button.primary')
  await send.click()
  await expect(send).toBeDisabled()
  await release()
  await expect(feedback.locator('span')).toHaveText(unrelated)
  await expect(feedback).toBeInViewport({ ratio: 1 })
  await expect(send).toBeEnabled()
  assert.equal(posts, 0)
  await expect(body).toHaveValue('Everyone is welcome to join.')
  await body.press('End')
  await writer.keyboard.type(' Come as you are.', { delay: 80 })
  await send.click()
  await expect(writer.getByText('Revision submitted.')).toBeVisible()
  assert.equal(posts, 1)
})

test('Opening or returning to a History entry never shows a replaced approval as current', async t => {
  const { ownerPost, openOwner } = await readerFixture(t, 'Moss')
  async function send(path, data) {
    const result = await ownerPost(path, data)
    assert.equal(result.status, 200)
    return result.json()
  }
  let latest
  async function revise() {
    const revision = String(Number(latest?.revision ?? 0) + 1)
    latest = (await send('/api/reviews', {
      source: 'lapel', sourceId: 'open-day', previousId: latest?.id, revision,
      sharing: 'owner', channel: 'post', venue: 'Acorn club', context: 'Families new to the club.', body: 'Come along on Sunday.',
    })).review
  }
  const approve = () => send('/api/queue/' + latest.id + '/decision', { choice: 'approve' })
  await revise()
  await approve()
  const page = await openOwner(phone)
  await page.goto(new URL('/app?view=history', page.url()).href)
  const list = '**/api/reviews?*'
  const entries = page.locator('.entry')
  const states = entries.locator('.state')
  const first = entries.last()
  const refresh = page.getByRole('button', { name: 'Refresh' })
  await expect(states).toHaveText(['Approved'])
  await revise()

  // Hold the read. The listed approval is out of date and must not show meanwhile.
  const held = holdNext(page, list)
  await first.locator('summary').tap()
  const release = await held
  await expect(states).not.toHaveText(['Approved'])
  await expect(first.locator('.feedback')).toHaveCount(0)
  await release()
  await expect(states).toHaveText(['Waiting', 'Replaced'])
  await expect(first.locator('.feedback strong')).toBeVisible()

  // The same goes for an approval left open while the owner was in another tab.
  await approve()
  await refresh.tap()
  await expect(states).toHaveText(['Approved', 'Replaced'])
  await entries.first().locator('summary').tap()
  const approval = entries.first().locator('.feedback')
  await expect(approval).toBeVisible()
  await revise()
  const again = holdNext(page, list)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  const land = await again
  await expect(states.first()).not.toHaveText('Approved')
  await expect(approval).toHaveCount(0)
  await land()
  await expect(states).toHaveText(['Waiting', 'Replaced', 'Replaced'])

  // A dropped read clears the page. The next good one shows the replacement.
  await approve()
  await refresh.tap()
  await expect(states).toHaveText(['Approved', 'Replaced', 'Replaced'])
  await revise()
  await page.route(list, route => route.abort(), { times: 1 })
  await entries.first().locator('summary').tap()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(states).toHaveCount(0)
  await refresh.tap()
  await expect(states).toHaveText(['Waiting', 'Replaced', 'Replaced', 'Replaced'])

  // In a filtered list the replaced row goes, with a note where it was.
  await approve()
  await page.getByLabel('Review status').selectOption('approved')
  await expect(states).toHaveText(['Approved'])
  await revise()
  await first.locator('summary').tap()
  await expect(entries).toHaveCount(0)
  await expect(page.locator('main section').getByRole('status')).toBeVisible()
})

test('A phone reader can resume mid-note or leave focus on Cancel across a tab switch', async t => {
  const company = 'Juniper Tutoring Workshop'
  const { ownerPost, openReader } = await readerFixture(t, 'Ash', company)
  const result = await ownerPost('/api/reviews', {
    source: 'lapel', sourceId: 'class', revision: '1', sharing: 'reviewers', channel: 'post',
    venue: 'Acorn club', context: 'New members nervous about their first class.', body: 'Try to keep up!',
  })
  assert.equal(result.status, 200)
  const { review } = await result.json()

  // The headless shell keeps every page focused. Use Chromium's real tabs and
  // turn off Playwright's always-focused emulation for the reader.
  const page = await openReader(phone, { channel: 'chromium' })
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  async function switchTabs(onRequest) {
    const other = await page.context().newPage()
    await other.bringToFront()
    assert.equal(await page.evaluate(() => document.hasFocus()), false)
    const refresh = page.waitForResponse('**/api/queue')
    const input = onRequest && page.waitForRequest('**/api/queue').then(onRequest)
    await page.bringToFront()
    const [response] = await Promise.all([refresh, input])
    assert.equal(response.status(), 200)
    assert.equal((await response.json()).cards[0].id, review.id)
    assert.equal(await page.evaluate(() => document.hasFocus()), true)
    await expect(page).toHaveTitle(company + ' · Lapel')
    await expect(page.locator('.actions').getByText(company, { exact: true })).toBeInViewport({ ratio: 1 })
    await other.close()
  }

  const note = page.getByRole('textbox', { name: /Note for the writer/ })
  const cancel = page.getByRole('button', { name: 'Cancel' })
  const returnButton = page.getByRole('button', { name: 'Return…' })
  await returnButton.tap()
  // Move straight through Cancel to the note, without waiting for a paint.
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.type('Too harsh.')
  await expect(note).toBeFocused()
  await expect(note).toHaveValue('Too harsh.')
  await page.keyboard.press('ArrowLeft')
  await switchTabs()
  await expect(note).toBeFocused()
  await expect(note).toHaveValue('Too harsh.')
  await page.keyboard.type(' for beginners')
  await expect(note).toHaveValue('Too harsh for beginners.')

  // Move as the queue check starts, then take another break already on Cancel.
  await switchTabs(() => page.keyboard.press('Shift+Tab'))
  await expect(cancel).toBeFocused()
  await expect(note).toHaveValue('Too harsh for beginners.')
  await switchTabs()
  await expect(cancel).toBeFocused()
  await expect(note).toHaveValue('Too harsh for beginners.')
  await page.keyboard.press('Enter')
  await expect(returnButton).toBeFocused()
})

test('The same joke at two workshops keeps the business in view through a return and rewrite', async t => {
  const comedy = 'Juniper Comedy Workshop'
  const joke = 'Try to keep up!'
  const body = 'Bring a notebook. '.repeat(65) + joke
  for (const company of [comedy, 'Juniper Tutoring Workshop']) {
    const { openReader, openOwner, ownerPost } = await readerFixture(t, 'Willow', company)
    const result = await ownerPost('/api/reviews', {
      source: 'lapel', sourceId: 'welcome', revision: '1', sharing: 'reviewers', channel: 'post',
      venue: 'Workshop team', context: 'Adults joining their first evening class.', body,
    })
    assert.equal(result.status, 200)
    await result.body.cancel()
    const page = await openReader(phone)
    const tap = name => page.getByRole('button', { name, exact: true }).tap()
    const actions = page.getByRole('group', { name: 'Reviewing for ' + company })
    const business = actions.getByText(company, { exact: true })
    async function atDecision(words) {
      await expect(page.locator('.message')).toHaveText(words)
      await page.keyboard.press('End')
      await expect(actions.getByRole('button', { name: 'Approve tone' })).toBeInViewport({ ratio: 1 })
      await expect(business).toBeInViewport({ ratio: 1 })
      await expect(page).toHaveTitle(company + ' · Lapel')
    }
    await expect(page.locator('header')).toContainText(company)
    await atDecision(body)
    await page.reload()
    await atDecision(body)
    if (company !== comedy) {
      await tap('Return…')
      await expect(business).toBeInViewport({ ratio: 1 })
      const note = 'The joke could embarrass a new student.'
      await page.getByRole('textbox', { name: /Note for the writer/ }).fill(note)
      await tap('Return as unprofessional')
      await expect(page.getByText('No messages waiting.')).toBeVisible()
      const owner = await openOwner(phone)
      await owner.getByRole('link', { name: 'Revise message' }).tap()
      await expect(owner.locator('form .feedback')).toContainText(note)
      const rewrite = body.replace(joke, 'We’ll take it step by step.')
      await owner.getByLabel('Message', { exact: true }).fill(rewrite)
      await expect(owner.locator('form').getByText(company, { exact: true })).toBeInViewport({ ratio: 1 })
      await owner.getByLabel('Who can review this version?').selectOption('reviewers')
      await owner.getByRole('button', { name: 'Submit revision' }).tap()
      await expect(owner.getByText('Revision submitted.')).toBeVisible()
      await tap('Check again')
      await atDecision(rewrite)
      await expect(page.locator('main')).not.toContainText(note)
    }
    await tap('Approve tone')
    await expect(page.getByText(/Tone approved for message/)).toBeVisible()
  }
})

test('A reader keeps the current audience in view when deciding and writing after a break', async t => {
  const { ownerPost, openReader } = await readerFixture(t, 'Robin')
  const friend = 'A close friend who loves teasing.'
  const customer = 'A new customer grieving a recent loss.'
  const long = 'The class starts at ten. '.repeat(51) + '\nYou finally found a way out of doing dishes!'
  const full = 'Weekend visitors.\n' + 'The studio is moving. '.repeat(85) + 'Their first visit is today.'
  async function add(sourceId, context, body = long) {
    const result = await ownerPost('/api/reviews', {
      source: 'lapel', sourceId, revision: '1', sharing: 'reviewers', channel: 'email',
      venue: 'Brook Studio', subject: 'Saturday', context, body,
    })
    assert.equal(result.status, 200)
    await result.body.cancel()
  }
  await add('short', 'Class members', 'See you at ten.')
  await add('first', friend)
  await add('second', customer)
  await add('last', full)

  const page = await openReader()
  const card = page.getByRole('article', { name: 'Message' })
  const actions = card.locator('.actions')
  const button = name => page.getByRole('button', { name, exact: true })
  const note = page.getByRole('textbox', { name: /Note for the writer/ })
  await expect(card.getByText('Class members')).toBeInViewport()
  await expect(actions).not.toContainText('Class members')
  await button('Return…').click()
  await expect(note).toBeVisible()
  await expect(actions).not.toContainText('Class members')
  await button('Cancel').click()

  for (const { audience, other, width, height } of [
    { audience: friend, other: customer, width: 390, height: 844 },
    { audience: customer, other: friend, width: 1366, height: 768 },
  ]) {
    await page.setViewportSize({ width, height })
    await button('Skip for now').click()
    await expect(card.locator('.context p')).toHaveText(audience)
    assert.equal(await card.locator('.message').textContent(), long)
    await expect(card).not.toContainText(other)
    await page.keyboard.press('End')
    const reminder = actions.getByText(audience, { exact: true })
    await expect(reminder).toBeInViewport({ ratio: 1 })
    await expect(actions.getByRole('button')).toHaveText(['Approve tone', 'Return…'])
    await expect(button('Return…')).toBeInViewport({ ratio: 1 })
    await expect(button('Approve tone')).toBeEnabled()
    await button('Return…').press('Enter')
    await expect(actions.getByRole('heading')).toBeFocused()
    await expect(actions.getByRole('button')).toHaveText(['Cancel', 'Return as unprofessional', 'Return as offensive'])
    await expect(note).toHaveValue('')
    await note.fill('Consider the last line.')
    const refresh = page.waitForResponse('**/api/queue*')
    // Headless Chromium keeps its pages focused. Exercise the real queue read on refocus.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await (await refresh).finished()
    await expect(note).toBeFocused()
    await expect(note).toHaveValue('Consider the last line.')
    await expect(note).toBeInViewport()
    await expect(reminder).toBeInViewport({ ratio: 1 })
    await expect(card).not.toContainText(other)
    await button('Cancel').click()
    await expect(button('Return…')).toBeFocused()
  }

  await button('Skip for now').click()
  await page.keyboard.press('End')
  const disclosure = actions.locator('summary')
  await expect(disclosure).toBeInViewport()
  await expect(actions.locator('details p')).toBeHidden()
  await disclosure.press('Space')
  await expect(actions.locator('details p')).toBeVisible()
  assert.equal(await actions.locator('details p').textContent(), full)
  await disclosure.press('Enter')
  await expect(disclosure).toBeFocused()
  await expect(actions.locator('details p')).toBeHidden()
  await page.reload()
  await expect(card.getByText('Class members')).toBeInViewport()
  await expect(actions).not.toContainText(full)

  // At this height the note moves the original audience offscreen.
  await page.setViewportSize({ width: 390, height: 350 })
  await button('Return…').click()
  await expect(actions.getByText('Class members')).toBeInViewport()
  await expect(button('Return as offensive')).toBeInViewport({ ratio: 1 })
})
