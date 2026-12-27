import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import type { Card, Reason, Review, Verdict } from '../queue/types'
import { failure, RequestError, useRead, type Api, type Queue } from './api'
import { Message } from './Message'
import { ReturnedWork } from './History'
import { useUnsavedChanges } from './useUnsavedChanges'

type Props = { api: Api, initial: Card[], owner: boolean }

const queuePath = (after: string) => after ? '/api/queue?after=' + encodeURIComponent(after) : '/api/queue'

export function Reader({ api, initial, owner }: Props) {
  const [cards, setCards] = useState(initial)
  // We read oldest first. Only the last skip is needed to resume this visit.
  const [lastSkipped, setLastSkipped] = useState('')
  const [advanced, setAdvanced] = useState(false)
  const card = cards[0]
  const [receipt, setReceipt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const [settled, setSettled] = useState('')
  const start = useRef<HTMLHeadingElement>(null)
  const returns = useRead<{ reviews: Review[] }>(api, owner ? '/api/reviews?state=returned&limit=1' : null)
  const recheckReturns = useEffectEvent(returns.refresh)

  function toTop() {
    start.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  // Skipping changes this view only. The message remains pending for every reader.
  function skip() {
    if (!card || busy || uncertain || settled) return
    setLastSkipped(card.id)
    setCards(cards.slice(1))
    setAdvanced(true)
    setError('')
    toTop()
    if (cards.length === 1) void refresh({ after: card.id })
  }

  // A skipped item can precede the open one. Never swap out a still-waiting
  // message or an unfinished return note when the owner refocuses the window.
  useEffect(() => {
    if (!owner || busy || uncertain) return
    const id = card?.id
    let active = true, checking = false
    async function recheck() {
      if (checking || document.visibilityState !== 'visible') return
      // A different message may have come back, even with no card open.
      recheckReturns()
      if (!id || settled) return
      checking = true
      try {
        const { cards } = await api<Queue>(queuePath(lastSkipped))
        if (active && !cards.some(item => item.id === id)) setSettled('This message is no longer waiting.')
      } catch {
        // A connection failure is not a decision. The server still checks every tap.
      } finally {
        checking = false
      }
    }
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      active = false
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [owner, card, lastSkipped, api, settled, busy, uncertain])

  async function refresh({ confirmation = '', after = lastSkipped } = {}) {
    setReceipt(confirmation)
    setBusy(true)
    setError('')
    if (owner) returns.refresh()
    try {
      const { cards } = await api<Queue>(queuePath(after))
      // A receipt belongs to the completed action, never the next message.
      if (cards.length) setReceipt('')
      else if (uncertain) setReceipt('That message is no longer waiting.')
      setCards(cards)
      setLastSkipped(after)
      setAdvanced(true)
      setSettled('')
      setUncertain(false)
      toTop()
    } catch (err) {
      setError(failure(err))
    } finally {
      setBusy(false)
    }
  }

  const showSkipped = lastSkipped ? () => refresh({ after: '' }) : undefined

  async function decide(verdict: Verdict) {
    if (!card || busy || uncertain || settled) return
    setBusy(true)
    setError('')
    setReceipt('')
    try {
      await api('/api/queue/' + encodeURIComponent(card.id) + '/decision', 'POST', verdict)
    } catch (err) {
      setBusy(false)
      if (err instanceof RequestError && (err.status === 404 || err.status === 409)) {
        setSettled(err.message)
        if (owner) returns.refresh()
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
    toTop()
    await refresh({ confirmation: verdict.choice === 'approve' ? 'Tone approved.' : 'Returned for rewording.' })
  }

  const reading = !!card && !settled
  // Close the disclosure when advancing, even when the same return is still waiting.
  const returnedWork = owner && <div aria-live="polite">
    <ReturnedWork key={card?.id} review={returns.value?.reviews[0]} error={returns.error} compact={reading}/>
  </div>
  return <>
    <h1 tabIndex={-1} ref={start}>Check the tone</h1>
    {reading && <p className="hint">Would this sound offensive or unprofessional to this audience?</p>}
    {reading && returnedWork}
    <div role="status" className="receipt">{receipt}</div>
    {reading ? <ReviewCard key={card.id} card={card} disabled={busy || uncertain}
      advanced={advanced} decide={decide} skip={skip} showSkipped={showSkipped}>
      {error && <p role="alert">{error}</p>}
      {uncertain && <div className="stack">
        <p role="alert">We couldn’t confirm your decision. Check whether the message is still waiting.</p>
        <button disabled={busy} onClick={() => refresh()}>Check again</button>
      </div>}
    </ReviewCard> : <section className="paper inset stack">
      {settled ? <h2 role="status">{settled}</h2> :
        !error && <h2 role="status">{busy ? 'Checking for messages…' :
          showSkipped ? 'No more messages to show.' : 'No messages waiting.'}</h2>}
      {error && <p role="alert">{error}</p>}
      {!busy && <div className="buttons">
        {showSkipped && <button onClick={showSkipped}>Show skipped messages</button>}
        <button className={showSkipped ? 'text' : undefined} onClick={() => refresh()}>{settled ? 'Next message' : 'Check again'}</button>
        {owner && !error && !settled && !showSkipped && <a href="/app?view=add">Add message</a>}
      </div>}
    </section>}
    {!reading && !busy && !error && returnedWork}
  </>
}

function ReviewCard({ card, disabled, advanced, decide, skip, showSkipped, children }: {
  card: Card, disabled: boolean, advanced: boolean, decide: (verdict: Verdict) => void,
  skip: () => void, showSkipped?: () => void, children: ReactNode,
}) {
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState('')
  const [locked, setLocked] = useState(advanced)
  const actions = useRef<HTMLDivElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  useUnsavedChanges(returning && !!note.trim(), 'Discard your unsent return note and leave this page?')

  useEffect(() => {
    // On a fast connection two taps can land on different messages.
    const timer = window.setTimeout(() => setLocked(false), 550)
    return () => window.clearTimeout(timer)
  }, [])
  function toggle() {
    setReturning(!returning)
    requestAnimationFrame(() => {
      const target = returning ? returnButton.current : actions.current?.querySelector('h3')
      target?.focus({ preventScroll: true })
      actions.current?.scrollIntoView({ block: 'nearest' })
    })
  }
  function sendBack(reason: Reason) {
    decide({ choice: 'return', reason, ...(note.trim() && { note }) })
  }

  return <>
    <Message card={card}>
      <div className="actions" ref={actions}>
        {returning ? <>
          <div className="row">
            <h3 tabIndex={-1}>Choose a reason to return it</h3>
            <button className="text" disabled={disabled} onClick={toggle}>Cancel</button>
          </div>
          <label htmlFor="note">Note for the writer <span>(optional)</span></label>
          <textarea id="note" rows={2} maxLength={500} autoComplete="off" value={note} onChange={e => setNote(e.target.value)} disabled={disabled}/>
          <div className="buttons reasons">
            <button disabled={disabled} onClick={() => sendBack('unprofessional')}>Unprofessional</button>
            <button disabled={disabled} onClick={() => sendBack('offensive')}>Offensive</button>
          </div>
        </> : <div className="buttons">
          <button className="primary" disabled={disabled || locked} onClick={() => decide({ choice: 'approve' })}>Approve tone</button>
          <button ref={returnButton} disabled={disabled || locked} onClick={toggle}>Return</button>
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
