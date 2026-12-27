import { useState, type FormEvent } from 'react'
import type { Channel, DraftInput, Review } from '../queue/types'
import { failure, RequestError, useRead, type Api } from './api'
import type { Person } from '../people'
import { channelNames } from './Message'

export function Add({ api, previous }: { api: Api, previous?: string | null }) {
  return previous ? <Revision api={api} id={previous}/> : <DraftForm api={api}/>
}

export function mayRevise(review: Review) {
  return review.source === 'lapel' && !['superseded', 'withdrawn'].includes(review.state)
}

function Revision({ api, id }: { api: Api, id: string }) {
  const { value, error, refresh } = useRead<{ review: Review }>(api, '/api/reviews/' + encodeURIComponent(id))
  if (error) return <div className="stack"><p role="alert">{error}</p><button onClick={refresh}>Try again</button></div>
  if (!value) return <p role="status">Opening message…</p>
  if (!mayRevise(value.review)) return <div className="stack">
    <h1>Revision unavailable</h1>
    <p>{value.review.source === 'lapel' ? 'This version is closed.' : 'Revise this message in the app that submitted it.'}</p>
    <a href="/app?view=history">Back to history</a>
  </div>
  return <DraftForm api={api} previous={value.review}/>
}

function DraftForm({ api, previous }: { api: Api, previous?: Review }) {
  const [sourceId] = useState(() => previous?.sourceId ?? crypto.randomUUID())
  const [channel, setChannel] = useState<Channel>(previous?.channel ?? 'email')
  const [share, setShare] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Review>()
  const reviewers = useRead<{ people: Person[] }>(api, share ? '/api/reviewers' : null)
  const active = reviewers.value?.people.filter(person => person.status === 'active').length
  const ready = !busy && (!share || !!active)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready) return
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '')
    const expiresAt = field('expiry') ? new Date(field('expiry')).getTime() : undefined
    if (expiresAt !== undefined && !(expiresAt > Date.now())) return setError('Choose a future expiry date and time.')
    const draft: DraftInput = {
      source: 'lapel', sourceId, previousId: previous?.id,
      revision: previous ? String(Number(previous.revision) + 1) : '1',
      channel, venue: field('venue'), context: field('context'),
      subject: field('subject') || undefined, body: field('body'),
      sharing: share ? 'reviewers' : 'owner', expiresAt,
    }
    setBusy(true)
    setError('')
    try {
      const { review } = await api<{ review: Review }>('/api/reviews', 'POST', draft)
      setSaved(review)
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err instanceof RequestError && err.status === 409
        ? 'This version is already on file. Check the latest message in history before revising it.'
        : failure(err))
      if (share) reviewers.refresh()
      setBusy(false)
    }
  }

  if (saved) return <section className="stack">
    <h1 role="status">{previous ? 'Revision submitted.' : 'Message submitted.'}</h1>
    <p>{saved.sharing === 'reviewers'
      ? <>Shared for review. {active} active {active === 1 ? 'reviewer' : 'reviewers'} at last check.</>
      : 'Only you can review this message.'}</p>
    <div className="buttons">
      <a className="primary" href="/app?view=history">History</a>
      <a href="/app?view=add">Add another</a>
    </div>
  </section>

  return <>
    <h1>{previous ? 'Revise message' : 'Add message'}</h1>
    <p className="hint">{previous ? 'This replaces the earlier version and needs a fresh review.'
      : 'Include the exact words. Leave out private threads and contact details.'}</p>
    <form className="paper inset stack" onSubmit={submit} autoComplete="off">
      {previous?.decision?.reason && <p className="feedback">
        Returned as {previous.decision.reason}.{previous.decision.note && <span dir="auto">{previous.decision.note}</span>}
      </p>}
      <div className="pair">
        <div><label htmlFor="channel">Channel</label>
          <select id="channel" value={channel} onChange={event => setChannel(event.target.value as Channel)}>
            {Object.entries(channelNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </div>
        <label>Sender or platform<input name="venue" required maxLength={200} defaultValue={previous?.venue}/></label>
      </div>
      <div><label htmlFor="context">Audience and situation</label><textarea id="context" name="context" rows={2} required maxLength={2000} defaultValue={previous?.context}/></div>
      {channel === 'email' && <label>Subject<input name="subject" required maxLength={1000} defaultValue={previous?.subject}/></label>}
      <div><label htmlFor="body">Message</label><textarea id="body" name="body" rows={5} required maxLength={50000} defaultValue={previous?.body}/></div>
      <label>Expires <span>(leave blank for 72 hours)</span><input type="datetime-local" name="expiry"/></label>
      <div>
        <label className="check"><input type="checkbox" disabled={busy} checked={share} onChange={event => {
          setShare(event.target.checked)
          setError('')
        }}/>Share with active reviewers</label>
        {share
          ? <SharingGuidance count={active} error={reviewers.error} check={() => { setError(''); reviewers.refresh() }}/>
          : <p className="meta">Only you can review this message.</p>}
      </div>
      {error && <p role="alert">{error} <a href="/app?view=history">History</a></p>}
      <button className="primary" disabled={!ready}>{previous ? 'Submit revision' : 'Add for review'}</button>
    </form>
  </>
}

function SharingGuidance({ count, error, check }: { count?: number, error: string, check: () => void }) {
  if (error) return <>
    <p role="alert">{error}</p>
    <button type="button" onClick={check}>Check again</button>
  </>
  if (count === undefined) return <p role="status">Checking reviewers…</p>
  if (count === 0) return <div className="feedback">
    <p role="status"><strong>No active reviewers.</strong> Wait until someone accepts before sharing. People who join later can’t see this version.</p>
    <div className="buttons">
      <a href="/app?view=reviewers" target="_blank" rel="noopener">Invite reviewer ↗</a>
      <button type="button" className="text" onClick={check}>Check again</button>
    </div>
    <p className="meta">Uncheck sharing to review it yourself.</p>
  </div>
  return <p className="meta" role="status">
    <strong>{count} active {count === 1 ? 'reviewer' : 'reviewers'}.</strong> Share only if everyone is an adult, has agreed to terms and may read this message.
  </p>
}
