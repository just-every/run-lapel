import { useEffect, useState } from 'react'
import { client, useRead, type Queue } from './api'
import { Account, SignOut } from './Account'
import { Reader } from './Reader'
import { Reviewers } from './Reviewers'
import { History } from './History'
import { Add } from './Add'
import { Company } from './Message'
import './app.css'

export default function Lapel() {
  const [ended, setEnded] = useState(0)
  const [api] = useState(() => client(setEnded))
  const { value, error, refresh } = useRead<Queue>(api, '/api/queue')
  // Opening an old tab from the back/forward cache must check access again.
  useEffect(() => {
    function returned(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', returned)
    return () => window.removeEventListener('pageshow', returned)
  }, [])

  const queue = ended ? undefined : value
  const company = queue && queue.company.toLowerCase() !== 'lapel' ? queue.company : ''
  useEffect(() => {
    const original = document.title
    if (!company || company === original) return
    document.title = `${company} · ${original}`
    return () => { document.title = original }
  }, [company])

  const owner = queue?.me.kind === 'owner'
  const params = queue ? new URLSearchParams(window.location.search) : null
  const view = owner ? params?.get('view') : null
  return <div className="lapel-app">
    <header>
      <a className="brand" href="/app"><img src="/brand/mark.svg" width="32" height="32" alt=""/>Lapel</a>
      {queue && <>
        {company && <bdi className="company">{company}</bdi>}
        <Account owner={owner} api={api} onLeave={() => setEnded(204)} />
      </>}
    </header>
    <main>
      {ended ? <section className="stack">
        <h1>{ended === 204 ? 'You’ve left the queue.' : ended === 401
          ? 'Sign in again to continue.' : 'You don’t have access to this queue.'}</h1>
        {ended === 403 ? <SignOut /> : <a href="/signin">Sign in</a>}
      </section> : error ? <section className="stack">
        <p role="alert">{error}</p><button onClick={refresh}>Try again</button>
      </section> : !queue ? <p role="status">Opening reviews…</p> : <Company value={company}>
        {view && <a className="back" href="/app">← Back to reviews</a>}
        {view === 'reviewers' ? <Reviewers api={api}/> :
          view === 'history' ? <History api={api} returned={params?.get('state') === 'returned'}/> :
          view === 'add' ? <Add api={api} previous={params?.get('previous')}/> :
          <Reader api={api} initial={queue.cards} owner={owner}/>}
      </Company>}
    </main>
  </div>
}
