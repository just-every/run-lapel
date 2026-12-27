import { useState } from 'react'
import type { Review } from '../queue/types'
import type { Person } from '../people'
import { dateTime, failure, useRead, type Api } from './api'
import { mayRevise } from './Add'
import { SharedWith, useReviewers } from './Sharing'
import { channelNames, Message } from './Message'

const labels: Record<Review['state'], string> = {
  pending: 'Waiting', approved: 'Approved', returned: 'Returned',
  superseded: 'Replaced', withdrawn: 'Withdrawn', expired: 'Expired',
}

function Revise({ review }: { review: Review }) {
  if (!mayRevise(review)) return null
  return <a className="primary" href={'/app?view=add&previous=' + encodeURIComponent(review.id)}>Revise message</a>
}

function Origin({ review }: { review: Review }) {
  if (review.source === 'lapel') return null
  return <span className="meta origin">
    Source <bdi>{review.source}</bdi> · Item ID <bdi>{review.sourceId}</bdi> · Revision <bdi>{review.revision}</bdi>
  </span>
}

export function ReturnedWork({ review, error, compact }: { review?: Review, error: string, compact: boolean }) {
  const all = <a href="/app?view=history&state=returned">View returned messages</a>
  if (error) return <p className="aside">Couldn’t check for returns. {all}</p>
  if (!review) return null
  // A visual ellipsis alone would leave the entire post in the live region.
  const preview = Array.from(review.subject || review.body)
  const feedback = <>
    <div>
      {!compact && <h2>Returned for revision</h2>}
      <p className="preview" dir="auto">{preview.slice(0, 120).join('')}{preview.length > 120 && '…'}</p>
      <p className="meta"><bdi>{review.venue}</bdi> · {review.decision?.reason} wording</p>
      <Origin review={review}/>
    </div>
    {review.decision?.note && <p className="feedback" dir="auto">{review.decision.note}</p>}
    {review.source !== 'lapel' && <p>Revise this message and request a fresh review in the source app.</p>}
    <div className="buttons"><Revise review={review}/>{all}</div>
  </>
  return compact ? <details key={review.id} className="returned">
    <summary className="row">Feedback on a returned message</summary>
    <div className="inset stack">{feedback}</div>
  </details> : <section className="returned paper inset stack">{feedback}</section>
}

export function History({ api, returned }: { api: Api, returned: boolean }) {
  const [filter, setFilter] = useState(returned ? 'returned' : '')
  const [cursors, setCursors] = useState<string[]>([])
  const options = new URLSearchParams({ limit: '20' })
  if (filter) options.set('state', filter)
  if (cursors.length) options.set('before', cursors[cursors.length - 1])
  function change(next: string, pages: string[]) {
    setFilter(next)
    setCursors(pages)
    window.scrollTo(0, 0)
  }
  return <>
    <h1>History</h1>
    <div className="row toolbar">
      <select aria-label="Review status" value={filter} onChange={e => change(e.target.value, [])}>
        <option value="">All messages</option>
        {Object.entries(labels).map(([state, label]) => <option key={state} value={state}>{label}</option>)}
      </select>
      <a href="/app?view=add">Add message</a>
    </div>
    <Page key={options.toString()} api={api} path={'/api/reviews?' + options}
      newer={cursors.length ? () => change(filter, cursors.slice(0, -1)) : undefined}
      older={id => change(filter, [...cursors, id])}/>
  </>
}

function Page({ api, path, newer, older }: { api: Api, path: string, newer?: () => void, older: (id: string) => void }) {
  const { value, error, refresh } = useRead<{ reviews: Review[] }>(api, path)
  const reviews = value?.reviews
  const { active, refresh: refreshPeople } = useReviewers(api, !!reviews?.some(review => review.sharing === 'named'))
  return <section className="paper inset stack">
    {error ? <p role="alert">{error}</p> : !reviews ? <p role="status">Opening history…</p> :
      !reviews.length ? <p>No messages here.</p> :
      reviews.map(review => <details key={review.id} className="entry">
        <summary>
          <span className="row"><strong>{review.venue}</strong><span className="state">{labels[review.state]}</span></span>
          <span className="meta">{channelNames[review.channel]} · {dateTime(review.createdAt)}</span>
          <Origin review={review}/>
          <span className="preview">{review.subject || review.body}</span>
        </summary>
        <RecordView api={api} review={review} refresh={refresh} active={active}/>
      </details>)}
    <div className="buttons">
      {newer && <button onClick={newer}>Newer</button>}
      {reviews?.length === 20 && <button onClick={() => older(reviews[reviews.length - 1].id)}>Older</button>}
      <button className="text" onClick={() => { refresh(); refreshPeople() }}>Refresh</button>
    </div>
  </section>
}

function RecordView({ api, review, refresh, active }: {
  api: Api, review: Review, refresh: () => void, active?: Person[]
}) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { decision, outcome } = review
  async function withdraw() {
    setBusy(true)
    try {
      await api('/api/reviews/' + encodeURIComponent(review.id) + '/withdraw', 'POST')
      setConfirm(false)
      setError('')
      refresh()
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }
  return <div className="stack record">
    <Message card={review}/>
    <p className="meta">
      <SharedWith review={review} active={active}/>
      <br/>Review ID · <bdi>{review.id}</bdi>
      <br/>{review.state === 'expired' ? 'Expired' : 'Expiry'} {dateTime(review.expiresAt)}
    </p>
    {decision && <p className="feedback">
      {decision.by} {decision.choice === 'return' ? 'returned it as ' + decision.reason : 'approved the tone'} · {dateTime(decision.at)}
      {decision.note && <span dir="auto">{decision.note}</span>}
    </p>}
    {outcome && <p>Reported outcome · {outcome.result} · {dateTime(outcome.at)}</p>}
    {review.source !== 'lapel' && <p>Make any changes in {review.source} and request a fresh review there.</p>}
    {error && <p role="alert">{error}</p>}
    {confirm && <p>Withdraw this version? Any approval will stop applying.</p>}
    <div className="buttons">
      {!confirm && <Revise review={review}/>}
      {confirm && <button disabled={busy} onClick={() => setConfirm(false)}>Keep message</button>}
      {['pending', 'approved', 'returned'].includes(review.state) &&
        <button className={confirm ? undefined : 'text'} disabled={busy} onClick={confirm ? withdraw : () => setConfirm(true)}>{confirm ? 'Withdraw now' : 'Withdraw'}</button>}
    </div>
  </div>
}
