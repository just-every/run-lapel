import type { Person } from '../people'
import type { DraftInput, Review, Sharing } from '../queue/types'
import { useRead, type Api } from './api'

export type Choice = Pick<DraftInput, 'sharing' | 'reviewerGrant'>

export function useReviewers(api: Api, enabled: boolean) {
  const { value, error, refresh } = useRead<{ people: Person[] }>(api, enabled ? '/api/reviewers' : null)
  const active = value?.people.filter(person => person.status === 'active' && person.reviewerGrant)
  return { active, error, refresh }
}

export function SharedWith({ review, active }: { review: Review, active?: Person[] }) {
  if (review.sharing === 'owner') return <>Private to you.</>
  if (review.sharing === 'reviewers') return <>Shared with all reviewers active at submission.</>
  const reader = active?.find(person => person.reviewerGrant === review.reviewerGrant)
  if (!reader) return <>Shared with one reviewer{active && ' whose access has ended'}.</>
  return <>Shared with <bdi>{reader.displayName}</bdi> (<bdi>{reader.email}</bdi>).
    {review.state === 'pending' && ' Either of you can approve the tone or return the message.'}</>
}

type PickerProps = {
  choice: Choice, busy: boolean, reviewers: ReturnType<typeof useReviewers>, change: (choice: Choice) => void
}

export function SharingPicker(props: PickerProps) {
  const { choice, busy, change } = props
  return <div>
    <label htmlFor="sharing">Who can review this version?</label>
    <select id="sharing" value={choice.sharing} disabled={busy} onChange={event => change({ sharing: event.target.value as Sharing })}>
      <option value="owner">Just me</option>
      <option value="named">Me and one reviewer</option>
      <option value="reviewers">Me and all active reviewers</option>
    </select>
    {choice.sharing !== 'owner' && <Options {...props}/>}
  </div>
}

function Options({ choice, busy, reviewers, change }: PickerProps) {
  const { active, error, refresh } = reviewers
  if (error) return <>
    <p role="alert">{error}</p>
    <button type="button" onClick={refresh}>Check again</button>
  </>
  if (!active) return <p role="status">Checking reviewers…</p>
  if (!active.length) return <div className="feedback">
    <p role="status"><strong>No active reviewers.</strong> Wait until someone accepts or choose “Just me”.</p>
    <div className="buttons">
      <a href="/app?view=reviewers" target="_blank" rel="noopener">Invite reviewer ↗</a>
      <button type="button" className="text" onClick={refresh}>Check again</button>
    </div>
  </div>
  const check = <button type="button" className="text" disabled={busy} onClick={refresh}>Check again</button>
  if (choice.sharing === 'reviewers') return <>
    <div className="row">
      <strong role="status">{active.length} active {active.length === 1 ? 'reviewer' : 'reviewers'} now.</strong>
      {check}
    </div>
    <p className="meta">Share only if every reviewer active at submission is an adult who has agreed to the terms and may read this version.</p>
  </>
  return <>
    <div className="row"><strong id="pick-reader">Choose one reviewer</strong>{check}</div>
    <fieldset className="readers" disabled={busy} aria-labelledby="pick-reader">
      {active.map(person => <label key={person.reviewerGrant}>
        <input type="radio" name="reader" required checked={choice.reviewerGrant === person.reviewerGrant}
          onChange={() => change({ sharing: 'named', reviewerGrant: person.reviewerGrant })}/>
        <bdi>{person.displayName}<span>{person.email}</span></bdi>
      </label>)}
    </fieldset>
    <p className="meta">Choose an adult who has agreed to the terms and may read this version.
      You or the selected reviewer can approve the tone or return the message. The first decision counts.</p>
  </>
}
