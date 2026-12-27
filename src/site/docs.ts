import { escape, pipelines, startLine, type RunData } from '../base/run-site'
import { editorialPage, runLink } from './shell'
import first from './guides/first-review.md?raw'
import setup from './guides/getting-started.md?raw'
import submit from './guides/submit.md?raw'
import reviewers from './guides/reviewers.md?raw'
import agents from './guides/agents.md?raw'

const articles = [
  ['/docs', first],
  ['/docs/getting-started', setup],
  ['/docs/submit', submit],
  ['/docs/reviewers', reviewers],
  ['/docs/agents', agents],
].map(([path, source]) => {
  const [intro, ...sections] = source.trim().split('\n\n## ')
  const [title, ...lead] = intro.slice(2).split('\n\n')
  return { path, title, lead, sections, source }
})

const drawings = [
  ['message', 260, '<span>Message</span>'],
  ['context', 226, '<span>First-time visitor</span><span>What to bring</span>'],
  ['feedback', 274, '<span>Approve tone</span><span>Return</span>'],
  ['reviewers', 270, ''],
] as const

function illustration(index: number) {
  const [name, height, labels] = drawings[index]
  return `<figure class="illustration ${name}" aria-hidden="true"><img alt="" width="860" height="${height}" src="/lapel/guide-${name}.webp">${labels}</figure>`
}

function guideNav(active: string, hosting: boolean, contract: boolean) {
  const items = articles.map(({ path, title, source }) => ({ path, title, source }))
  if (hosting) items.push({ path: '/docs/hosting', title: 'Hosting', source: 'hosting deploy cloudflare workers online' })
  if (contract) items.push({ path: '/contract', title: 'Contract', source: 'contract roadmap progress' })
  const links = items.map(({ path, title, source }) =>
    `<a href="${path}" data-topics="${escape(source.replace(/\{\{\w+\}\}/g, '').replace(/\s+/g, ' '))}"${active === path ? ' aria-current="page"' : ''}>${escape(title)}</a>`
  ).join('')
  return `<nav aria-label="Guides"><details open><summary>Docs</summary>
    <input hidden type="search" placeholder="Find a guide" aria-label="Find a guide">
    ${links}<p role="status"></p>
  </details></nav>`
}

// The guides use headings, paragraphs and inline code. Installer commands
// come from the same native RunData as the site's Run page.
function paragraph(copy: string, run: RunData) {
  if (copy === '`{{start}}`' || copy === '`{{clone}}`') {
    const command = copy === '`{{start}}`' ? startLine(run) : run.clone
    return `<pre><code>${pipelines(command)}</code></pre>`
  }
  return `<p>${escape(copy).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`
}

export function guidePages(run: RunData, hosting: boolean, contract: boolean) {
  return articles.map(({ path, title, lead, sections }, i) => {
    const firstReview = path === '/docs'
    const steps = sections.map((section, index) => {
      const [heading, ...body] = section.split('\n\n')
      return `<li>${firstReview ? illustration(index) : ''}
        <div><h2>${escape(heading)}</h2>${body.map(block => paragraph(block, run)).join('')}</div>
      </li>`
    }).join('')
    const next = articles[i + 1]
    const content = `${guideNav(path, hosting, contract)}
      <article class="${firstReview ? 'walkthrough' : 'guide'}">
        <header>
          ${firstReview ? '<img class="reader" src="/lapel/guide-hero.webp" width="1650" height="676" alt="">' : ''}
          <h1>${escape(title)}</h1>${lead.map(block => paragraph(block, run)).join('')}
        </header>
        <ol>${steps}</ol>
        <footer>${runLink}${next ? `<a href="${next.path}">${escape(next.title)} →</a>` : ''}</footer>
      </article>`
    return { path, html: editorialPage({ title: title + ' · Lapel', summary: lead[0], page: 'docs', content, contract }) }
  })
}
