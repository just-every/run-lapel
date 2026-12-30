import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Card, Reason, Review, Verdict } from '../queue/types'
import { failure, RequestError, useOnRefocus, useRead, type Api, type Queue } from './api'
import { Company, Message } from './Message'
import { recentReturns, ReturnedWork, SettledReview } from './History'
import { useUnsavedChanges } from './useUnsavedChanges'

type Props = { api: Api, initial: Card[], owner: boolean }

const queuePath = (after: string) => after ? '/api/queue?after=' + encodeURIComponent(after) : '/api/queue'

export function Reader({ api, initial, owner }: Props) {
  const [cards, setCards] = useState(initial)
  // We read oldest first. Only the last skip is needed to resume this visit.
  const [lastSkipped, setLastSkipped] = useState('')
  const [skipped, setSkipped] = useState(0)
  const card = cards[0]
  // Number only messages opened in this visit. A skipped message keeps its number.
  const opened = useRef(new Map<string, number>(card ? [[card.id, 1]] : []))
  const [place, setPlace] = useState({ number: card ? 1 : 0, advanced: false })
  const [receipt, setReceipt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const [settled, setSettled] = useState('')
  const start = useRef<HTMLHeadingElement>(null)
  const returns = useRead<{ reviews: Review[] }>(api, owner && !settled ? recentReturns : null)
  // A tap or a newer refocus supersedes an outstanding background read.
  const check = useRef(0)

  function advance(next: Card[]) {
    const id = next[0]?.id
    const number = id ? opened.current.get(id) ?? opened.current.size + 1 : 0
    if (id) opened.current.set(id, number)
    setPlace({ number, advanced: true })
    setCards(next)
  }

  function toTop() {
    start.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  // Focus the rendered heading even if Show skipped brings us back to the
  // same message. A background check leaves the reader's note and focus alone.
  useLayoutEffect(() => {
    if (place.advanced) toTop()
  }, [place])

  // Skipping changes this view only. The message remains pending for every reader.
  function skip() {
    if (!card || busy || uncertain || settled) return
    check.current++
    setLastSkipped(card.id)
    setSkipped(count => count + 1)
    setError('')
    if (cards.length > 1) advance(cards.slice(1))
    else {
      setCards([])
      void refresh({ after: card.id })
    }
  }

  useOnRefocus(() => {
    if (!uncertain) void checkQueue()
  })

  async function checkQueue() {
    if (busy || settled) return
    const request = ++check.current
    if (uncertain) {
      setBusy(true)
      setError('')
    } else if (owner) returns.refresh()
    // Keep the open editor. A Skip during the check must fetch its own page
    // instead of opening a cached message that may already have a decision.
    if (card) setCards([card])
    try {
      const { cards } = await api<Queue>(queuePath(lastSkipped))
      if (request !== check.current) return
      const index = card ? cards.findIndex(item => item.id === card.id) : 0
      if (index < 0) {
        setError('')
        // Disappearance alone cannot tell us whose decision was recorded.
        setSettled(uncertain
          ? 'This message is no longer waiting. We couldn’t confirm your decision.'
          : 'This message is no longer waiting.')
        if (uncertain) toTop()
        return
      }
      if (card) setCards(cards.slice(index))
      else {
        setError('')
        setReceipt('')
        if (cards.length) advance(cards)
      }
      if (uncertain) setUncertain(false)
    } catch (err) {
      // A failed check says nothing about a decision on the open message.
      if ((!card || uncertain) && request === check.current) setError(failure(err))
    } finally {
      if (uncertain) setBusy(false)
    }
  }

  async function refresh({ confirmation = '', after = lastSkipped } = {}) {
    check.current++
    setReceipt(confirmation)
    setBusy(true)
    setError('')
    if (owner) returns.refresh()
    try {
      const { cards } = await api<Queue>(queuePath(after))
      // A receipt belongs to the completed action, never the next message.
      if (cards.length) setReceipt('')
      advance(cards)
      setLastSkipped(after)
      if (!after) setSkipped(0)
      setSettled('')
      setUncertain(false)
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }

  const showSkipped = lastSkipped ? () => refresh({ after: '' }) : undefined

  async function decide(verdict: Verdict) {
    if (!card || busy || uncertain || settled) return
    check.current++
    setBusy(true)
    setError('')
    setReceipt('')
    try {
      await api('/api/queue/' + encodeURIComponent(card.id) + '/decision', 'POST', verdict)
    } catch (err) {
      setBusy(false)
      if (err instanceof RequestError && (err.status === 404 || err.status === 409)) {
        setSettled(err.message)
        toTop()
      } else if (err instanceof RequestError && err.status < 500) {
        setError(err.message)
      } else {
        // A lost response does not tell us whether the decision was recorded.
        setUncertain(true)
      }
      return
    }
    setCards([])
    await refresh({ confirmation: verdict.choice === 'approve'
      ? `Tone approved for message ${place.number}.` : `Message ${place.number} returned for rewording.` })
  }

  const reading = !!card && !settled
  // Close the disclosure when advancing, even when the same return is still waiting.
  const returnedWork = owner && <div aria-live="polite" aria-busy={!!returns.checking}>
    <ReturnedWork key={card?.id} reviews={returns.value?.reviews} error={returns.error} checking={returns.checking} compact={reading}/>
  </div>
  return <>
    <h1 key={place.number} className="review-title" tabIndex={-1} ref={start}>
      Check the tone
      {card && <span>Message {place.number}</span>}
    </h1>
    {reading && <p className="hint">Would this sound offensive or unprofessional to this audience?</p>}
    {reading && returnedWork}
    <div role="status" className="receipt">{receipt}</div>
    {card && <ReviewCard key={card.id} card={card} settled={!!settled} disabled={busy || uncertain}
      uncertain={uncertain} advanced={place.advanced} decide={decide} skip={skip} showSkipped={showSkipped}>
      {error && <p role="alert">{error}</p>}
      {uncertain && <div className="stack">
        <p role="alert">We couldn’t confirm your decision. Check whether the message is still waiting.</p>
        <button disabled={busy} onClick={checkQueue}>Check again</button>
      </div>}
    </ReviewCard>}
    {!reading && <section className="paper inset stack">
      {settled ? <h2 role="status">{settled}</h2> :
        !error && <h2 role="status">{busy ? 'Checking for messages…' :
          showSkipped ? `You skipped ${skipped} ${skipped === 1 ? 'message' : 'messages'}.` : 'No messages waiting.'}</h2>}
      {showSkipped && !busy && !settled && !error && <p>Skipping doesn’t record a decision.</p>}
      {error && <p role="alert">{error}</p>}
      {!busy && <div className="buttons">
        {showSkipped && <button onClick={showSkipped}>Show skipped messages</button>}
        <button className={showSkipped ? 'text' : undefined} onClick={() => refresh()}>{settled ? 'Next message' : 'Check again'}</button>
        {owner && !error && !settled && !showSkipped && <a href="/app?view=add">Add message</a>}
      </div>}
    </section>}
    {settled && owner && card && <SettledReview api={api} id={card.id}/>}
    {!card && !busy && !error && returnedWork}
  </>
}

function ReviewCard({ card, settled, disabled, uncertain, advanced, decide, skip, showSkipped, children }: {
  card: Card, settled: boolean, disabled: boolean, uncertain: boolean, advanced: boolean, decide: (verdict: Verdict) => void,
  skip: () => void, showSkipped?: () => void, children: ReactNode,
}) {
  const company = useContext(Company)
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState('')
  const [locked, setLocked] = useState(advanced)
  const [showAudience, setShowAudience] = useState(false)
  const [longContext, setLongContext] = useState(false)
  const actions = useRef<HTMLDivElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  useUnsavedChanges(returning && !!note.trim(), uncertain
    ? 'Discard your local copy of the attempted note and leave this page?'
    : 'Discard your unsent return note and leave this page?')

  useLayoutEffect(() => {
    const panel = actions.current
    const audience = panel?.closest('article')?.querySelector('.context p')
    if (!panel || !audience) return
    // Include the reminder before toggle scrolls a taller return form into view.
    if (returning && panel.getBoundingClientRect().bottom - audience.getBoundingClientRect().top > window.innerHeight) {
      setShowAudience(true)
    }
    const visibility = new IntersectionObserver(([entry]) => {
      setShowAudience(entry.intersectionRatio < 1)
    }, { threshold: 1 })
    const size = new ResizeObserver(([entry]) => {
      setLongContext(entry.contentRect.height > 3 * parseFloat(getComputedStyle(audience).lineHeight))
    })
    visibility.observe(audience)
    size.observe(audience)
    return () => {
      visibility.disconnect()
      size.disconnect()
    }
  }, [settled, returning])

  useEffect(() => {
    // Only a new card needs one uninterrupted interval in the foreground.
    if (!locked) return
    const inView = () => document.visibilityState === 'visible' && document.hasFocus()
    let timer: number | undefined
    function stop() {
      window.clearTimeout(timer)
      timer = undefined
    }
    function watch() {
      if (!inView()) return stop()
      if (timer !== undefined) return
      timer = window.setTimeout(() => {
        timer = undefined
        if (inView()) setLocked(false)
      }, 550)
    }
    window.addEventListener('blur', stop)
    window.addEventListener('focus', watch)
    document.addEventListener('visibilitychange', watch)
    watch()
    return () => {
      stop()
      window.removeEventListener('blur', stop)
      window.removeEventListener('focus', watch)
      document.removeEventListener('visibilitychange', watch)
    }
  }, [locked])

  function toggle() {
    // Render the controls and audience reminder before moving focus. By the
    // next frame the reader may already have tapped the note or pressed Tab.
    const opening = !returning
    flushSync(() => setReturning(opening))
    const target = opening ? actions.current?.querySelector('h3') : returnButton.current
    target?.focus({ preventScroll: true })
    actions.current?.scrollIntoView({ block: 'nearest' })
  }

  function sendBack(reason: Reason) {
    decide({ choice: 'return', reason, ...(note.trim() && { note }) })
  }

  if (settled) return returning && note.trim() ? <label className="unsent">
    {uncertain ? 'Your attempted note' : 'Your unsent note'} <span>(copy it before moving on)</span>
    <textarea rows={2} autoComplete="off" value={note} readOnly/>
  </label> : null

  return <>
    <Message card={card}>
      <div className="actions" ref={actions} role="group" aria-labelledby={company ? 'review-for' : undefined}>
        {showAudience && <div className="reminder">
          {longContext ? <details>
            <summary className="row">Audience and situation</summary>
            <p dir="auto">{card.context}</p>
          </details> : <strong>Audience and situation</strong>}
          <p dir="auto">{card.context}</p>
        </div>}
        {company && <p id="review-for" className="review-for">Reviewing for <bdi>{company}</bdi></p>}
        {returning ? <>
          <div className="row">
            <h3 tabIndex={-1}>Return for edits</h3>
            <button className="text" disabled={disabled} onClick={toggle}>Cancel</button>
          </div>
          <label htmlFor="note">{uncertain ? 'Your attempted note' : <>Note for the writer <span>(optional)</span></>}</label>
          <textarea id="note" rows={2} maxLength={500} autoComplete="off" value={note} onChange={e => setNote(e.target.value)}
            readOnly={uncertain} disabled={disabled && !uncertain}/>
          <div className="buttons reasons">
            <button disabled={disabled} onClick={() => sendBack('unprofessional')}>Return as unprofessional</button>
            <button disabled={disabled} onClick={() => sendBack('offensive')}>Return as offensive</button>
          </div>
        </> : <div className="buttons">
          <button disabled={disabled || locked} onClick={() => decide({ choice: 'approve' })}>Approve tone</button>
          <button ref={returnButton} disabled={disabled || locked} onClick={toggle}>Return…</button>
        </div>}
        {children}
      </div>
    </Message>
    <div className="reading-note">
      <p>You’re reviewing the wording only. Lapel can’t send or publish it.</p>
      {!returning && <button className="text" disabled={disabled || locked} onClick={skip}>Skip for now</button>}
    </div>
    {!returning && showSkipped && <button className="text" disabled={disabled || locked} onClick={showSkipped}>Show skipped messages</button>}
  </>
}
