import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { json } from 'node:stream/consumers'
import { test } from 'node:test'
import { chromium, expect } from '@playwright/test'
import { installation } from './installation.mjs'

// Forward the browser's document, assets and requests to the installed Worker.
// The disposable reader's session stays with the fixture.
async function openReader(t, reader) {
  const server = createServer(async (request, response) => {
    const result = request.method === 'POST'
      ? await reader.post(request.url, await json(request))
      : await reader.get(request.url, request.headers.accept)
    response.writeHead(result.status, { 'content-type': result.headers.get('content-type') })
    response.end(Buffer.from(await result.arrayBuffer()))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port + '/app')
  return page
}

test('A reader keeps the current audience in view when deciding and writing after a break', async t => {
  const { ownerPost, accept } = await installation(t)
  const invitation = await ownerPost('/api/reviewers', { displayName: 'Robin', email: 'robin@example.invalid' })
  const reader = await accept((await invitation.json()).inviteUrl)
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

  const page = await openReader(t, reader)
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
