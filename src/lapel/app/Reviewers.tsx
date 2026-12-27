import { useState, type FormEvent } from 'react'
import type { Invited, Person } from '../people'
import { dateTime, failure, useRead, type Api } from './api'

type Receipt = Invited & { email: string }

export function Reviewers({ api }: { api: Api }) {
  const { value, error, refresh } = useRead<{ people: Person[] }>(api, '/api/reviewers')
  const [receipt, setReceipt] = useState<Receipt>()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email')).trim()
    setProblem('')
    setNotice('')
    setReceipt(undefined)
    setBusy(true)
    try {
      const invited = await api<Invited>('/api/reviewers', 'POST', { email, displayName: data.get('name') })
      setReceipt({ ...invited, email })
      form.reset()
      refresh()
    } catch (err) {
      setProblem(failure(err))
    } finally {
      setBusy(false)
    }
  }

  function removed(person: Person) {
    if (person.email.toLowerCase() === receipt?.email.toLowerCase()) setReceipt(undefined)
    setNotice(person.status === 'invited' ? 'Invitation cancelled.' : 'Access removed.')
    refresh()
  }

  return <>
    <h1>Reviewers</h1>
    <p className="hint">Invite an adult who has agreed to review. Settle terms and pay before inviting them.</p>
    <section className="paper inset stack">
      <form className="stack" onSubmit={invite} autoComplete="off">
        <div className="pair">
          <label>Name<input name="name" maxLength={120} required/></label>
          <label>Email address<input name="email" type="email" autoCapitalize="none" required/></label>
        </div>
        <button className="primary" disabled={busy}>Invite reviewer</button>
        {problem && <p role="alert">{problem}</p>}
      </form>
      {receipt && <Invitation result={receipt}/>}
      <div className="meta">
        <p>Reviewers see only messages shared with them while they’re active.
          You or any reviewer you share with can approve the tone or return the message.</p>
        {value?.people.some(person => person.status === 'active' && person.reviewerNumber) &&
          <p className="hint">If a request on hold shows a reviewer number, match it in full to one person here. Check their email before approving.</p>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error ? <>
        <p role="alert">{error}</p><button onClick={refresh}>Reload reviewers</button>
      </> : !value ? <p role="status">Checking access…</p> :
        value.people.map(person => <Reviewer key={person.id} api={api} person={person} onRemoved={removed}/>)}
    </section>
  </>
}

function Invitation({ result }: { result: Receipt }) {
  if (result.delivery === 'share') return <div className="feedback">
    <p role="alert">The invitation email failed. Share this single-use link privately with {result.email} or cancel the invitation below.</p>
    <details>
      <summary>Show invitation link</summary>
      <p>It’s only available here until you leave or invite someone else.
        {result.expiresAt && ' Expires ' + dateTime(result.expiresAt) + '.'}</p>
      <input readOnly aria-label="Private invitation link" autoComplete="off" value={result.inviteUrl} onFocus={event => event.target.select()}/>
    </details>
  </div>
  if (result.delivery === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
    return <div className="feedback" role="status">
      <p>Invitation pending. Local development doesn’t send email.</p>
      <p>Run <code>rer dev --as EMAIL</code> in this checkout using the invited address. Open the sign-in link in a separate browser profile.</p>
    </div>
  }
  if (result.delivery === 'active') return <div className="feedback" role="status">
    <p>This person already has an account and can review. No email or new link was sent.</p>
    <p>If sign-in email is off and they need a new link, remove their access and invite them again. Share any messages they still need as new revisions.</p>
  </div>
  const messages = {
    email: 'Invitation submitted for delivery.',
    development: 'Invitation pending. This installation didn’t send an email.',
  }
  return <p role="status">{messages[result.delivery]}</p>
}

function Reviewer({ api, person, onRemoved }: { api: Api, person: Person, onRemoved: (person: Person) => void }) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const invited = person.status === 'invited'
  const action = invited ? 'Cancel invitation' : 'Remove access'
  async function remove() {
    setBusy(true)
    try {
      await api('/api/reviewers/' + encodeURIComponent(person.id), 'DELETE')
      onRemoved(person)
    } catch (err) {
      setError(failure(err))
      setBusy(false)
    }
  }
  return <div className="entry">
    <div className="row">
      <div><strong>{person.displayName}</strong>{invited && ' · Invitation pending'}
        <p className="meta">{person.email}</p>
      </div>
      {!confirm && <button className="text" onClick={() => setConfirm(true)}>{action}</button>}
    </div>
    {person.status === 'active' && person.reviewerNumber &&
      <p className="reviewer-number">Reviewer <bdi dir="ltr">{person.reviewerNumber}</bdi></p>}
    {!invited && !confirm && person.reviewerGrant &&
      <AgentReference key={person.reviewerGrant} reference={person.reviewerGrant}/>}
    {confirm && <div className="stack">
      <p>{invited ? 'This invitation will stop working.' : 'They’ll lose access to this queue immediately.'}</p>
      <div className="buttons">
        <button disabled={busy} onClick={() => setConfirm(false)}>{invited ? 'Keep invitation' : 'Keep access'}</button>
        <button disabled={busy} onClick={remove}>{action}</button>
      </div>
    </div>}
    {error && <p role="alert">{error}</p>}
  </div>
}

function AgentReference({ reference }: { reference: string }) {
  const [notice, setNotice] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference)
      setNotice('Reference copied.')
    } catch {
      setNotice('Select the reference and copy it manually.')
    }
  }
  return <details className="reference" onToggle={() => setNotice('')}>
    <summary>Reference for your agent</summary>
    <div className="feedback">
      <p>Give your agent the private reference below to choose this reviewer. It expires when access ends.</p>
      <code>{reference}</code>
      <div className="buttons">
        <button className="text" onClick={copy}>Copy reference</button>
        <span className="meta" role="status">{notice}</span>
      </div>
    </div>
  </details>
}
