import { useRef, useState } from 'react'
import type { Review } from '../queue/types'
import type { Person } from '../people'
import { dateTime, failure, useOnRefocus, useRead, type Api, type Checking } from './api'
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

function ReviewId({ review }: { review: Review }) {
  return <>Review ID · <bdi>{review.id}</bdi></>
}

function excerpt(text: string, bothEnds = false) {
  // Keep previews short in the live region, but distinguish revisions with the same opening.
  const preview = bothEnds ? text.trim().replace(/\s+/g, ' ') : text
  const characters = Array.from(preview)
  if (characters.length <= 120) return preview
  if (!bothEnds) return characters.slice(0, 120).join('') + '…'
  const start = characters.slice(0, 60).join('').replace(/\s+\S*$/, '')
  const end = characters.slice(-60).join('').replace(/^\S*\s+/, '')
  return start + ' … ' + end
}

// While a newer read is pending, the listed copy may already be out of date.
type Listed = { review: Review, checking: Checking }

function State({ review, checking }: Listed) {
  return <span className="state">{checking ? checking === 'slow' && 'Checking…' : labels[review.state]}</span>
}

function Summary({ review, checking }: Listed) {
  return <summary>
    <span className="row"><strong>{review.venue}</strong><State review={review} checking={checking}/></span>
    <span className="meta">
      {channelNames[review.channel]} · {dateTime(review.createdAt)}
      {review.decision && <> · Reviewed by <bdi>{review.decision.by}</bdi></>}
    </span>
    <Origin review={review}/>
    <span className="meta preview wrap" dir="auto">{excerpt(review.context, true)}</span>
    {review.subject && <span className="preview" dir="auto">{excerpt(review.subject)}</span>}
    <span className="preview wrap" dir="auto">{excerpt(review.body, true)}</span>
  </summary>
}

function Decision({ review: { decision, state }, checking }: Listed) {
  const height = useRef(0)
  if (!decision) return null
  // An approval may no longer stand, so don't show it until the read lands. A return
  // note stays for the writer to work from. Hold the space so nothing below moves.
  if (checking && state === 'approved') return <p className="recheck" role="status" style={{ minHeight: height.current }}>
    {checking === 'slow' && 'Checking this version…'}
  </p>
  return <p className="feedback" ref={box => { if (box) height.current = box.getBoundingClientRect().height }}>
    {state !== 'approved' && state !== 'returned' && <strong>Past decision · </strong>}
    <bdi>{decision.by}</bdi> {decision.choice === 'return' ? 'returned it as ' + decision.reason : 'approved the tone'} · {dateTime(decision.at)}
    {decision.note && <span dir="auto">{decision.note}</span>}
  </p>
}

export const recentReturns = '/api/reviews?state=returned&limit=3'
const allReturns = <a href="/app?view=history&state=returned">View all returned messages</a>

function FeedbackAudience({ context }: { context: string }) {
  const preview = excerpt(context, true)
  return <div className="audience">
    {preview === context ? <span className="meta">Audience and situation</span> : <details>
      <summary className="row">Audience and situation</summary>
      <p dir="auto">{context}</p>
    </details>}
    <p dir="auto">{preview}</p>
  </div>
}

function Feedback({ review, checking, inList = false }: Listed & { inList?: boolean }) {
  return <>
    {!inList && <div>
      <p className="meta"><bdi>{review.venue}</bdi> · {channelNames[review.channel]} · <State review={review} checking={checking}/></p>
      <FeedbackAudience context={review.context}/>
      {review.subject && <h3 dir="auto">{excerpt(review.subject)}</h3>}
      <p dir="auto">{excerpt(review.body, review.state === 'returned')}</p>
      <Origin review={review}/>
    </div>}
    {review.source === 'lapel' && <p className="meta"><ReviewId review={review}/></p>}
    <Decision review={review} checking={checking}/>
    {inList && <Message card={review}/>}
    {review.state === 'returned' && <>
      {review.source !== 'lapel' && <p>Revise this message and request a fresh review in the source app.</p>}
      <div className="buttons"><Revise review={review}/>{!inList && allReturns}</div>
    </>}
  </>
}

