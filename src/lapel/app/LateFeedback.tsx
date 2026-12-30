import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Review } from '../queue/types'
import { useOnRefocus, useRead, type Api } from './api'

export const reviewPath = (id: string) => '/api/reviews/' + encodeURIComponent(id)

/** Look for a return of the waiting version each time its writer comes back to the tab. */
export function useLateFeedback(api: Api, previous?: Review) {
  // Keep background reads separate from the one that opened the form. A failed
  // check must leave the writer's fields, selection and focus in place.
  const [refocused, setRefocused] = useState(false)
  // A read that never ends counts as failed, so it can't hold the revision for good.
  const { value, error, checking, refresh, leave } = useRead<{ review: Review }>(
    api, previous && refocused ? reviewPath(previous.id) : null, 8000)
  const decision = value?.review.decision
  const note = decision?.reason ? decision : undefined
  const watching = previous?.state === 'pending' && !decision
  function look(read: () => void) {
    if (!watching) return
    setRefocused(true)
    read()
  }
  useOnRefocus(() => look(refresh), () => look(leave))

  // Keep the last failure on screen during the next check so the form doesn't jump.
  const [failed, setFailed] = useState(false)
  if (!checking && failed !== !!error) setFailed(!!error)

  // A press that was already on its way when a notice landed isn't an answer to it.
  const notice = note ? 'note' : failed ? 'failed' : ''
  const [seen, setSeen] = useState('')
  const [offscreen, setOffscreen] = useState(false)
  const [stops, setStops] = useState(0)
  return {
    note, failed, notice, checking, refresh, stops, setSeen, setOffscreen,
    unread: !!notice && seen !== notice, offscreen: !!note && seen !== notice && offscreen,
    /** Take the writer to the feedback instead of submitting. */
    stop: () => setStops(count => count + 1),
  }
}

type Late = ReturnType<typeof useLateFeedback>

export function LateFeedback({ note, failed, notice, checking, refresh, stops, setSeen, setOffscreen }: Late) {
  const place = useRef<HTMLDivElement>(null)
  const shown = useRef<HTMLDivElement>(null)
  const height = useRef(0)
  // Fold a long note only if it would push the cursor or its own first line off the screen.
  const [folded, setFolded] = useState<boolean>()

  useLayoutEffect(() => {
    const box = place.current!
    const added = box.offsetHeight - height.current
    if (added && folded !== false) {
      const top = window.visualViewport?.offsetTop ?? 0
      const bottom = top + (window.visualViewport?.height ?? window.innerHeight)
      const field = document.activeElement
      const below = !!field && !box.contains(field) && !!(box.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING)
      const start = () => box.getBoundingClientRect().top
      const end = () => below ? cursorBottom(field) : 0
      if (below && folded === undefined && isLong(box.querySelector('.feedback span')) && end() - start() > bottom - top - 2 * edge) return setFolded(true)
      if (below || start() < top) {
        // Keep the cursor where it was. Then use any room under it to bring the notice into view.
        window.scrollBy({ top: added, behavior: 'instant' })
        const needed = Math.min(top + edge - start(), bottom - edge - end())
        if (below && needed > 0) window.scrollBy({ top: -needed, behavior: 'instant' })
      }
    }
    height.current = box.offsetHeight
  }, [notice, folded])

  useEffect(() => {
    if (!stops) return
    height.current = place.current!.offsetHeight
    shown.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    shown.current?.focus({ preventScroll: true })
  }, [stops])

  useEffect(() => {
    if (!shown.current) return setSeen('')
    let timer: number | undefined
    let visible = false
    function watch() {
      window.clearTimeout(timer)
      if (visible) timer = window.setTimeout(() => { if (document.hasFocus()) setSeen(notice) }, 550)
    }
    const heading = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .9
      setOffscreen(!visible)
      watch()
    }, { threshold: .9 })
    heading.observe(shown.current.querySelector('strong') ?? shown.current)
    window.addEventListener('focus', watch)
    return () => {
      window.clearTimeout(timer)
      heading.disconnect()
      window.removeEventListener('focus', watch)
    }
  }, [notice])

  const unsent = !!stops && ' Your revision hasn’t been submitted.'
  return <div className="late" ref={place}>
    {note ? <div className="feedback" role="status" tabIndex={-1} ref={shown}>
      <strong>Returned as {note.reason}.</strong>{unsent}
      {note.note && <div className={folded ? 'folded' : undefined}>
        <span dir="auto">{note.note}</span>
        {folded && <button type="button" className="text" onClick={() => {
          setFolded(false)
          shown.current?.focus({ preventScroll: true })
        }}>Show all</button>}
      </div>}
    </div> : failed && <div role="status" tabIndex={-1} ref={shown}>
      {checking === 'slow' ? 'Checking for feedback…' : <>Couldn’t check for feedback.{unsent}</>}
      {' '}<button type="button" className="text" disabled={!!checking} onClick={refresh}>Check again</button>
    </div>}
  </div>
}

const edge = 12

function isLong(text: HTMLElement | null) {
  return !!text && text.offsetHeight > 4.5 * parseFloat(getComputedStyle(text).lineHeight)
}

/** The bottom of the line the cursor is on, or of any other focused control. */
function cursorBottom(field: Element) {
  const box = field.getBoundingClientRect()
  if (!(field instanceof HTMLTextAreaElement)) return box.bottom
  // A textarea doesn't say where its cursor is. Lay out the same text and measure that.
  const { font, letterSpacing, padding, overflowWrap } = getComputedStyle(field)
  const copy = document.createElement('div')
  Object.assign(copy.style, {
    position: 'absolute', visibility: 'hidden', boxSizing: 'border-box', whiteSpace: 'pre-wrap',
    width: field.clientWidth + 'px', font, letterSpacing, padding, overflowWrap,
  })
  const cursor = document.createElement('span')
  copy.appendChild(document.createTextNode(field.value.slice(0, field.selectionEnd)))
  copy.appendChild(cursor)
  copy.appendChild(document.createTextNode(field.value.slice(field.selectionEnd) + '\n'))
  document.body.appendChild(copy)
  const line = cursor.getBoundingClientRect().bottom - copy.getBoundingClientRect().top
  copy.remove()
  return Math.min(box.bottom, box.top + field.clientTop + line - field.scrollTop)
}
