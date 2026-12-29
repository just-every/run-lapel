import { createContext, type ReactNode } from 'react'
import type { Card, Channel } from '../queue/types'

export const Company = createContext('')

export const channelNames: Record<Channel, string> = {
  email: 'Email', post: 'Social post', reply: 'Reply', dm: 'Direct message',
}

// The words are plain text, including any addresses and URLs.
export function Message({ card, children }: { card: Card, children?: ReactNode }) {
  return <article className="paper" aria-label="Message">
    <div className="context">
      <div className="row">
        <h2 dir="auto">{card.venue}</h2>
        <span className="channel">{channelNames[card.channel]}</span>
      </div>
      <p dir="auto">{card.context}</p>
    </div>
    <div className="letter">
      {card.subject && <h3 dir="auto">{card.subject}</h3>}
      <p className="message" dir="auto">{card.body}</p>
    </div>
    {children}
  </article>
}