export function SettledReview({ api, id }: { api: Api, id: string }) {
  // Returns are listed by submission order. The newest one can be a different draft.
  const { value, error, checking, refresh, leave } = useRead<{ review: Review }>(api, '/api/reviews/' + encodeURIComponent(id))
  useOnRefocus(refresh, leave)
  return <section className="settled paper inset stack" aria-live="polite" aria-busy={!!checking}>
    {error ? <p>Couldn’t check this review. <a href="/app?view=history">View history</a></p> :
      value ? <Feedback review={value.review} checking={checking}/> : <p>Checking this review…</p>}
  </section>
}

export function ReturnedWork({ reviews, error, checking, compact }: {
  reviews?: Review[], error: string, checking: Checking, compact: boolean
}) {
  if (error) return <p className="aside">Couldn’t check for returns. {allReturns}</p>
  if (!reviews?.length) return null
  const multiple = reviews.length > 1
  const feedback = <>
    {!compact && <h2>Returned for revision</h2>}
    {multiple ? <>
      {reviews.map(review => <details key={review.id} className="entry" name="feedback">
        <Summary review={review} checking={checking}/>
        <div className="record stack"><Feedback review={review} checking={checking} inList/></div>
      </details>)}
      <div className="buttons">{allReturns}</div>
    </> : <Feedback review={reviews[0]} checking={checking}/>}
  </>
  return compact ? <details key={multiple ? 'list' : reviews[0].id} className="returned">
    <summary className="row">{multiple ? 'Feedback on returned messages' : 'Feedback on a returned message'}</summary>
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
    <Page key={options.toString()} api={api} path={'/api/reviews?' + options} filtered={!!filter}
      newer={cursors.length ? () => change(filter, cursors.slice(0, -1)) : undefined}
      older={id => change(filter, [...cursors, id])}/>
  </>
}

function Page({ api, path, filtered, newer, older }: {
  api: Api, path: string, filtered: boolean, newer?: () => void, older: (id: string) => void
}) {
  const { value, error, checking, refresh, leave } = useRead<{ reviews: Review[] }>(api, path)
  const reviews = value?.reviews
  const [opened, setOpened] = useState({ id: '', index: 0 })
  const { active, refresh: refreshPeople } = useReviewers(api, !!reviews?.some(review => review.sharing === 'named'))
  function refreshPage() {
    refresh()
    refreshPeople()
  }
  useOnRefocus(refreshPage, leave)
  const entries = reviews?.map((review, index) => <Entry key={review.id} api={api} review={review} checking={checking}
    refresh={refresh} active={active} onOpen={() => setOpened({ id: review.id, index })}/>)
  // A decision or replacement can take the opened row out of a filtered list. Say so where it was.
  if (entries && opened.id && !reviews?.some(review => review.id === opened.id)) {
    entries.splice(opened.index, 0, <p key="moved" role="status">
      The message you opened has changed or moved off this page. {filtered ? 'Look for it under All messages.' : 'Look for it under Older.'}
    </p>)
  }
  return <section className="paper inset stack">
    {error ? <p role="alert">{error}</p> : !entries ? <p role="status">Opening history…</p> :
      entries.length ? entries : <p>No messages here.</p>}
    <div className="buttons">
      {newer && <button onClick={newer}>Newer</button>}
      {reviews?.length === 20 && <button onClick={() => older(reviews[reviews.length - 1].id)}>Older</button>}
      <button className="text" onClick={refreshPage}>Refresh</button>
    </div>
  </section>
}

type RecordProps = Listed & { api: Api, refresh: () => void, active?: Person[] }

function Entry({ onOpen, ...props }: RecordProps & { onOpen: () => void }) {
  // Opening a row reads the page again, so its replacement can appear too.
  return <details className="entry" onToggle={event => {
    if (event.target !== event.currentTarget || !event.currentTarget.open) return
    onOpen()
    props.refresh()
  }}>
    <Summary {...props}/>
    <RecordView {...props}/>
  </details>
}

function RecordView({ api, review, checking, refresh, active }: RecordProps) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { outcome } = review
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
      <br/><ReviewId review={review}/>
      <br/>{review.state === 'expired' ? 'Expired' : 'Expiry'} {dateTime(review.expiresAt)}
    </p>
    <Decision review={review} checking={checking}/>
    {outcome && <p>Reported outcome · {outcome.result} · {dateTime(outcome.at)}</p>}
    {review.source !== 'lapel' && review.state !== 'superseded' && <p>
      Lapel can’t see edits made in <bdi>{review.source}</bdi>. Check the words and audience there, and request a fresh review after any change.
    </p>}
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
