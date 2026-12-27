import { editorialPage, runLink } from './shell'

const heading = 'How does that sound?'
const lead = ['Get a second opinion on', 'the tone of an email or', 'social post before it goes out.']
const summary = lead.join(' ')

// The painting is a clean plate. The example and its margin note remain readable
// and selectable at every size, even when the visitor turns off images.
const scene = `<figure class="scene" aria-label="A reader’s reaction to a studio email">
  <img src="/lapel/hero.webp" width="2612" height="1860" alt="" fetchpriority="high">
  <div class="mail">
    <strong>Email</strong><p>To a first-time visitor</p>
    <strong>Subject</strong><p>Your first class</p>
  </div>
  <p class="quote">As we already explained,<br>bring your own mat.</p>
  <figcaption class="note">That opening <span>sounds</span> impatient.
    <svg viewBox="0 0 260 92" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true">
      <path d="M82 21Q56 32 36 64M35 48L33 66L50 60M97 63Q160 36 239 33" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </figcaption>
</figure>`

const story = `<section class="story">
  <div class="copy"><h2>One message at a time.</h2>
    <p>The reader sees the words, who they’re for and what’s happening. Earlier drafts stay with your business.</p>
  </div>
  <figure class="laptop">
    <img src="/lapel/laptop.webp" alt="" width="1920" height="660" loading="lazy">
    <figcaption>Social post</figcaption>
  </figure>
</section>
<section class="story together">
  <div class="copy"><h2>Choose who reads it.</h2>
    <p>Review messages yourself or invite an adult you trust. You choose what to share.</p>
  </div>
  <figure><img src="/lapel/readers.webp" alt="Two readers looking over a message together" width="1244" height="604" loading="lazy"></figure>
</section>
<section class="story">
  <div class="copy"><h2>What happens next?</h2>
    <p>The reader can approve the tone or ask for a rewrite. Your business still decides whether to send or publish.</p>
  </div>
  <figure class="options" aria-label="Choices in a review">
    <img src="/lapel/approval.webp" alt="" width="1636" height="656" loading="lazy">
    <figcaption><span>Approve tone</span><span>Return</span></figcaption>
  </figure>
</section>`

export function home(contract: boolean) {
  return editorialPage({
    page: 'home', title: 'Lapel · A second opinion on tone', summary, contract,
    content: `<section class="opening">
      <div class="intro"><h1>${heading}</h1><p>${lead.map(line => `<span>${line}</span>`).join(' ')}</p>${runLink}</div>
      ${scene}
    </section>
    <div class="stories">${story}</div>`,
  })
}
