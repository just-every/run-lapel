import { Hono, type HonoRequest } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { operatorAuth, type Bindings } from '../auth.server'
import branding from '../branding.json'
import { business } from './door/business'
import { current, invite, leave, PeopleError, remove, roster } from './people'
import {
  decide, list, pending, QueueError, status, submit, withdraw,
  type Actor, type DraftInput, type Review, type Verdict,
} from './queue'

type Worker = { Bindings: Bindings }
type SignedIn = Worker & { Variables: { actor: Actor } }

async function body<T>(req: HonoRequest): Promise<T> {
  if (req.header('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new QueueError(400, 'Send this request as JSON.')
  }
  try {
    return await req.json<T>()
  } catch {
    throw new QueueError(400, 'The request could not be read.')
  }
}

// The installation is the company boundary. Its agent has a separate /mcp
// interface and can never make a human decision here.
export function addReviewRoutes(api: Hono<Worker>) {
  const routes = new Hono<SignedIn>()
  routes.use('*', async (c, next) => {
    if (!/^\/api\/(?:queue|reviews|reviewers)(?:\/|$)/.test(c.req.path)) return c.notFound()
    c.header('Cache-Control', 'private, no-store')
    c.header('Referrer-Policy', 'no-referrer')
    c.header('X-Content-Type-Options', 'nosniff')
    if (!['GET', 'HEAD'].includes(c.req.method) && c.req.header('origin') !== c.env.AUTH_ORIGIN) {
      return c.json({ error: 'Open this queue in its own window and try again.' }, 403)
    }
    const actor = await current(c.req.raw, c.env)
    if (!actor) {
      if (await operatorAuth(c.env).getSession(c.req.raw)) {
        return c.json({ error: 'You do not have access to this queue.' }, 403)
      }
      return c.json({ error: 'Sign in to open the queue.' }, 401)
    }
    c.set('actor', actor)
    await next()
  })
  routes.use('*', bodyLimit({
    maxSize: 384 * 1024,
    onError: c => c.json({ error: 'The request is too long. Share only the final text and its context.' }, 413),
  }))

  routes.get('/queue', async c => {
    const { name, kind } = c.var.actor
    const [brand, cards] = await Promise.all([
      business(c.env).publicBrand(), pending(c.env.DB, c.var.actor, c.req.query('after')),
    ])
    return c.json({ me: { name, kind }, company: brand.displayName ?? branding.name, cards })
  })
  routes.post('/queue/:id/decision', async c => {
    await decide(c.env.DB, c.var.actor, c.req.param('id'), await body<Verdict>(c.req))
    return c.json({ ok: true })
  })
  routes.delete('/reviewers/me', async c => {
    await leave(c.req.raw, c.env)
    return c.json({ ok: true })
  })

  const owner = new Hono<SignedIn>()
  owner.use('*', async (c, next) => {
    if (c.var.actor.kind !== 'owner') return c.json({ error: 'Only the owner can do that.' }, 403)
    await next()
  })
  owner.get('/reviewers', async c => c.json({ people: await roster(c.req.raw, c.env) }))
  owner.post('/reviewers', async c => {
    const fields = await body<{ email: string, displayName: string }>(c.req)
    return c.json(await invite(c.req.raw, c.env, fields))
  })
  owner.delete('/reviewers/:id', async c => {
    await remove(c.req.raw, c.env, c.req.param('id'))
    return c.json({ ok: true })
  })
  owner.get('/reviews', async c => {
    const { state, limit, before } = c.req.query()
    const reviews = await list(c.env.DB, c.var.actor, {
      state: state as Review['state'] | undefined, before,
      limit: limit === undefined ? undefined : Number(limit),
    })
    return c.json({ reviews })
  })
  owner.get('/reviews/:id', async c =>
    c.json({ review: await status(c.env.DB, c.var.actor, c.req.param('id')) }))
  owner.post('/reviews', async c => {
    const input = await body<DraftInput>(c.req)
    if (input?.source !== 'lapel') throw new QueueError(422, 'Edit a connected draft in the app where it was written.')
    return c.json({ review: await submit(c.env.DB, c.var.actor, input) })
  })
  owner.post('/reviews/:id/withdraw', async c =>
    c.json({ review: await withdraw(c.env.DB, c.var.actor, c.req.param('id')) }))

  routes.route('/', owner)
  api.onError((error, c) => {
    c.header('Cache-Control', 'private, no-store')
    if (error instanceof QueueError || error instanceof PeopleError) {
      return c.json({ error: error.message }, error.status)
    }
    return c.json({ error: 'The queue could not confirm the result. Refresh before trying again.' }, 503)
  })
  api.route('/api', routes)
}
