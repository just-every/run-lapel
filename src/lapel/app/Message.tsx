import { useCallback, useState, type ReactNode } from 'react'
import type { Card, Channel } from '../queue/types'

export const channelNames: Record<Channel, string> = {
  email: 'Email', post: 'Social post', reply: 'Reply', dm: 'Direct message',
}

// The words are plain text, including any addresses and URLs.
export function Message({ card, children }: { card: Card, children?: ReactNode }) {
  const [long, setLong] = useState(false)
  // Offer the same context at the decision only when the words span screens.
  const measure = useCallback((letter: HTMLDivElement | null) => {
    if (!letter) return
    const size = new ResizeObserver(() => setLong(letter.offsetHeight > window.innerHeight))
    size.observe(letter)
    return () => size.disconnect()
  }, [])
  const context = <div className="context">
    <div className="row">
      <h2 dir="auto">{card.venue}</h2>
      <span className="channel">{channelNames[card.channel]}</span>
    </div>
    <p dir="auto">{card.context}</p>
  </div>
  return <article className="paper" aria-label="Message">
    {context}
    <div className="letter" ref={children ? measure : undefined}>
      {card.subject && <h3 dir="auto">{card.subject}</h3>}
      <p className="message" dir="auto">{card.body}</p>
    </div>
    {long && <details className="audience">
      <summary className="row">Audience and situation</summary>
      {context}
    </details>}
    {children}
  </article>
}
