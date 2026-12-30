import { useContext, useEffect, useState, type FormEvent } from 'react'
import type { Channel, DraftInput, Review } from '../queue/types'
import { failure, RequestError, useRead, type Api } from './api'
import { LateFeedback, reviewPath, useLateFeedback } from './LateFeedback'
import { SharingPicker, SharedWith, useReviewers, type Choice } from './Sharing'
import { channelNames, Company } from './Message'
import { useUnsavedChanges } from './useUnsavedChanges'

export function Add({ api, previous }: { api: Api, previous?: string | null }) {
  return previous ? <Revision api={api} id={previous}/> : <DraftForm api={api}/>
}

export function mayRevise(review: Review) {
  return review.source === 'lapel' && !['superseded', 'withdrawn'].includes(review.state)
}

function Revision({ api, id }: { api: Api, id: string }) {
  const { value, error, refresh } = useRead<{ review: Review }>(api, reviewPath(id))
  if (error) return <div className="stack"><p role="alert">{error}</p><button onClick={refresh}>Try again</button></div>
  if (!value) return <p role="status">Opening message…</p>
  if (!mayRevise(value.review)) return <div className="stack">
    <h1>Revision unavailable</h1>
    <p>{value.review.source === 'lapel' ? 'This version is closed.' : 'Revise this message in the app that submitted it.'}</p>
    <a href="/app?view=history">Back to history</a>
  </div>
  return <DraftForm api={api} previous={value.review}/>
}

function Returned({ decision }: { decision: Review['decision'] }) {
  return decision?.reason && <p className="feedback" role="status">
    Returned as {decision.reason}.{decision.note && <span dir="auto">{decision.note}</span>}
  </p>
}

function DraftForm({ api, previous }: { api: Api, previous?: Review }) {
  const company = useContext(Company)
  const [sourceId] = useState(() => previous?.sourceId ?? crypto.randomUUID())
  const initialChannel = previous?.channel ?? 'email'
  const [channel, setChannel] = useState<Channel>(initialChannel)
  const [choice, setChoice] = useState<Choice>({ sharing: 'owner' })
  const [edited, setEdited] = useState(false)
  const [sending, setSending] = useState(false)
  const [held, setHeld] = useState<DraftInput>()
  const busy = sending || !!held
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Review>()
  const dirty = edited || channel !== initialChannel || choice.sharing !== 'owner'
  useUnsavedChanges(!saved && dirty, 'Discard your unsaved changes to this message and leave this page?')
  const late = useLateFeedback(api, previous)
  const reviewers = useReviewers(api, choice.sharing !== 'owner')
  const selected = reviewers.active?.some(person => person.reviewerGrant === choice.reviewerGrant)
  const ready = !busy && (choice.sharing === 'owner' ||
    (choice.sharing === 'named' ? selected : !!reviewers.active?.length))
  const problem = choice.reviewerGrant && selected === false
    ? 'That reviewer’s access changed. Choose again before submitting.'
    : error

  function checkEdits(event: FormEvent<HTMLFormElement>) {
    const fields = event.currentTarget.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type="radio"]), textarea')
    setEdited(Array.from(fields).some(field => field.value !== field.defaultValue || field.validity.badInput))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready) return
    if (late.unread && !late.checking) return late.stop()
    const data = new FormData(event.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '')
    const expiresAt = field('expiry') ? new Date(field('expiry')).getTime() : undefined
    if (expiresAt !== undefined && !(expiresAt > Date.now())) return setError('Choose a future expiry date and time.')
    const draft: DraftInput = {
      source: 'lapel', sourceId, previousId: previous?.id,
      revision: previous ? String(Number(previous.revision) + 1) : '1',
      channel, venue: field('venue'), context: field('context'),
      subject: field('subject') || undefined, body: field('body'),
      ...choice, expiresAt,
    }
    setError('')
    if (late.checking) setHeld(draft)
    else void send(draft)
  }

  // A revision submitted during a check goes once the check finds nothing to read.
  useEffect(() => {
    if (!held || late.checking) return
    setHeld(undefined)
    if (late.note || late.failed) late.stop()
    else void send(held)
  }, [held, late.checking])

  async function send(draft: DraftInput) {
    setSending(true)
    try {
      const { review } = await api<{ review: Review }>('/api/reviews', 'POST', draft)
      setSaved(review)
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err instanceof RequestError && err.status === 409
        ? 'This version is already on file. Check the latest message in history before revising it.'
        : failure(err))
      if (choice.sharing !== 'owner') reviewers.refresh()
      setSending(false)
    }
  }

  if (saved) return <section className="stack">
    <h1 role="status">{previous ? 'Revision submitted.' : 'Message submitted.'}</h1>
    <p><SharedWith review={saved} active={reviewers.active}/></p>
    <div className="buttons">
      <a className="primary" href="/app?view=history">History</a>
      <a href="/app?view=add">Add another</a>
    </div>
  </section>

  return <>
    <h1>{previous ? 'Revise message' : 'Add message'}</h1>
    <p className="hint">{previous ? 'This replaces the earlier version and needs a fresh review.'
      : 'Include the exact words. Leave out private threads and contact details.'}</p>
    <form className="paper inset stack" onChange={checkEdits} onSubmit={submit} autoComplete="off">
      <Returned decision={previous?.decision}/>
      <div className="pair">
        <div><label htmlFor="channel">Channel</label>
          <select id="channel" value={channel} disabled={busy} onChange={event => setChannel(event.target.value as Channel)}>
            {Object.entries(channelNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </div>
        <label>Sender or platform<input name="venue" disabled={busy} required maxLength={200} defaultValue={previous?.venue}/></label>
      </div>
      <div><label htmlFor="context">Audience and situation</label><textarea id="context" name="context" disabled={busy} rows={2} required maxLength={2000} defaultValue={previous?.context}/></div>
      <div hidden={channel !== 'email'}>
        <label>Subject<input name="subject" disabled={busy || channel !== 'email'} required maxLength={1000} defaultValue={previous?.subject}/></label>
      </div>
      <div>
        {/* The writer is usually down here by the time a return arrives. */}
        <LateFeedback {...late}/>
        <div className="row message-label">
          <label htmlFor="body">Message</label>
          {company && <bdi>{company}</bdi>}
        </div>
        <textarea id="body" name="body" disabled={busy} rows={5} required maxLength={50000} defaultValue={previous?.body}/>
      </div>
      <label>Expires <span>(leave blank for 72 hours)</span><input type="datetime-local" name="expiry" disabled={busy}/></label>
      <SharingPicker choice={choice} busy={busy}
        reviewers={{ ...reviewers, refresh: () => { setError(''); reviewers.refresh() } }}
        change={next => { setError(''); setChoice(next) }}/>
      {problem && <p role="alert">{problem} <a href="/app?view=history">History</a></p>}
      <button className="primary" disabled={!ready}><span aria-live="polite">
        {held || late.checking === 'slow' ? 'Checking for feedback…' : late.offscreen ? 'See feedback first' : previous ? 'Submit revision' : 'Add for review'}
      </span></button>
    </form>
  </>
}
