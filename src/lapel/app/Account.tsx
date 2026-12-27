import { useEffect, useRef, useState } from 'react'
import { failure, type Api } from './api'

export function SignOut() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function signOut() {
    setBusy(true)
    try {
      const response = await fetch('/auth/signout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      })
      if (!response.ok && response.status !== 401) throw new Error()
      window.location.replace('/signin')
    } catch {
      setError('Couldn’t sign out. Try again.')
      setBusy(false)
    }
  }
  return <>
    <button className="text" onClick={signOut} disabled={busy}>Sign out</button>
    {error && <p role="alert">{error}</p>}
  </>
}

export function Account({ owner, api, onLeave }: { owner: boolean, api: Api, onLeave: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null)
  const [leaving, setLeaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    function outside(event: Event) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [])

  async function leave() {
    setBusy(true)
    try {
      await api('/api/reviewers/me', 'DELETE')
      onLeave()
    } catch (err) {
      setError(failure(err))
      setBusy(false)
    }
  }

  return <details className="account" ref={menu}
    onToggle={event => { if (!event.currentTarget.open) setLeaving(false) }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.currentTarget.open = false
        event.currentTarget.querySelector('summary')?.focus()
      }
    }}>
    <summary>{owner ? 'Manage' : 'Account'}</summary>
    <nav aria-label={owner ? 'Manage reviews' : 'Account'}>
      {owner && <>
        <a href="/app?view=add">Add message</a>
        <a href="/app?view=history">History</a>
        <a href="/app?view=reviewers">Reviewers</a>
        <a href="/auth/settings">Account settings</a>
      </>}
      <SignOut />
      {!owner && (!leaving
        ? <button className="text" onClick={() => setLeaving(true)}>Leave queue</button>
        : <>
          <p>Leave this queue? You’ll need a new invitation to return.</p>
          <div className="buttons">
            <button disabled={busy} onClick={() => setLeaving(false)}>Stay</button>
            <button disabled={busy} onClick={leave}>Leave</button>
          </div>
          {error && <p role="alert">{error}</p>}
        </>)}
    </nav>
  </details>
}
